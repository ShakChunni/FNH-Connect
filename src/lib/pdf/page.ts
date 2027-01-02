import type jsPDF from "jspdf";

/**
 * Shared look for every printed document. Staff mostly print in black and
 * white, so nothing relies on colour: bold black text, thin rules and light grey.
 */
export const INK = "#000000";
export const RULE = "#9a9a9a";
export const SHADE: [number, number, number] = [235, 235, 235];

export type PdfBrand = "fnh" | "hsi";

const ADDRESS =
  "1257, Sholakia, Khorompatti Kishoreganj Sadar, Kishoreganj Dhaka, Bangladesh";
const PHONES = "+8801726219350, +8801701295016, +8801787993086";

export const PDF_BRANDS: Record<
  PdfBrand,
  { name: string; address: string; contact: string; logo: string }
> = {
  fnh: {
    name: "Feroza Nursing Home",
    address: ADDRESS,
    contact: `Mobile: ${PHONES}  |  firozanursinghome@gmail.com`,
    logo: "/fnh-logo.png",
  },
  hsi: {
    name: "HSI Center",
    address: ADDRESS,
    contact: `Mobile: ${PHONES}`,
    logo: "/hsi-logo.png",
  },
};

/** Documents stay usable without the logo, so a failed load is not an error. */
export function loadLogo(brand: PdfBrand): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = PDF_BRANDS[brand].logo;
  });
}

interface LetterheadOptions {
  brand: PdfBrand;
  logo: HTMLImageElement | null;
  title: string;
  /** Short lines under the title. The first one is bold. */
  details?: string[];
  /** Top edge in mm. */
  top?: number;
  margin?: number;
}

