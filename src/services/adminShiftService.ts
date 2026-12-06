import { prisma } from "@/lib/prisma";
import { Prisma, type Shift } from "@prisma/client";
import {
  GENERAL_TO_INFERTILITY_TRANSFER_MARKER,
  hasTransferredToInfertilityMarker,
} from "@/lib/infertilityTransfer";

export interface ShiftFilters {
  staffId?: number;
  startDate?: string;
  endDate?: string;
  status?: "Active" | "Closed";
  search?: string;
  excludeSystemAdmin?: boolean;
}

export interface CashTrackingStaffOption {
  id: number;
  fullName: string;
  role: string;
}

/**
 * Extracts a registration reference (e.g. GYNE-25-00001, PATH-25-00001)
 * from a refund cash movement description.
 */
function extractRefundReference(description?: string | null): string | null {
  if (!description) return null;
  const match = description.match(/for\s+([A-Z]+-\d{2}-\d{5})/i);
  return match ? match[1].toUpperCase() : null;
}

const paymentInLedger: Prisma.PaymentWhereInput = {
  OR: [{ notes: null }, { notes: { not: { contains: GENERAL_TO_INFERTILITY_TRANSFER_MARKER } } }],
};

const movementInLedger: Prisma.CashMovementWhereInput = {
  AND: [
    { OR: [{ description: null }, { description: { not: { contains: GENERAL_TO_INFERTILITY_TRANSFER_MARKER } } }] },
    { OR: [{ paymentId: null }, { payment: { is: paymentInLedger } }] },
  ],
};

function buildShiftWhere(filters: ShiftFilters): Prisma.ShiftWhereInput {
  const { staffId, startDate, endDate, status, search, excludeSystemAdmin } = filters;
  const midnight = (date: string) => new Date(`${date}T00:00:00+06:00`);
  return {
    staffId,
    startTime: startDate || endDate ? {
      gte: startDate ? midnight(startDate) : undefined,
      lt: endDate ? new Date(midnight(endDate).getTime() + 86_400_000) : undefined,
    } : undefined,
    isActive: status ? status === "Active" : undefined,
    staff: search || excludeSystemAdmin ? {
      fullName: search ? { contains: search, mode: "insensitive" } : undefined,
      user: excludeSystemAdmin ? { role: { not: "system-admin" } } : undefined,
    } : undefined,
  };
}

type CashReadClient = Pick<Prisma.TransactionClient, "shift" | "payment" | "cashMovement">;

function shiftAmounts(shift: Shift) {
  return {
    openingCash: shift.openingCash.toNumber(),
    closingCash: shift.closingCash.toNumber(),
    systemCash: shift.systemCash.toNumber(),
    variance: shift.variance.toNumber(),
    totalCollected: shift.totalCollected.toNumber(),
    totalRefunded: shift.totalRefunded.toNumber(),
  };
}

async function readShiftRows(
  db: CashReadClient, where: Prisma.ShiftWhereInput, slice?: { skip: number; take: number },
) {
  const shifts = await db.shift.findMany({
    ...slice,
    where,
    include: {
      staff: { select: { id: true, fullName: true, role: true } },
      _count: {
        select: {
          payments: { where: paymentInLedger },
          cashMovements: { where: movementInLedger },
        },
      },
    },
    orderBy: [{ startTime: "desc" }, { id: "desc" }],
  });
  return shifts.map(shift => ({ ...shift, ...shiftAmounts(shift) }));
}

export function getAdminShifts(filters: ShiftFilters) {
  return readShiftRows(prisma, buildShiftWhere(filters));
}

export async function getCashTrackingStaff(excludeSystemAdmin = true): Promise<CashTrackingStaffOption[]> {
  return prisma.staff.findMany({
    where: {
      shifts: { some: {} },
      user: excludeSystemAdmin ? { role: { not: "system-admin" } } : undefined,
    },
    select: { id: true, fullName: true, role: true },
    orderBy: [{ fullName: "asc" }, { id: "asc" }],
  });
}

