import { prisma } from "@/lib/prisma";
import {
  isAdminRole,
  isReceptionistRole,
  isSystemAdminRole,
  normalizeRole,
} from "@/lib/roles";
import type { AuthenticatedUser } from "@/types/auth";

export interface SessionCashStaffOption {
  id: number;
  fullName: string;
  role: string;
}

type CashStaff = SessionCashStaffOption & { isActive: boolean; isReceptionist: boolean };

export interface SessionCashStaffContext {
  canSelectStaff: boolean;
  selectedStaffId: number | null;
  staffIds: number[];
  selectedStaffName: string;
  staffOptions: SessionCashStaffOption[];
  /** Everyone counted together when no one is selected. */
  cashStaff: CashStaff[];
}

export function parseSessionCashStaffId(value: string | null): number | null | undefined {
  if (value === null || value === "all") return null;
  const staffId = Number(value);
  return /^\d+$/.test(value) && staffId > 0 && staffId <= 2_147_483_647 ? staffId : undefined;
}

export async function resolveSessionCashStaffContext(
  user: AuthenticatedUser,
  requestedStaffId: number | null,
): Promise<SessionCashStaffContext | null> {
  if (!isAdminRole(user.role)) {
    const staff = await prisma.staff.findUnique({
      where: { id: user.staffId },
      select: { id: true, fullName: true },
    });
    return staff ? {
      canSelectStaff: false,
      selectedStaffId: staff.id,
      selectedStaffName: staff.fullName,
      staffIds: [staff.id],
      staffOptions: [],
      cashStaff: [],
    } : null;
  }

  const staff = await prisma.staff.findMany({
    where: { user: { isNot: null } },
    select: {
      id: true,
      fullName: true,
      role: true,
      isActive: true,
      user: { select: { role: true, isActive: true } },
    },
    orderBy: { fullName: "asc" },
  });
  const systemAdmin = isSystemAdminRole(user.role);
  const staffOptions: SessionCashStaffOption[] = [];
  const cashStaff: CashStaff[] = [];
  for (const member of staff) {
    if (!member.user) continue;
    const { id, fullName } = member;
    const role = normalizeRole(member.user.role);
    const isActive = member.isActive && member.user.isActive;
    if (!isSystemAdminRole(role)) {
      // Anyone can take cash, so every account counts. Deactivating one must not
      // remove its cash from reports.
      cashStaff.push({ id, fullName, role, isActive, isReceptionist: isReceptionistRole(role) });
    } else if (!(isActive && systemAdmin)) {
      // System admins are left out of the totals. They can only open their own kind.
      continue;
    }
    staffOptions.push({ id, fullName, role: isActive ? member.role : `${member.role} (inactive)` });
  }

  const selectedStaff = staffOptions.find(member => member.id === requestedStaffId);
  if (requestedStaffId !== null && !selectedStaff) return null;

  return {
    canSelectStaff: true,
    selectedStaffId: selectedStaff?.id ?? null,
    selectedStaffName: selectedStaff?.fullName ?? "All staff",
    staffIds: selectedStaff ? [selectedStaff.id] : cashStaff.map(member => member.id),
    staffOptions,
    cashStaff: selectedStaff ? [] : cashStaff,
  };
}

/**
 * One row for each person. Receptionists are always listed; everyone else appears
 * once they take or refund money, or admit a patient, in the period.
 */
export function summarizeStaffCash(
  staff: SessionCashStaffContext,
  shifts: { staffId: number; totalCollected: number; totalRefunded: number; transactionCount: number }[],
  openStaffIds: Set<number>,
  admittingStaffIds: Set<number> = new Set(),
) {
  const totals = new Map<number, { totalCollected: number; totalRefunded: number; transactionCount: number }>();
  for (const shift of shifts) {
    const row = totals.get(shift.staffId) ?? { totalCollected: 0, totalRefunded: 0, transactionCount: 0 };
    row.totalCollected += shift.totalCollected;
    row.totalRefunded += shift.totalRefunded;
    row.transactionCount += shift.transactionCount;
    totals.set(shift.staffId, row);
  }
  return staff.cashStaff
    .filter(member => totals.has(member.id) || admittingStaffIds.has(member.id) ||
      (member.isReceptionist && (member.isActive || openStaffIds.has(member.id))))
    .map(({ id, fullName, isActive }) => {
      const total = totals.get(id) ?? { totalCollected: 0, totalRefunded: 0, transactionCount: 0 };
      return {
        id, fullName, isActive, hasOpenShift: openStaffIds.has(id),
        ...total, netCash: total.totalCollected - total.totalRefunded,
      };
    });
}