/** Logo and hospital on the left, document title on the right. Returns the next y. */
export function drawLetterhead(
  doc: jsPDF,
  { brand, logo, title, details = [], top = 7, margin = 10 }: LetterheadOptions,
): number {
  const right = doc.internal.pageSize.width - margin;
  const { name, address, contact } = PDF_BRANDS[brand];
  const left = logo ? margin + 16 : margin;
  if (logo) doc.addImage(logo, "PNG", margin, top, 13.5, 13.5);

  doc.setTextColor(INK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(name, left, top + 5.2);
  doc.setFontSize(12);
  doc.text(title, right, top + 4.8, { align: "right" });

  doc.setFontSize(7.5);
  doc.text(address, left, top + 9.3);
  doc.text(contact, left, top + 12.9);

  details.forEach((line, index) => {
    doc.setFontSize(index === 0 ? 10 : 8.5);
    doc.text(line, right, top + 9.4 + index * 3.9, { align: "right" });
  });

  const bottom = top + Math.max(15.5, 11 + details.length * 3.6);
  doc.setDrawColor(INK);
  doc.setLineWidth(0.4);
  doc.line(margin, bottom, right, bottom);
  return bottom + 5.5;
}

export interface PdfField {
  label: string;
  value: string | number | null | undefined;
  /** Columns to fill, out of three. The first is the widest, for names. */
  span?: 1 | 2 | 3;
  /** Print larger. For the patient's name. */
  prominent?: boolean;
}

const COLUMN_EDGES = [0, 0.39, 0.7, 1];
const LABEL_FONT = 8.5;
const VALUE_FONT = 9.5;
const PROMINENT_FONT = 12;
/** Values shrink to this before they take a second line. */
const SMALLEST_VALUE_FONT = 8.5;

interface PlacedField {
  x: number;
  valueX: number;
  label: string;
  fontSize: number;
  lines: string[];
}

function placeFields(doc: jsPDF, fields: PdfField[], margin: number) {
  const width = doc.internal.pageSize.width - margin * 2;
  const rows: PlacedField[][] = [];
  let column = 3;

  for (const { label, value, span = 1, prominent } of fields) {
    if (column + span > 3) {
      rows.push([]);
      column = 0;
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(LABEL_FONT);
    const x = margin + width * COLUMN_EDGES[column];
    const valueX = x + doc.getTextWidth(`${label}: `) + 0.6;
    doc.setFont("helvetica", "bold");
    const room = margin + width * COLUMN_EDGES[column + span] - valueX - 2;
    const text = String(value ?? "").trim() || "N/A";
    let fontSize = prominent ? PROMINENT_FONT : VALUE_FONT;
    doc.setFontSize(fontSize);
    while (fontSize > SMALLEST_VALUE_FONT && doc.getTextWidth(text) > room) {
      fontSize -= 0.25;
      doc.setFontSize(fontSize);
    }
    rows[rows.length - 1].push({
      x,
      valueX,
      label: `${label}:`,
      fontSize,
      lines: doc.splitTextToSize(text, room),
    });
    column += span;
  }
  return rows;
}

const FIELD_ROW = 5.1;
const FIELD_LINE = 3.8;
const rowHeight = (row: PlacedField[]) =>
  FIELD_ROW + (Math.max(...row.map((field) => field.lines.length)) - 1) * FIELD_LINE;

export function measureFields(doc: jsPDF, fields: PdfField[], margin = 10): number {
  return placeFields(doc, fields, margin).reduce((sum, row) => sum + rowHeight(row), 0);
}

export interface LongText {
  label: string;
  text: string;
}

/** Take the first lines for the space at hand. The remaining text is given back. */
export function shortenLines(lines: string[], most: number): { kept: string[]; rest: string } {
  if (lines.length <= most) return { kept: lines, rest: "" };
  const kept = lines.slice(0, most);
  const words = kept[most - 1].trimEnd().split(" ");
  // The last word makes room for the dots.
  const moved = words.length > 1 ? [words.pop() as string] : [];
  kept[most - 1] = `${words.join(" ")} ...`;
  return { kept, rest: [...moved, ...lines.slice(most)].join(" ") };
}

/** Keep every value within a number of lines. The remaining text is given back. */
export function shortenFields(doc: jsPDF, fields: PdfField[], most: number, margin = 10) {
  const placed = placeFields(doc, fields, margin).flat();
  const rest: LongText[] = [];
  const short = fields.map((field, index) => {
    const result = shortenLines(placed[index].lines, most);
    if (!result.rest) return field;
    rest.push({ label: field.label, text: result.rest });
    return { ...field, value: result.kept.join(" ") };
  });
  return { fields: short, rest };
}

/** Label and value pairs in three columns. Long text runs onto a new page. Returns the next y. */
export function drawFields(doc: jsPDF, fields: PdfField[], y: number, margin = 10): number {
  const bottom = doc.internal.pageSize.height - 12;
  for (const row of placeFields(doc, fields, margin)) {
    const lineCount = Math.max(...row.map((field) => field.lines.length));
    for (let index = 0; index < lineCount; index += 1) {
      if (y > bottom) {
        doc.addPage();
        y = 14;
      }
      for (const field of row) {
        if (index === 0) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(LABEL_FONT);
          doc.setTextColor(INK);
          doc.text(field.label, field.x, y);
        }
        if (field.lines[index] === undefined) continue;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(field.fontSize);
        doc.setTextColor(INK);
        doc.text(field.lines[index], field.valueX, y);
      }
      y += index === lineCount - 1 ? FIELD_ROW : FIELD_LINE;
    }
  }
  return y;
}

export interface PdfStat {
  label: string;
  value: string | number;
}

/** A tight grid of figures, four across. Returns the next y. */
export function drawStats(doc: jsPDF, stats: PdfStat[], y: number, margin = 10): number {
  const width = doc.internal.pageSize.width - margin * 2;
  const perRow = 4;
  const height = 12;
  doc.setLineWidth(0.2);
  doc.setDrawColor(RULE);
  for (let start = 0; start < stats.length; start += perRow) {
    const row = stats.slice(start, start + perRow);
    const cell = width / row.length;
    row.forEach((stat, index) => {
      const x = margin + index * cell;
      doc.rect(x, y, cell, height, "S");
      doc.setTextColor(INK);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.text(stat.label, x + 2.5, y + 4.4);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.text(String(stat.value), x + 2.5, y + 9.8);
    });
    y += height;
  }
  return y + 6;
}

/** Heading above a table. Starts a new page when too little room is left below it. */
export function drawHeading(doc: jsPDF, text: string, y: number, margin = 10): number {
  if (y > doc.internal.pageSize.height - 38) {
    doc.addPage();
    y = 14;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(INK);
  doc.text(text, margin, y);
  return y + 2;
}

/** Printers leave the edge of the paper blank, so the last line stays clear of it. */
export const FOOT = 7;

/** Page number and print details at the foot of every page. */
export function drawPageFooters(doc: jsPDF, note: string, margin = 10) {
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    const { width, height } = doc.internal.pageSize;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(INK);
    doc.text(note, margin, height - FOOT);
    doc.text(`Page ${page} of ${pages}`, width - margin, height - FOOT, { align: "right" });
  }
}
