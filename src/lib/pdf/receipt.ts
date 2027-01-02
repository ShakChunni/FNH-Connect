import jsPDF from "jspdf";
import { formatBDT } from "@/lib/timezone";
import {
  drawFields,
  drawLetterhead,
  FOOT,
  INK,
  loadLogo,
  measureFields,
  RULE,
  SHADE,
  shortenFields,
  shortenLines,
  type LongText,
  type PdfBrand,
  type PdfField,
} from "./page";

export interface ReceiptItem {
  name: string;
  value: string;
}

export interface ReceiptSection {
  heading: string;
  valueHeading: string;
  items: ReceiptItem[];
}

export interface ReceiptTotal {
  label: string;
  value: string;
  strong?: boolean;
}

export interface ReceiptContent {
  brand: PdfBrand;
  title: string;
  number: string;
  date: string;
  fields: PdfField[];
  sections: ReceiptSection[];
  totals: ReceiptTotal[];
  /** Leave out when the document does not record a payment. */
  due?: number;
  /** Printed in the box in place of PAID or DUE. */
  stamp?: string;
  remarks?: string | null;
  /** For example "Created by Rahim". */
  staff: string;
}

// A receipt is always on sideways A5 pages, which are half an A4 sheet.
const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 148;
const MARGIN = 10;
const WIDTH = PAGE_WIDTH - MARGIN * 2;
const GUTTER = 6;
const HEAD_ROW = 5.8;
const ITEM_ROW = 5.1;
const ITEM_LINE = 3.8;
const TOTAL_ROW = 5;
const TOTALS_WIDTH = 78;
const FOOTER = FOOT + 2.2;
const FOOTER_LINE = 3;
/** Longer details and remarks are continued at the end of the receipt. */
const MOST_FIELD_LINES = 4;
const MOST_REMARK_LINES = 10;
const TEXT_LINE = 3.6;
/** Later pages only repeat the first row of details. */
const REPEATED_FIELDS = 3;
/** Height kept for the tilted DUE stamp. */
const DUE_STAMP_SPACE = 17;
const DUE_STAMP_TILT = (4 * Math.PI) / 180;
/** Two columns are narrower, so their text is a little smaller. */
const itemFont = (columns: number) => (columns > 1 ? 9 : 9.5);

export const money = (value: number | null | undefined): string =>
  Number(value ?? 0).toLocaleString("en-US", { maximumFractionDigits: 2 });

type Line =
  | { kind: "head"; section: ReceiptSection; height: number; repeated?: boolean }
  | { kind: "item"; section: ReceiptSection; number: number; text: string[]; value: string; height: number };

const columnWidth = (columns: number) => (WIDTH - GUTTER * (columns - 1)) / columns;

function buildLines(doc: jsPDF, sections: ReceiptSection[], columns: number): Line[] {
  const room = columnWidth(columns) - 8.5 - 17;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(itemFont(columns));
  return sections
    .filter((section) => section.items.length > 0)
    .flatMap((section) => [
      { kind: "head" as const, section, height: HEAD_ROW },
      ...section.items.map((item, index) => {
        const text: string[] = doc.splitTextToSize(item.name, room);
        return {
          kind: "item" as const,
          section,
          number: index + 1,
          text,
          value: item.value,
          height: ITEM_ROW + (text.length - 1) * ITEM_LINE,
        };
      }),
    ]);
}

/** Fill columns top to bottom, repeating the heading at the top of each one. */
function flow(lines: Line[], height: number): Line[][] {
  const columns: Line[][] = [[]];
  let used = 0;
  lines.forEach((line, index) => {
    const next = lines[index + 1];
    const needed = line.height + (line.kind === "head" && next ? next.height : 0);
    if (used > 0 && used + needed > height) {
      columns.push([]);
      used = 0;
      if (line.kind === "item") {
        columns[columns.length - 1].push({
          kind: "head",
          section: line.section,
          height: HEAD_ROW,
          repeated: true,
        });
        used = HEAD_ROW;
      }
    }
    columns[columns.length - 1].push(line);
    used += line.height;
  });
  return columns;
}

const sumHeight = (lines: Line[]) => lines.reduce((total, line) => total + line.height, 0);

/** Share the lines over the columns evenly. Null when they do not fit. */
function fitLines(lines: Line[], height: number, columns: number): Line[][] | null {
  for (let limit = Math.min(height, sumHeight(lines) / columns); limit < height; limit += 1) {
    const filled = flow(lines, limit);
    if (filled.length <= columns) return filled;
  }
  const filled = flow(lines, height);
  return filled.length <= columns ? filled : null;
}

