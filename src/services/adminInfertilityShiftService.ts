import { prisma } from "@/lib/prisma";
import { Prisma, type InfertilityShift } from "@prisma/client";
import type { CashTrackingStaffOption } from "./adminShiftService";

export interface InfertilityShiftFilters {
  staffId?: number;
  startDate?: string;
  endDate?: string;
  status?: "Active" | "Closed";
  search?: string;
  excludeSystemAdmin?: boolean;
}

type InfertilityCashReadClient = Pick<
  Prisma.TransactionClient,
  "infertilityShift" | "infertilityPayment" | "infertilityCashMovement"
>;

function buildInfertilityShiftWhere(
  filters: InfertilityShiftFilters,
): Prisma.InfertilityShiftWhereInput {
  const { staffId, startDate, endDate, status, search, excludeSystemAdmin } =
    filters;
  const midnight = (date: string) => new Date(`${date}T00:00:00+06:00`);
  return {
    staffId,
    startTime:
      startDate || endDate
        ? {
            gte: startDate ? midnight(startDate) : undefined,
            lt: endDate
              ? new Date(midnight(endDate).getTime() + 86_400_000)
              : undefined,
          }
        : undefined,
    isActive: status ? status === "Active" : undefined,
    staff:
      search || excludeSystemAdmin
        ? {
            fullName: search
              ? { contains: search, mode: "insensitive" }
              : undefined,
            user: excludeSystemAdmin
              ? { role: { not: "system-admin" } }
              : undefined,
          }
        : undefined,
  };
}

function shiftAmounts(shift: Pick<
  InfertilityShift,
  | "openingCash"
  | "closingCash"
  | "systemCash"
  | "variance"
  | "totalCollected"
  | "totalRefunded"
>) {
  return {
    openingCash: shift.openingCash.toNumber(),
    closingCash: shift.closingCash.toNumber(),
    systemCash: shift.systemCash.toNumber(),
    variance: shift.variance.toNumber(),
    totalCollected: shift.totalCollected.toNumber(),
    totalRefunded: shift.totalRefunded.toNumber(),
  };
}

async function readInfertilityShiftRows(
  db: InfertilityCashReadClient,
  where: Prisma.InfertilityShiftWhereInput,
  slice?: { skip: number; take: number },
) {
  const shifts = await db.infertilityShift.findMany({
    ...slice,
    where,
    select: {
      id: true,
      staffId: true,
      startTime: true,
      endTime: true,
      isActive: true,
      openingCash: true,
      closingCash: true,
      systemCash: true,
      variance: true,
      totalCollected: true,
      totalRefunded: true,
      notes: true,
      staff: {
        select: {
          id: true,
          fullName: true,
          role: true,
        },
      },
      _count: {
        select: {
          payments: true,
          cashMovements: true,
        },
      },
    },
    orderBy: [{ startTime: "desc" }, { id: "desc" }],
  });

  return shifts.map((shift) => ({
    ...shift,
    ...shiftAmounts(shift),
    paymentsCount: shift._count.payments,
    cashMovementsCount: shift._count.cashMovements,
  }));
}

async function summarizeInfertilityShifts(
  db: InfertilityCashReadClient,
  where: Prisma.InfertilityShiftWhereInput,
) {
  const groups = await db.infertilityShift.groupBy({
    where,
    by: ["isActive"],
    _count: { _all: true },
    _sum: { totalCollected: true, totalRefunded: true, variance: true },
  });

  const total = (field: "totalCollected" | "totalRefunded" | "variance") =>
    groups.reduce(
      (sum, group) => sum.plus(group._sum[field] ?? 0),
      new Prisma.Decimal(0),
    );
  const collected = total("totalCollected");
  const refunded = total("totalRefunded");
  const activeShiftsCount =
    groups.find((group) => group.isActive)?._count._all ?? 0;
  const closedShiftsCount =
    groups.find((group) => !group.isActive)?._count._all ?? 0;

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

export async function getInfertilityCashTrackingStaff(
  excludeSystemAdmin = true,
): Promise<CashTrackingStaffOption[]> {
  return prisma.staff.findMany({
    where: {
      infertilityShifts: { some: {} },
      user: excludeSystemAdmin ? { role: { not: "system-admin" } } : undefined,
    },
    select: { id: true, fullName: true, role: true },
    orderBy: [{ fullName: "asc" }, { id: "asc" }],
  });
}

/**
 * Get shifts from the dedicated InfertilityShift table
 * (includes both live portal data and migrated historical data)
 */
export async function getAdminInfertilityShifts(
  filters: InfertilityShiftFilters,
) {
  return readInfertilityShiftRows(prisma, buildInfertilityShiftWhere(filters));
}

/**
 * Get detailed infertility-specific movements for a shift
 */
export async function getInfertilityShiftDetails(id: number) {
  const shift = await prisma.infertilityShift.findUnique({
    where: { id },
    select: {
      id: true,
      staffId: true,
      startTime: true,
      endTime: true,
      isActive: true,
      openingCash: true,
      closingCash: true,
      systemCash: true,
      variance: true,
      totalCollected: true,
      totalRefunded: true,
      notes: true,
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
        select: {
          id: true,
          amount: true,
          movementType: true,
          description: true,
          timestamp: true,
          payment: {
            select: {
              id: true,
              amount: true,
              receiptNumber: true,
              patientAccount: {
                select: {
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
                select: {
                  allocatedAmount: true,
                  serviceCharge: {
                    select: {
                      serviceName: true,
                      serviceType: true,
                      infertilityTest: {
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
      payments: {
        select: {
          id: true,
          amount: true,
          receiptNumber: true,
          paymentDate: true,
          patientAccount: {
            select: {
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
            select: {
              allocatedAmount: true,
              serviceCharge: {
                select: {
                  serviceName: true,
                  serviceType: true,
                },
              },
            },
          },
        },
        orderBy: {
          paymentDate: "desc",
        },
      },
    },
  });

  if (!shift) return null;

  return {
    ...shift,
    ...shiftAmounts(shift),
  };
}

/**
 * Summary stats for HSI Center cash tracking dashboard
 */
export async function getInfertilityCashTrackingSummary(
  filters: InfertilityShiftFilters = {},
) {
  return summarizeInfertilityShifts(
    prisma,
    buildInfertilityShiftWhere(filters),
  );
}

/**
 * Paginated, snapshot-consistent HSI Center cash tracking ledger
 */
export async function getInfertilityCashTrackingPage(
  filters: InfertilityShiftFilters,
  requestedPage: number,
  pageSize: number,
) {
  const where = buildInfertilityShiftWhere(filters);
  const [ledger, staff] = await Promise.all([
    prisma.$transaction(
      async (tx) => {
        const summary = await summarizeInfertilityShifts(tx, where);
        const totalPages = Math.max(
          1,
          Math.ceil(summary.totalShifts / pageSize),
        );
        const page = Math.min(requestedPage, totalPages);
        const [shifts, payments, cashMovements] = await Promise.all([
          readInfertilityShiftRows(tx, where, {
            skip: (page - 1) * pageSize,
            take: pageSize,
          }),
          tx.infertilityPayment.count({ where: { shift: { is: where } } }),
          tx.infertilityCashMovement.count({ where: { shift: { is: where } } }),
        ]);
        return {
          shifts,
          summary: { ...summary, payments, cashMovements },
          pagination: { page, pageSize, totalPages, total: summary.totalShifts },
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    ),
    getInfertilityCashTrackingStaff(filters.excludeSystemAdmin),
  ]);

  return { ...ledger, filterOptions: { staff } };
}
