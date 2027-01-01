import { format } from "date-fns";
import jsPDF from "jspdf";
import { formatBDT } from "@/lib/timezone";
import {
  drawFields,
  drawHeading,
  drawLetterhead,
  drawPageFooters,
  drawStats,
  INK,
  loadLogo,
  type PdfBrand,
  type PdfField,
  type PdfStat,
} from "./page";
import { drawTable, needsLandscape, type PdfTableOptions } from "./table";

const TOP = 14;
const GAP = 7;

interface ReportTable extends Omit<PdfTableOptions, "startY"> {
  /** Turn the page sideways when the rows do not fit on one line each. */
  wide?: boolean;
  /** Printed in place of an empty table. */
  empty?: string;
}

/** A report made of stacked sections. Each one continues below the last. */
export class PdfReport {
  private constructor(
    readonly doc: jsPDF,
    private y: number,
  ) {}

  static async start(options: {
    brand: PdfBrand;
    title: string;
    details: string[];
    orientation?: "portrait" | "landscape";
    paper?: "a4" | "a5";
  }) {
    const doc = new jsPDF({ orientation: options.orientation, format: options.paper });
    const logo = await loadLogo(options.brand);
    return new PdfReport(doc, drawLetterhead(doc, { ...options, logo }));
  }

  /** A5 has little height, so everything sits closer together. */
  private get small() {
    const { width, height } = this.doc.internal.pageSize;
    return width * height < 210 * 200;
  }

  private get gap() {
    return this.small ? 5.5 : GAP;
  }

  private newPage(orientation: "portrait" | "landscape" = "portrait") {
    this.doc.addPage("a4", orientation);
    this.y = TOP;
  }

  fields(fields: PdfField[], heading?: string) {
    if (heading) this.y = drawHeading(this.doc, heading, this.y) + 3.5;
    this.y = drawFields(this.doc, fields, this.y) + (this.small ? 0 : 3);
  }

  stats(stats: PdfStat[]) {
    this.y = drawStats(this.doc, stats, this.y - 1);
  }

  note(text: string) {
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(9.5);
    this.doc.setTextColor(INK);
    this.doc.text(text, 10, this.y);
    this.y += this.gap;
  }

  table(heading: string, { wide, empty = "Nothing to show.", ...table }: ReportTable) {
    if (table.body.length === 0) {
      this.y = drawHeading(this.doc, heading, this.y) + 3;
      this.note(empty);
      return;
    }
    const { width, height } = this.doc.internal.pageSize;
    if (wide && width < height && needsLandscape(this.doc, table)) this.newPage("landscape");
    this.y = drawHeading(this.doc, heading, this.y);
    this.y =
      drawTable(this.doc, { dense: this.small, ...table, startY: this.y }) + this.gap;
  }

  /** `openDialog` opens the print window by itself; otherwise the report is only shown. */
  finish(note: string, openDialog = false): jsPDF {
    drawPageFooters(this.doc, `${note}  |  Printed ${formatBDT(new Date(), "d MMM yyyy, h:mm a")}`);
    if (openDialog) this.doc.autoPrint();
    return this.doc;
  }
}

/**
 * Print a long list of short rows as two halves next to each other, which takes
 * half the height. The total goes below the right half.
 */
export function sideBySide(
  head: string[],
  rows: (string | number)[][],
  total: (string | number)[],
): Pick<PdfTableOptions, "head" | "body" | "foot"> {
  if (rows.length <= 8) return { head: [head], body: rows, foot: [total] };
  const half = Math.ceil(rows.length / 2);
  const blank = head.map(() => "");
  const [label, ...sums] = total;
  return {
    head: [[...head, "", ...head]],
    body: rows.slice(0, half).map((row, index) => [...row, "", ...(rows[half + index] ?? blank)]),
    foot: [[{ content: String(label), colSpan: head.length + 2 }, ...sums]],
  };
}

/** The dates a report covers, in words. */
export function reportPeriodLabel(filters?: {
  dateRange?: string;
  startDate?: Date | null;
  endDate?: Date | null;
}): string {
  const day = (date: Date) => format(date, "d MMM yyyy");
  if (filters?.startDate && filters.endDate) {
    const start = day(filters.startDate);
    const end = day(filters.endDate);
    return start === end ? start : `${start} - ${end}`;
  }
  const preset = filters?.dateRange;
  if (!preset || preset === "all") return "All Time";

  const now = new Date();
  const daysAgo = (days: number) =>
    day(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days));
  switch (preset) {
    case "today":
      return day(now);
    case "yesterday":
      return daysAgo(1);
    case "last7days":
      return `${daysAgo(7)} - ${day(now)}`;
    case "last30days":
      return `${daysAgo(30)} - ${day(now)}`;
    case "thisMonth":
      return `${day(new Date(now.getFullYear(), now.getMonth(), 1))} - ${day(now)}`;
    case "custom":
      return "Custom Range";
    default:
      return preset;
  }
}

export const percent = (part: number, whole: number): string =>
  `${whole > 0 ? ((part / whole) * 100).toFixed(1) : "0"}%`;

export const sumOf = <T>(rows: T[], pick: (row: T) => number | null | undefined): number =>
  rows.reduce((total, row) => total + Number(pick(row) ?? 0), 0);

/** Group rows by a name, keeping the order in which the names first appear. */
export function groupRows<T>(rows: T[], nameOf: (row: T) => string): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const name = nameOf(row);
    const group = groups.get(name);
    if (group) group.push(row);
    else groups.set(name, [row]);
  }
  return Array.from(groups);
}