/** Spread a long bill over pages of two columns. The totals go on the last page. */
function paginate(
  lines: Line[],
  firstRoom: number,
  laterRoom: number,
  closing: number,
): Line[][][] {
  const pages: Line[][][] = [];
  let rest = lines;
  for (;;) {
    const room = pages.length === 0 ? firstRoom : laterRoom;
    const last = fitLines(rest, room - closing, 2);
    if (last || rest.length === 0) return [...pages, last ?? [[]]];

    const filled = flow(rest, room);
    if (filled.length > 2) {
      pages.push(filled.slice(0, 2));
      rest = filled
        .slice(2)
        .flat()
        .filter((line) => line.kind === "item" || !line.repeated);
    } else {
      // Only the totals do not fit, so take the last few items along with them.
      let keep = rest.length > 6 ? rest.length - 4 : rest.length;
      if (rest[keep - 1].kind === "head") keep -= 1;
      pages.push(fitLines(rest.slice(0, keep), room, 2) ?? filled);
      rest = rest.slice(keep);
    }
    if (rest[0]?.kind === "item") {
      rest = [
        { kind: "head", section: rest[0].section, height: HEAD_ROW, repeated: true },
        ...rest,
      ];
    }
  }
}

function drawColumn(
  doc: jsPDF,
  lines: Line[],
  x: number,
  top: number,
  width: number,
  fontSize: number,
) {
  let y = top;
  const right = x + width;
  doc.setFont("helvetica", "bold");
  doc.setTextColor(INK);
  for (const line of lines) {
    if (line.kind === "head") {
      doc.setFillColor(...SHADE);
      doc.rect(x, y, width, HEAD_ROW, "F");
      doc.setDrawColor(INK);
      doc.setLineWidth(0.3);
      doc.line(x, y, right, y);
      doc.line(x, y + HEAD_ROW, right, y + HEAD_ROW);
      doc.setFontSize(9);
      doc.text("SN", x + 1.5, y + 4.1);
      doc.text(line.section.heading, x + 8.5, y + 4.1);
      doc.text(line.section.valueHeading, right - 1.5, y + 4.1, { align: "right" });
    } else {
      doc.setFontSize(fontSize);
      doc.text(String(line.number), x + 1.5, y + 3.7);
      line.text.forEach((text, index) => doc.text(text, x + 8.5, y + 3.7 + index * ITEM_LINE));
      doc.text(line.value, right - 1.5, y + 3.7, { align: "right" });
      doc.setDrawColor(RULE);
      doc.setLineWidth(0.1);
      doc.line(x, y + line.height, right, y + line.height);
    }
    y += line.height;
  }
}

function remarkLines(doc: jsPDF, remarks: string | null | undefined): string[] {
  if (!remarks?.trim()) return [];
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  return doc.splitTextToSize(`Remarks: ${remarks.trim()}`, WIDTH - TOTALS_WIDTH - 8);
}

/** Text that was too long for its place, over the full width. */
function continuedLines(doc: jsPDF, texts: LongText[]): string[] {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  return texts.flatMap(
    ({ label, text }) => doc.splitTextToSize(`${label} (continued): ${text}`, WIDTH) as string[],
  );
}

const isDue = (content: ReceiptContent) => !content.stamp && (content.due ?? 0) > 0;

/** Money still owed is tilted with a double border, like a rubber stamp. */
function drawDueStamp(doc: jsPDF, due: number, top: number) {
  const amount = `BDT ${money(due)}`;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  const wordWidth = doc.getTextWidth("DUE");
  doc.setFontSize(14);
  const width = wordWidth + doc.getTextWidth(amount) + 15;
  const height = 12;
  const x = MARGIN + 1;
  const y = top + (DUE_STAMP_SPACE - height) / 2;

  // The turn is made around the middle of the stamp, in points from the bottom left.
  const points = doc.internal.scaleFactor;
  const middleX = (x + width / 2) * points;
  const middleY = (doc.internal.pageSize.getHeight() - y - height / 2) * points;
  const cos = Math.cos(DUE_STAMP_TILT);
  const sin = Math.sin(DUE_STAMP_TILT);
  doc.saveGraphicsState();
  doc.setCurrentTransformationMatrix(
    doc.Matrix(
      cos,
      sin,
      -sin,
      cos,
      middleX - middleX * cos + middleY * sin,
      middleY - middleX * sin - middleY * cos,
    ),
  );
  doc.setDrawColor(INK);
  doc.setTextColor(INK);
  doc.setLineWidth(1);
  doc.roundedRect(x, y, width, height, 1.8, 1.8, "S");
  doc.setLineWidth(0.3);
  doc.roundedRect(x + 1.3, y + 1.3, width - 2.6, height - 2.6, 1, 1, "S");
  doc.line(x + wordWidth + 7, y + 1.3, x + wordWidth + 7, y + height - 1.3);
  doc.setFontSize(20);
  doc.text("DUE", x + 4, y + 8.5);
  doc.setFontSize(14);
  doc.text(amount, x + wordWidth + 10.5, y + 7.8);
  doc.restoreGraphicsState();
}

