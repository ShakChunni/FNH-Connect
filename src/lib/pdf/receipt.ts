import jsPDF from "jspdf";
import { formatBDT } from "@/lib/timezone";
import {
  drawFields,
  drawLetterhead,
  INK,
  loadLogo,
  measureFields,
  RULE,
  SHADE,
  SOFT_INK,
  type PdfBrand,
  type PdfField,
} from "./page";

/**
 * "two-copies" puts a patient copy and an office copy on one A4 sheet, to be
 * cut in half. "half-page" makes a single A5 page. Bills that are too long for
 * half a page use a full A4 page either way.
 */
export type ReceiptPaper = "two-copies" | "half-page";
export const RECEIPT_PAPER: ReceiptPaper = "two-copies";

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

const A4_WIDTH = 210;
const A4_HEIGHT = 297;
const HALF_HEIGHT = A4_HEIGHT / 2;
const MARGIN = 10;
const WIDTH = A4_WIDTH - MARGIN * 2;
const GUTTER = 6;
const HEAD_ROW = 5.4;
const ITEM_ROW = 4.7;
const ITEM_LINE = 3.3;
const TOTAL_ROW = 4.6;
const TOTALS_WIDTH = 74;
const FOOTER = 7;

export const money = (value: number | null | undefined): string =>
  Number(value ?? 0).toLocaleString("en-US", { maximumFractionDigits: 2 });

type Line =
  | { kind: "head"; section: ReceiptSection; height: number }
  | { kind: "item"; section: ReceiptSection; number: number; text: string[]; value: string; height: number };

const columnWidth = (columns: number) => (WIDTH - GUTTER * (columns - 1)) / columns;

function buildLines(doc: jsPDF, sections: ReceiptSection[], columns: number): Line[] {
  const room = columnWidth(columns) - 8 - 20;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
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
        columns[columns.length - 1].push({ kind: "head", section: line.section, height: HEAD_ROW });
        used = HEAD_ROW;
      }
    }
    columns[columns.length - 1].push(line);
    used += line.height;
  });
  return columns;
}

const sumHeight = (lines: Line[]) => lines.reduce((total, line) => total + line.height, 0);

function drawColumn(doc: jsPDF, lines: Line[], x: number, top: number, width: number) {
  let y = top;
  const right = x + width;
  for (const line of lines) {
    if (line.kind === "head") {
      doc.setFillColor(...SHADE);
      doc.rect(x, y, width, HEAD_ROW, "F");
      doc.setDrawColor(INK);
      doc.setLineWidth(0.3);
      doc.line(x, y, right, y);
      doc.line(x, y + HEAD_ROW, right, y + HEAD_ROW);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(INK);
      doc.text("SN", x + 1.5, y + 3.8);
      doc.text(line.section.heading, x + 8, y + 3.8);
      doc.text(line.section.valueHeading, right - 1.5, y + 3.8, { align: "right" });
    } else {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(INK);
      doc.text(String(line.number), x + 1.5, y + 3.3);
      line.text.forEach((text, index) => doc.text(text, x + 8, y + 3.3 + index * ITEM_LINE));
      doc.setFont("helvetica", "bold");
      doc.text(line.value, right - 1.5, y + 3.3, { align: "right" });
      doc.setDrawColor(RULE);
      doc.setLineWidth(0.1);
      doc.line(x, y + line.height, right, y + line.height);
    }
    y += line.height;
  }
}

function remarkLines(doc: jsPDF, remarks: string | null | undefined): string[] {
  if (!remarks?.trim()) return [];
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  return doc.splitTextToSize(`Remarks: ${remarks.trim()}`, WIDTH - TOTALS_WIDTH - 8);
}

function drawClosing(doc: jsPDF, content: ReceiptContent, top: number) {
  const right = A4_WIDTH - MARGIN;
  const left = right - TOTALS_WIDTH;
  let y = top + 3.6;
  for (const total of content.totals) {
    if (total.strong) {
      doc.setDrawColor(INK);
      doc.setLineWidth(0.3);
      doc.line(left, y - 3.5, right, y - 3.5);
    }
    doc.setTextColor(INK);
    doc.setFont("helvetica", total.strong ? "bold" : "normal");
    doc.setFontSize(total.strong ? 9.5 : 8.5);
    doc.text(total.label, left + 1.5, y);
    doc.setFont("helvetica", "bold");
    doc.text(total.value, right - 1.5, y, { align: "right" });
    y += TOTAL_ROW;
  }

  let remarksY = top + 3.6;
  if (content.due !== undefined) {
    const label = content.stamp ?? (content.due > 0 ? `DUE  BDT ${money(content.due)}` : "PAID");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    const width = doc.getTextWidth(label) + 8;
    doc.setDrawColor(INK);
    doc.setLineWidth(content.due > 0 ? 0.9 : 0.4);
    doc.roundedRect(MARGIN + 0.5, top + 1, width, 8.5, 1.2, 1.2, "S");
    doc.text(label, MARGIN + 4.5, top + 6.9);
    remarksY = top + 13.5;
  }
  const remarks = remarkLines(doc, content.remarks);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(INK);
  remarks.forEach((line, index) => doc.text(line, MARGIN, remarksY + index * 3.2));
}