export async function getShiftDetails(id: number) {
  const shift = await prisma.shift.findUnique({
    where: { id },
    include: {
      staff: {
        select: {
          id: true,
          fullName: true,
          role: true,
          phoneNumber: true,
        },
      },
      cashMovements: {
        orderBy: {
          timestamp: "desc",
        },
        include: {
          payment: {
            include: {
              patientAccount: {
                include: {
                  patient: {
                    select: {
                      id: true,
                      fullName: true,
                      phoneNumber: true,
                    },
                  },
                },
              },
              paymentAllocations: {
                include: {
                  serviceCharge: {
                    include: {
                      department: {
                        select: {
                          id: true,
                          name: true,
                        },
                      },
                      admission: {
                        select: {
                          doctor: {
                            select: {
                              id: true,
                              fullName: true,
                            },
                          },
                        },
                      },
                      pathologyTest: {
                        select: {
                          orderedBy: {
                            select: {
                              id: true,
                              fullName: true,
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!shift) return null;

  const filteredCashMovements = shift.cashMovements.filter((movement) => {
    if (hasTransferredToInfertilityMarker(movement.description)) {
      return false;
    }

    if (
      movement.payment &&
      hasTransferredToInfertilityMarker(movement.payment.notes)
    ) {
      return false;
    }

    return true;
  });

  // ── Post-process: resolve historical refunds without a linked payment ──
  const unresolvedRefs = new Set<string>();
  for (const movement of filteredCashMovements) {
    if (movement.movementType === "REFUND" && !movement.payment) {
      const ref = extractRefundReference(movement.description);
      if (ref) unresolvedRefs.add(ref);
    }
  }

  const refs = Array.from(unresolvedRefs);
  if (refs.length > 0) {
    const [admissions, pathologyTests] = await Promise.all([
      prisma.admission.findMany({
        where: { admissionNumber: { in: refs } },
        select: {
          admissionNumber: true,
          department: { select: { id: true, name: true } },
          patient: {
            select: { id: true, fullName: true, phoneNumber: true },
          },
        },
      }),
      prisma.pathologyTest.findMany({
        where: { testNumber: { in: refs }, migratedToInfertility: false },
        select: {
          testNumber: true,
          testCategory: true,
          department: { select: { id: true, name: true } },
          patient: {
            select: { id: true, fullName: true, phoneNumber: true },
          },
        },
      }),
    ]);

    const admissionMap = new Map(
      admissions.map((a) => [a.admissionNumber.toUpperCase(), a]),
    );
    const pathologyMap = new Map(
      pathologyTests.map((t) => [t.testNumber.toUpperCase(), t]),
    );

    for (const movement of filteredCashMovements) {
      if (movement.movementType !== "REFUND" || movement.payment) continue;
      const ref = extractRefundReference(movement.description);
      if (!ref) continue;

      const admission = admissionMap.get(ref);
      if (admission) {
        (movement as any)._refundSource = {
          patient: admission.patient,
          department: admission.department,
          serviceName: "Admission",
          serviceType: "ADMISSION",
          registrationId: admission.admissionNumber,
        };
        continue;
      }

      const pathology = pathologyMap.get(ref);
      if (pathology) {
        (movement as any)._refundSource = {
          patient: pathology.patient,
          department: pathology.department,
          serviceName: pathology.testCategory || "Pathology Test",
          serviceType: "PATHOLOGY_TEST",
          registrationId: pathology.testNumber,
        };
      }
    }
  }

  return {
    ...shift,
    ...shiftAmounts(shift),
    cashMovements: filteredCashMovements,
  };
}

async function summarizeShifts(db: CashReadClient, where: Prisma.ShiftWhereInput) {
  const groups = await db.shift.groupBy({
    where,
    by: ["isActive"],
    _count: { _all: true },
    _sum: { totalCollected: true, totalRefunded: true, variance: true },
  });
  const total = (field: "totalCollected" | "totalRefunded" | "variance") =>
    groups.reduce((sum, group) => sum.plus(group._sum[field] ?? 0), new Prisma.Decimal(0));
  const collected = total("totalCollected");
  const refunded = total("totalRefunded");
  const activeShiftsCount = groups.find(group => group.isActive)?._count._all ?? 0;
  const closedShiftsCount = groups.find(group => !group.isActive)?._count._all ?? 0;
  return {
    totalCollected: collected.toNumber(),
    totalRefunded: refunded.toNumber(),
    netCash: collected.minus(refunded).toNumber(),
    totalVariance: total("variance").toNumber(),
    activeShiftsCount,
    closedShiftsCount,
    totalShifts: activeShiftsCount + closedShiftsCount,
  };
}

export function getCashTrackingSummary(filters: ShiftFilters = {}) {
  return summarizeShifts(prisma, buildShiftWhere(filters));
}

export async function getCashTrackingPage(filters: ShiftFilters, requestedPage: number, pageSize: number) {
  const where = buildShiftWhere(filters);
  const [ledger, staff] = await Promise.all([
    // Rows and totals reflect the same snapshot, even if a shift is closed mid-request.
    prisma.$transaction(async tx => {
      const summary = await summarizeShifts(tx, where);
      const totalPages = Math.max(1, Math.ceil(summary.totalShifts / pageSize));
      const page = Math.min(requestedPage, totalPages);
      const [shifts, payments, cashMovements] = await Promise.all([
        readShiftRows(tx, where, { skip: (page - 1) * pageSize, take: pageSize }),
        tx.payment.count({ where: { ...paymentInLedger, shift: { is: where } } }),
        tx.cashMovement.count({ where: { ...movementInLedger, shift: { is: where } } }),
      ]);
      return {
        shifts,
        summary: { ...summary, payments, cashMovements },
        pagination: { page, pageSize, totalPages, total: summary.totalShifts },
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead }),
    getCashTrackingStaff(filters.excludeSystemAdmin),
  ]);
  return { ...ledger, filterOptions: { staff } };
}