function drawClosing(doc: jsPDF, content: ReceiptContent, remarks: string[], top: number) {
  const right = PAGE_WIDTH - MARGIN;
  const left = right - TOTALS_WIDTH;
  let y = top + 3.9;
  for (const total of content.totals) {
    if (total.strong) {
      doc.setDrawColor(INK);
      doc.setLineWidth(0.3);
      doc.line(left, y - 3.8, right, y - 3.8);
    }
    doc.setTextColor(INK);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(total.strong ? 10.5 : 9.5);
    doc.text(total.label, left + 1.5, y);
    doc.text(total.value, right - 1.5, y, { align: "right" });
    y += TOTAL_ROW;
  }

  let remarksY = top + 3.9;
  if (isDue(content)) {
    drawDueStamp(doc, content.due ?? 0, top);
    remarksY = top + DUE_STAMP_SPACE + 3;
  } else if (content.due !== undefined) {
    const label = content.stamp ?? "PAID";
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setDrawColor(INK);
    doc.setLineWidth(0.4);
    doc.roundedRect(MARGIN + 0.5, top + 1, doc.getTextWidth(label) + 8, 8.5, 1.2, 1.2, "S");
    doc.text(label, MARGIN + 4.5, top + 6.9);
    remarksY = top + 14;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(INK);
  remarks.forEach((line, index) => doc.text(line, MARGIN, remarksY + index * TEXT_LINE));
}

function closingHeight(content: ReceiptContent, remarks: string[]): number {
  const left =
    (isDue(content) ? DUE_STAMP_SPACE : content.due === undefined ? 3 : 11.5) +
    remarks.length * TEXT_LINE;
  return 2 + Math.max(content.totals.length * TOTAL_ROW + 1, left);
}

/** Long staff names take a second line instead of running into the page note. */
function staffLines(doc: jsPDF, staff: string, printedAt: string): string[] {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  const note = doc.getTextWidth("Page 99 of 99  |  Computer generated");
  return doc.splitTextToSize(`${staff}  |  Printed ${printedAt}`, WIDTH - note - 6);
}

/** Build a receipt on A5 paper. A long one continues on the next page. */
export async function buildReceipt(content: ReceiptContent): Promise<jsPDF> {
  const logo = await loadLogo(content.brand);
  const format: [number, number] = [PAGE_WIDTH, PAGE_HEIGHT];
  const doc = new jsPDF({ format, orientation: "landscape" });

  const details = shortenFields(doc, content.fields, MOST_FIELD_LINES, MARGIN);
  const fieldsOn = (page: number) =>
    page === 0 ? details.fields : details.fields.slice(0, REPEATED_FIELDS);
  const remarks = shortenLines(remarkLines(doc, content.remarks), MOST_REMARK_LINES);
  const continued = continuedLines(doc, [
    ...details.rest,
    ...(remarks.rest ? [{ label: "Remarks", text: remarks.rest }] : []),
  ]);

  const printedAt = formatBDT(new Date(), "d MMM yyyy, h:mm a");
  const staff = staffLines(doc, content.staff, printedAt);
  const footer = FOOTER + (staff.length - 1) * FOOTER_LINE;
  const roomOn = (page: number) =>
    PAGE_HEIGHT - (7 + 15.5 + 5.5 + measureFields(doc, fieldsOn(page), MARGIN)) - footer;
  const closing = closingHeight(content, remarks.kept);

  let columns = 1;
  const single = fitLines(buildLines(doc, content.sections, 1), roomOn(0) - closing, 1);
  let pages = single && [single];
  if (!pages) {
    columns = 2;
    pages = paginate(buildLines(doc, content.sections, 2), roomOn(0), roomOn(1), closing);
  }

  /** Letterhead and details. Returns where the items start. */
  const startPage = (page: number) => {
    if (page > 0) doc.addPage(format, "landscape");
    const y = drawLetterhead(doc, {
      brand: content.brand,
      logo,
      title: content.title,
      details: [content.number, content.date],
      margin: MARGIN,
    });
    return drawFields(doc, fieldsOn(page), y, MARGIN) - 2;
  };

  const width = columnWidth(columns);
  let y = 0;
  pages.forEach((pageColumns, page) => {
    y = startPage(page);
    pageColumns.forEach((lines, index) =>
      drawColumn(doc, lines, MARGIN + index * (width + GUTTER), y, width, itemFont(columns)),
    );
    y += Math.max(0, ...pageColumns.map(sumHeight)) + 2;
  });
  drawClosing(doc, content, remarks.kept, y);

  y += closing + 3;
  for (const line of continued) {
    if (y > PAGE_HEIGHT - footer - 2) y = startPage(doc.getNumberOfPages()) + 3;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(INK);
    doc.text(line, MARGIN, y);
    y += TEXT_LINE;
  }

  const pageCount = doc.getNumberOfPages();
  const foot = PAGE_HEIGHT - FOOT;
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(INK);
    const note = pageCount > 1 ? `Page ${page} of ${pageCount}  |  ` : "";
    doc.text(`${note}Computer generated`, PAGE_WIDTH - MARGIN, foot, { align: "right" });
    staff.forEach((line, index) =>
      doc.text(line, MARGIN, foot - (staff.length - 1 - index) * FOOTER_LINE),
    );
  }

  return doc;
}
