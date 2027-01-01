import type jsPDF from "jspdf";
import autoTable, {
  type CellHookData,
  type RowInput,
  type Table,
  type UserOptions,
} from "jspdf-autotable";
import { INK, RULE, SHADE } from "./page";

const LARGEST_FONT = 8.5;
const SMALLEST_FONT = 7;
const PADDING_X = 1.5;
const PADDING_Y = 0.95;
/** Extra room where a column of amounts is followed by a column of text. */
const AMOUNT_GAP = 2.5;
/** Least share of the page for a column that is allowed to wrap. */
const WRAP_SHARE = 0.24;

export interface PdfTableOptions {
  startY: number;
  head: string[][];
  body: RowInput[];
  foot?: RowInput[];
  /** Columns with long lists, such as test names. Only these may take more than one line. */
  wrap?: number[];
  align?: Record<number, Alignment>;
  bold?: number[];
  /** Rows to shade and print bold, such as a total. */
  strongRows?: number[];
  margin?: number;
  tableWidth?: number;
  didDrawPage?: UserOptions["didDrawPage"];
  didParseCell?: (cell: CellHookData) => void;
}

const textOf = (cell: unknown): string => {
  if (cell === null || cell === undefined) return "";
  if (typeof cell === "object" && "content" in cell) return textOf(cell.content);
  return Array.isArray(cell) ? cell.join("\n") : String(cell);
};

const spanOf = (cell: unknown): number =>
  cell && typeof cell === "object" && "colSpan" in cell ? Number(cell.colSpan) || 1 : 1;

/** Text by column. A cell across several columns does not set the width of any of them. */
const rowsOf = (rows: RowInput[] = []): string[][] =>
  rows.map((row) =>
    (Array.isArray(row) ? row : Object.values(row)).flatMap((cell) => {
      const span = spanOf(cell);
      return span > 1 ? Array<string>(span).fill("") : [textOf(cell)];
    }),
  );

const AMOUNT = /^-?\s?(BDT\s)?-?[\d,]+(\.\d+)?%?$/;

/**
 * Work out column widths from the text that will be printed. The font shrinks
 * in small steps until every column fits on one line; only the `wrap` columns
 * give up room. A word is never cut in half unless it is wider than the page.
 */
export function fitColumns(
  doc: jsPDF,
  rows: string[][],
  available: number,
  wrap: number[] = [],
  gaps: number[] = [],
): { fontSize: number; widths: number[]; fits: boolean } {
  const columns = Math.max(...rows.map((row) => row.length));
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  const widest = (split: RegExp) =>
    Array.from({ length: columns }, (_, column) =>
      Math.max(
        ...rows.map((row) =>
          Math.max(0, ...(row[column] ?? "").split(split).map((part) => doc.getTextWidth(part))),
        ),
      ),
    );
  const lines = widest(/\n/);
  const words = widest(/\s+/);
  const atSize = (size: number, width: number, column: number) =>
    (width * size) / 10 + PADDING_X * 2 + 0.3 + (gaps[column] ?? 0);
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

  for (let fontSize = LARGEST_FONT; fontSize >= SMALLEST_FONT; fontSize -= 0.25) {
    const full = lines.map((width, column) => atSize(fontSize, width, column));
    const least = full.map((width, column) =>
      wrap.includes(column)
        ? Math.max(Math.min(width, available * WRAP_SHARE), atSize(fontSize, words[column], column))
        : width,
    );
    const spare = available - sum(least);
    if (spare < 0) continue;
    const wanted = full.map((width, column) => width - least[column]);
    const shortage = sum(wanted);
    if (shortage > spare) {
      return {
        fontSize,
        fits: true,
        widths: least.map((width, column) => width + (spare * wanted[column]) / shortage),
      };
    }
    const extra = (available - sum(full)) / sum(full);
    return { fontSize, fits: true, widths: full.map((width) => width * (1 + extra)) };
  }

  // Too much for one line each. Cap the widest columns until the table fits, so
  // that only the longest values wrap and the short columns stay on one line.
  const full = lines.map((width, column) => atSize(SMALLEST_FONT, width, column));
  const least = words.map((width, column) => atSize(SMALLEST_FONT, width, column));
  const capped = (cap: number) =>
    full.map((width, column) =>
      Math.max(least[column], Math.min(width, wrap.includes(column) ? cap * 2 : cap)),
    );
  let low = 0;
  let high = available;
  for (let step = 0; step < 24; step += 1) {
    const cap = (low + high) / 2;
    if (sum(capped(cap)) > available) high = cap;
    else low = cap;
  }
  const narrow = capped(low);
  return {
    fontSize: SMALLEST_FONT,
    fits: false,
    widths: narrow.map((width) => (width * available) / sum(narrow)),
  };
}