function closingHeight(doc: jsPDF, content: ReceiptContent): number {
  const left =
    (content.due === undefined ? 3 : 11) + remarkLines(doc, content.remarks).length * 3.2;
  return 2 + Math.max(content.totals.length * TOTAL_ROW + 1, left);
}

/** Build a compact receipt, using half an A4 page whenever the bill fits on it. */
export async function buildReceipt(
  content: ReceiptContent,
  paper: ReceiptPaper = RECEIPT_PAPER,
): Promise<jsPDF> {
  const logo = await loadLogo(content.brand);
  const ruler = new jsPDF();
  const headHeight = 7 + 15.5 + 5 + measureFields(ruler, content.fields, MARGIN);
  const closing = closingHeight(ruler, content);
  const roomOn = (height: number) => height - headHeight - closing - FOOTER;

  const fitOn = (height: number, columns: number) => {
    const lines = buildLines(ruler, content.sections, columns);
    // Two even columns look better than one full and one short.
    const room = roomOn(height);
    for (let limit = Math.min(room, sumHeight(lines) / columns); limit <= room; limit += 1) {
      const filled = flow(lines, limit);
      if (filled.length <= columns) return filled;
    }
    const filled = flow(lines, room);
    return filled.length <= columns ? filled : null;
  };

  let half = true;
  let columns = 1;
  let filled = fitOn(HALF_HEIGHT, 1);
  if (!filled) {
    columns = 2;
    filled = fitOn(HALF_HEIGHT, 2);
  }
  if (!filled) {
    half = false;
    columns = 1;
    filled = fitOn(A4_HEIGHT, 1);
  }
  if (!filled) {
    columns = 2;
    filled = flow(buildLines(ruler, content.sections, 2), roomOn(A4_HEIGHT));
  }

  const singleHalf = half && paper === "half-page";
  const pageFormat: [number, number] = [A4_WIDTH, singleHalf ? HALF_HEIGHT : A4_HEIGHT];
  const doc = new jsPDF({ format: pageFormat, orientation: singleHalf ? "landscape" : "portrait" });
  const pages: Line[][][] = [];
  for (let start = 0; start < filled.length; start += columns) {
    pages.push(filled.slice(start, start + columns));
  }
  const printedAt = formatBDT(new Date(), "d MMM yyyy, h:mm a");

  const draw = (top: number, height: number, page: number, copy?: string) => {
    let y = drawLetterhead(doc, {
      brand: content.brand,
      logo,
      title: content.title,
      details: [content.number, content.date],
      top: top + 7,
      margin: MARGIN,
    });
    y = drawFields(doc, content.fields, y, MARGIN) - 2;
    const width = columnWidth(columns);
    const pageColumns = pages[page] ?? [];
    pageColumns.forEach((lines, index) =>
      drawColumn(doc, lines, MARGIN + index * (width + GUTTER), y, width),
    );
    if (page === pages.length - 1) {
      drawClosing(doc, content, y + Math.max(0, ...pageColumns.map(sumHeight)) + 2);
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(SOFT_INK);
    const foot = top + height - 5;
    const copyNote = [
      copy,
      pages.length > 1 ? `Page ${page + 1} of ${pages.length}` : "",
      "Computer generated",
    ]
      .filter(Boolean)
      .join("  |  ");
    doc.text(copyNote, A4_WIDTH - MARGIN, foot, { align: "right" });
    // Long staff names take a second line instead of running into the note.
    const staffLines: string[] = doc.splitTextToSize(
      `${content.staff}  |  Printed ${printedAt}`,
      WIDTH - doc.getTextWidth(copyNote) - 6,
    );
    staffLines.forEach((line, index) =>
      doc.text(line, MARGIN, foot - (staffLines.length - 1 - index) * 2.8),
    );
  };

  if (half && paper === "two-copies") {
    draw(0, HALF_HEIGHT, 0, "Patient copy");
    draw(HALF_HEIGHT, HALF_HEIGHT, 0, "Office copy");
    doc.setDrawColor(SOFT_INK);
    doc.setLineWidth(0.2);
    doc.setLineDashPattern([2, 1.5], 0);
    doc.line(0, HALF_HEIGHT, A4_WIDTH, HALF_HEIGHT);
    doc.setLineDashPattern([], 0);
  } else {
    pages.forEach((_, page) => {
      if (page > 0) doc.addPage(pageFormat, "portrait");
      draw(0, singleHalf ? HALF_HEIGHT : A4_HEIGHT, page);
    });
  }

  return doc;
}
