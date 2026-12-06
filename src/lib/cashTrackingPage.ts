import { z } from "zod";

export const CASH_PAGE_SIZES = [25, 50, 100] as const;
export const DEFAULT_CASH_PAGE_SIZE = CASH_PAGE_SIZES[0];

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
});
const integer = (max: number) => z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(max));

const cashTrackingQuery = z.object({
  staffId: integer(2_147_483_647).optional(),
  page: integer(Number.MAX_SAFE_INTEGER).optional(),
  pageSize: integer(Math.max(...CASH_PAGE_SIZES)).optional(),
  startDate: date.optional(),
  endDate: date.optional(),
  status: z.enum(["Active", "Closed"]).optional(),
  search: z.string().trim().max(150).optional(),
  includeSystemAdmin: z.enum(["true", "false"]).optional(),
}).refine(input => !input.startDate || !input.endDate || input.startDate <= input.endDate);

export function parseCashTrackingQuery(params: URLSearchParams) {
  const result = cashTrackingQuery.safeParse(Object.fromEntries(params));
  if (!result.success) return null;
  const { page, pageSize, includeSystemAdmin, ...filters } = result.data;
  return {
    page: page ?? 1,
    pageSize: pageSize ?? DEFAULT_CASH_PAGE_SIZE,
    filters: { ...filters, excludeSystemAdmin: includeSystemAdmin !== "true" },
  };
}