type Alignment = "left" | "center" | "right";

function alignColumns(
  head: string[][],
  printed: string[][],
  chosen: PdfTableOptions["align"],
): Alignment[] {
  const columns = Math.max(...[...head, ...printed].map((row) => row.length));
  return Array.from({ length: columns }, (_, column) => {
    if (chosen?.[column]) return chosen[column];
    if (/^(#|SN|No\.)$/i.test(head[0]?.[column] ?? "")) return "center";
    const filled = printed.map((row) => row[column]?.trim()).filter(Boolean);
    return filled.length > 0 && filled.every((text) => AMOUNT.test(text as string))
      ? "right"
      : "left";
  });
}

const gapsFor = (alignment: Alignment[]) =>
  alignment.map((align, column) =>
    align === "left" && alignment[column - 1] === "right" ? AMOUNT_GAP : 0,
  );

/** True when the rows need a sideways page to stay on one line each. */
export function needsLandscape(
  doc: jsPDF,
  {
    head,
    body,
    wrap,
    align,
    margin = 10,
  }: Pick<PdfTableOptions, "head" | "body" | "wrap" | "align" | "margin">,
): boolean {
  const printed = rowsOf(body);
  const gaps = gapsFor(alignColumns(head, printed, align));
  return !fitColumns(doc, [...head, ...printed], 210 - margin * 2, wrap, gaps).fits;
}

/** Draw a table that prints clearly in black and white. Returns the y just below it. */
export function drawTable(doc: jsPDF, options: PdfTableOptions): number {
  const { startY, head, body, foot, wrap, bold = [], strongRows = [], margin = 10 } = options;
  const printed = rowsOf(body);
  const tableWidth = options.tableWidth ?? doc.internal.pageSize.width - margin * 2;
  const alignment = alignColumns(head, printed, options.align);
  const gaps = gapsFor(alignment);
  const { fontSize, widths } = fitColumns(
    doc,
    [...head, ...printed, ...rowsOf(foot)],
    tableWidth,
    wrap,
    gaps,
  );

  autoTable(doc, {
    startY,
    head,
    body,
    foot,
    theme: "plain",
    margin: { left: margin, right: margin, top: 14, bottom: 12 },
    tableWidth,
    rowPageBreak: "avoid",
    showFoot: "lastPage",
    styles: {
      font: "helvetica",
      fontSize,
      textColor: INK,
      cellPadding: { vertical: PADDING_Y, horizontal: PADDING_X },
      valign: "middle",
      overflow: "linebreak",
      lineColor: RULE,
      lineWidth: { top: 0, right: 0, bottom: 0.1, left: 0 },
    },
    headStyles: {
      fontStyle: "bold",
      fillColor: SHADE,
      lineColor: INK,
      lineWidth: { top: 0.3, right: 0, bottom: 0.3, left: 0 },
    },
    footStyles: {
      fontStyle: "bold",
      lineColor: INK,
      lineWidth: { top: 0.3, right: 0, bottom: 0.3, left: 0 },
    },
    columnStyles: Object.fromEntries(
      widths.map((cellWidth, column) => [
        column,
        { cellWidth, fontStyle: bold.includes(column) ? ("bold" as const) : ("normal" as const) },
      ]),
    ),
    didParseCell: (cell) => {
      cell.cell.styles.halign =
        cell.section === "foot" && cell.cell.colSpan > 1
          ? "right"
          : (alignment[cell.column.index] ?? "left");
      if (gaps[cell.column.index] && cell.cell.colSpan === 1) {
        cell.cell.styles.cellPadding = {
          vertical: PADDING_Y,
          right: PADDING_X,
          left: PADDING_X + gaps[cell.column.index],
        };
      }
      if (cell.section === "body" && strongRows.includes(cell.row.index)) {
        cell.cell.styles.fontStyle = "bold";
        cell.cell.styles.fillColor = SHADE;
      }
      options.didParseCell?.(cell);
    },
    didDrawPage: options.didDrawPage,
  });
  return (doc as jsPDF & { lastAutoTable?: Table }).lastAutoTable?.finalY ?? startY;
}
