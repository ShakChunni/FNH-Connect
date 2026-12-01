import { Prisma } from "@prisma/client";
import { GENERAL_TO_INFERTILITY_TRANSFER_MARKER } from "@/lib/infertilityTransfer";
import { buildBDTQueryDateRange, getBDTPresetCalendarRange } from "@/lib/timezone";
import { prisma } from "@/lib/prisma";

export type CashHandoverPeriod = "active" | "today" | "last7days";
type Portals = { general: boolean; infertility: boolean };
const number = (value: unknown) => Number(value ?? 0);
const money = (value: number) => Math.round(value * 100) / 100;

export async function getCashHandover(staffId: number, allowed: Portals, period: CashHandoverPeriod) {
  const range = getBDTPresetCalendarRange(period);
  const bounds = buildBDTQueryDateRange(range.start, range.end);
  const where = period === "active" ? { staffId, isActive: true } : { staffId, startTime: { gte: new Date(bounds.startDate!), lt: new Date(bounds.endDate!) } };
  const select = { id: true, startTime: true, isActive: true, openingCash: true, systemCash: true, closingCash: true, variance: true, totalCollected: true, totalRefunded: true } as const;
  // Both sides are a consistent snapshot. Access is limited to the signed-in staff member.
  return prisma.$transaction(async tx => {
    const [general, hsi] = await Promise.all([
      allowed.general ? tx.shift.findMany({ where, select, orderBy: { startTime: "desc" } }) : [],
      allowed.infertility ? tx.infertilityShift.findMany({ where, select: { ...select, sourceShiftId: true }, orderBy: { startTime: "desc" } }) : [],
    ]);
    const generalIds = new Set(general.map(s => s.id));
    const hsiIds = new Set(hsi.map(s => s.id));
    const movements = await tx.infertilityCashMovement.findMany({
      where: {
        isMigrationSuperseded: false,
        sourceCashMovementId: { not: null },
        movementType: { in: ["COLLECTION", "PAYMENT_RECEIVED", "REFUND"] },
        payment: { isMigrationSuperseded: false, notes: { contains: GENERAL_TO_INFERTILITY_TRANSFER_MARKER } },
        shift: { staffId, OR: [{ id: { in: [...hsiIds] } }, { sourceShiftId: { in: [...generalIds] } }] },
      },
      orderBy: [{ timestamp: "desc" }, { id: "desc" }],
      select: {
        id: true, amount: true, movementType: true, timestamp: true, shiftId: true,
        shift: { select: { sourceShiftId: true } },
        payment: { select: { paymentAllocations: {
          where: { isMigrationSuperseded: false, serviceCharge: { isMigrationSuperseded: false } },
          select: { serviceCharge: { select: { infertilityTest: { select: { testNumber: true, sourcePathologyTestId: true, infertilityPatient: { select: { caseNumber: true } } } } } } },
        } } },
      },
    });
    const raw = movements.flatMap(movement => {
      const investigations = movement.payment?.paymentAllocations.flatMap(row => {
        const test = row.serviceCharge.infertilityTest;
        return test?.sourcePathologyTestId ? [test] : [];
      }) ?? [];
      const test = investigations.length && investigations.every(x => x.testNumber === investigations[0].testNumber) ? investigations[0] : null;
      return test ? [{ movement, test }] : [];
    });
    const sourceIds = [...new Set(raw.map(({ test }) => test.sourcePathologyTestId!))];
    const sources = await tx.pathologyTest.findMany({ where: { id: { in: sourceIds }, migratedToInfertility: true }, select: { id: true, testNumber: true } });
    const sourceRefs = new Map(sources.map(source => [source.id, source.testNumber.replace(/^TRANSFERRED-/, "")]));
    const signed = (movement: typeof movements[number]) => number(movement.amount) * (movement.movementType === "REFUND" ? -1 : 1);
    const confirmed = raw.filter(({ test }) => sourceRefs.has(test.sourcePathologyTestId!));
    function summarise(shifts: Array<Prisma.ShiftGetPayload<{ select: typeof select }>>, side: keyof Portals) {
      const rows = shifts.map(s => ({
        id: s.id, start: s.startTime.toISOString(), active: s.isActive,
        collected: number(s.totalCollected), refunded: number(s.totalRefunded),
        expected: number(s.systemCash), opening: number(s.openingCash),
        closing: s.isActive ? null : number(s.closingCash), variance: s.isActive ? null : number(s.variance),
        transferred: 0,
      }));
      for (const row of rows) row.transferred = money(confirmed.reduce((sum, { movement }) =>
        sum + ((side === "general" ? movement.shift.sourceShiftId === row.id : movement.shiftId === row.id) ? signed(movement) : 0), 0));
      const total = (key: "collected" | "refunded" | "expected" | "transferred") => money(rows.reduce((sum, row) => sum + row[key], 0));
      return { shifts: rows, collected: total("collected"), refunded: total("refunded"), expected: total("expected"), transferred: total("transferred") };
    }
    return {
      general: allowed.general ? summarise(general, "general") : null,
      hsi: allowed.infertility ? summarise(hsi, "infertility") : null,
      transferCount: confirmed.length,
      transfers: confirmed.slice(0, 100).map(({ movement, test }) => ({
        id: movement.id, at: movement.timestamp.toISOString(), amount: number(movement.amount),
        kind: movement.movementType === "REFUND" ? "Refund" : "Collection",
        original: sourceRefs.get(test.sourcePathologyTestId!), receipt: allowed.infertility ? test.testNumber : null,
        caseNumber: allowed.infertility ? test.infertilityPatient.caseNumber : null,
        generalShift: allowed.general ? movement.shift.sourceShiftId : null,
        hsiShift: allowed.infertility ? movement.shiftId : null,
      })),
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
}
