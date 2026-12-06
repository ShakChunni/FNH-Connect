import { authorizeAPIRequest } from "@/lib/apiAuthorization";
import { canAccessPortal } from "@/lib/roles";
import { operationalError } from "@/lib/operationalError";
import { getDashboardHsiCash } from "@/services/dashboardHsiCash";
/**
 * Session Cash API Route
 * GET /api/dashboard/session-cash
 *
 * Fetches cash collection data filtered by:
 * - Date range (today, yesterday, lastWeek, thisMonth, lastMonth, custom)
 * - Department (all or specific departmentId)
 * - Returns shift-level breakdown when multiple shifts exist
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUserForAPI } from "@/lib/auth-validation";
import { getSessionCashUTCDateRange } from "@/lib/timezone";
import { GENERAL_TO_INFERTILITY_TRANSFER_MARKER } from "@/lib/infertilityTransfer";
import { isGeneralAdmissionDepartment, isGeneralCashDepartment } from "@/lib/dashboardCashDepartments";
import {
  parseSessionCashStaffId,
  resolveSessionCashStaffContext,
  summarizeReceptionistCash,
} from "@/services/sessionCashAccessService";

interface DepartmentBreakdown {
  departmentId: number;
  departmentName: string;
  totalCollected: number;
  transactionCount: number;
}

interface ShiftSummary {
  shiftId: number;
  staffId: number;
  staffName?: string;
  startTime: string;
  endTime?: string;
  isActive: boolean;
  totalCollected: number;
  totalRefunded: number;
  transactionCount: number;
  departmentBreakdown: DepartmentBreakdown[];
}

function extractRefundReference(description?: string | null): string | null {
  if (!description) {
    return null;
  }

  const match = description.match(/for\s+([A-Z]+-\d{2}-\d{5})/i);
  if (!match) {
    return null;
  }

  return match[1].toUpperCase();
}

export async function GET(request: NextRequest) {
  try {
    // 1. Authenticate
    const user = await getAuthenticatedUserForAPI();
    const authorizationError = await authorizeAPIRequest(user, "/api/dashboard/session-cash", "GET");
    if (authorizationError) return authorizationError;
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    // 2. Parse query params
    const { searchParams } = new URL(request.url);
    const ledger = searchParams.get("ledger") ?? "general";
    if (ledger !== "general" && ledger !== "hsi") return NextResponse.json({ success: false, error: "Choose a cash ledger." }, { status: 400 });
    if (ledger === "hsi" && !canAccessPortal(user.role, "infertility")) return operationalError("role_required", "/api/dashboard/session-cash");
    const datePreset = searchParams.get("datePreset") || "today";
    const departmentId = searchParams.get("departmentId") || "all";
    const customStartDate = searchParams.get("startDate") || undefined;
    const customEndDate = searchParams.get("endDate") || undefined;
    const requestedStaffId = parseSessionCashStaffId(searchParams.get("staffId"));
    if (requestedStaffId === undefined) {
      return NextResponse.json({ success: false, error: "Choose a valid staff member." }, { status: 400 });
    }
    const isAllDepartmentFilter = departmentId === "all";
    const isAdmissionDepartmentFilter = departmentId === "admission";
    const selectedDepartmentId =
      !isAllDepartmentFilter && !isAdmissionDepartmentFilter
        ? parseInt(departmentId, 10)
        : null;

    const staffContext = await resolveSessionCashStaffContext(
      user,
      requestedStaffId,
    );

    if (!staffContext) {
      return NextResponse.json(
        { success: false, error: "Staff member not found" },
        { status: 404 },
      );
    }

    // 3. Calculate date range based on preset (in Bangladesh Time / UTC+6)
    const { startDate, endDate, periodLabel } = getSessionCashUTCDateRange(
      datePreset,
      customStartDate,
      customEndDate,
    );
    if (ledger === "hsi") {
      return NextResponse.json({ success: true, data: await getDashboardHsiCash(staffContext, { startDate, endDate, periodLabel }, false) });
    }

    // HSI has its own ledger. Filtering choices do not change existing
    // General ledger totals when "All General Departments" is selected.
    const departments = (await prisma.department.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    })).filter(department => isGeneralCashDepartment(department.name));
    const allowedDepartmentIds = new Set(
      departments.map((department) => department.id),
    );
    const admissionDepartmentIds = new Set(
      departments
        .filter((department) => isGeneralAdmissionDepartment(department.name))
        .map((department) => department.id),
    );

    if (
      !isAllDepartmentFilter &&
      !isAdmissionDepartmentFilter &&
      (selectedDepartmentId === null ||
        Number.isNaN(selectedDepartmentId) ||
        !allowedDepartmentIds.has(selectedDepartmentId))
    ) {
      return NextResponse.json(
        { success: false, error: "That department is not available in cash tracking" },
        { status: 400 },
      );
    }

    const matchesDepartmentFilter = (departmentId: number) =>
      isAllDepartmentFilter
        ? true
        : isAdmissionDepartmentFilter
          ? admissionDepartmentIds.has(departmentId)
          : departmentId === selectedDepartmentId;

    // Count unique admissions across the selected staff scope.
    // It is intentionally separate from payment interactions: a different
    // staff member may record the admission and this staff member may later
    // collect a payment against it.
    const admissionDepartmentWhere = isAllDepartmentFilter
      ? {}
      : isAdmissionDepartmentFilter
        ? { departmentId: { in: Array.from(admissionDepartmentIds) } }
        : { departmentId: selectedDepartmentId! };
    const admittedPatients = await prisma.admission.findMany({
      where: {
        createdBy: { in: staffContext.staffIds },
        dateAdmitted: { gte: startDate, lt: endDate },
        ...admissionDepartmentWhere,
      },
      select: { patientId: true },
      distinct: ["patientId"],
    });

    // 4. Get relevant shifts for the selected staff:
    //    - Shifts that started during the date range
    //    - OR active shifts (regardless of when they started)
    //    - OR shifts that have payments made during the date range
    //    - OR shifts that have refunds made during the date range
    const shifts = await prisma.shift.findMany({
      where: {
        staffId: { in: staffContext.staffIds },
        OR: [
          // Shifts that started during the date range
          {
            startTime: {
              gte: startDate,
              lt: endDate,
            },
          },
          // Active shifts (regardless of when they started)
          {
            isActive: true,
          },
          // Shifts that have payments made during the date range
          {
            payments: {
              some: {
                paymentDate: {
                  gte: startDate,
                  lt: endDate,
                },
              },
            },
          },
          // Shifts that have refunds made during the date range
          {
            cashMovements: {
              some: {
                movementType: "REFUND",
                timestamp: {
                  gte: startDate,
                  lt: endDate,
                },
              },
            },
          },
        ],
      },
      include: {
        staff: { select: { fullName: true } },
        payments: {
          // Filter payments to only those within the date range
          where: {
            AND: [
              {
                paymentDate: {
                  gte: startDate,
                  lt: endDate,
                },
              },
              {
                OR: [
                  { notes: null },
                  {
                    notes: {
                      not: {
                        contains: GENERAL_TO_INFERTILITY_TRANSFER_MARKER,
                      },
                    },
                  },
                ],
              },
            ],
          },
          include: {
            patientAccount: { select: { patientId: true } },
            paymentAllocations: {
              include: {
                serviceCharge: {
                  include: {
                    department: {
                      select: { id: true, name: true },
                    },
                  },
                },
              },
            },
          },
        },
        // Also fetch cash movements (date-filtered) to accurately calculate refunds
        cashMovements: {
          where: {
            AND: [
              {
                timestamp: {
                  gte: startDate,
                  lt: endDate,
                },
              },
              {
                movementType: "REFUND",
              },
              {
                OR: [
                  { description: null },
                  {
                    description: {
                      not: {
                        contains: GENERAL_TO_INFERTILITY_TRANSFER_MARKER,
                      },
                    },
                  },
                ],
              },
            ],
          },
          select: {
            amount: true,
            movementType: true,
            description: true,
            payment: {
              select: {
                paymentAllocations: {
                  include: {
                    serviceCharge: {
                      include: {
                        department: { select: { id: true, name: true } },
                        admission: { select: { admissionNumber: true } },
                        pathologyTest: { select: { testNumber: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { startTime: "desc" },
    });

    const unresolvedRefundReferences = new Set<string>();
    for (const shift of shifts) {
      for (const movement of shift.cashMovements) {
        if (movement.payment) {
          continue;
        }

        const reference = extractRefundReference(movement.description);
        if (reference) {
          unresolvedRefundReferences.add(reference);
        }
      }
    }

    const unresolvedReferences = Array.from(unresolvedRefundReferences);
    const [admissionsByNumber, pathologyTestsByNumber] = await Promise.all([
      unresolvedReferences.length > 0
        ? prisma.admission.findMany({
            where: { admissionNumber: { in: unresolvedReferences } },
            select: {
              admissionNumber: true,
              department: { select: { id: true } },
            },
          })
        : Promise.resolve([]),
      unresolvedReferences.length > 0
        ? prisma.pathologyTest.findMany({
            where: { testNumber: { in: unresolvedReferences }, migratedToInfertility: false },
            select: {
              testNumber: true,
              department: { select: { id: true } },
            },
          })
        : Promise.resolve([]),
    ]);

    const admissionByNumber = new Map(
      admissionsByNumber.map((admission) => [
        admission.admissionNumber.toUpperCase(),
        admission.department.id,
      ]),
    );
    const pathologyByNumber = new Map(
      pathologyTestsByNumber.map((test) => [
        test.testNumber.toUpperCase(),
        test.department.id,
      ]),
    );

    // 5. Process each shift individually
    const shiftSummaries: ShiftSummary[] = [];
    let overallTotalCollected = 0;
    let overallTotalRefunded = 0;
    let overallTransactionCount = 0;
    const transactedPatientIds = new Set<number>();
    const overallDepartmentMap = new Map<
      number,
      { name: string; collected: number; count: number }
    >();

    for (const shift of shifts) {
      let shiftCollected = 0;
      let shiftTransactionCount = 0;
      const shiftDepartmentMap = new Map<
        number,
        { name: string; collected: number; count: number }
      >();

      for (const payment of shift.payments) {
        const paymentAmount = payment.amount.toNumber();

        // If no allocations, add as general
        if (payment.paymentAllocations.length === 0) {
          if (!isAllDepartmentFilter) {
            continue;
          }
          shiftCollected += paymentAmount;
          shiftTransactionCount += 1;
          transactedPatientIds.add(payment.patientAccount.patientId);
          continue;
        }

        // Process each allocation
        for (const allocation of payment.paymentAllocations) {
          const deptId = allocation.serviceCharge.department.id;
          const deptName = allocation.serviceCharge.department.name;
          const allocatedAmount = allocation.allocatedAmount.toNumber();

          if (!matchesDepartmentFilter(deptId)) {
            continue;
          }

          shiftCollected += allocatedAmount;
          shiftTransactionCount += 1;
          transactedPatientIds.add(payment.patientAccount.patientId);

          // Update shift department map
          const existing = shiftDepartmentMap.get(deptId);
          if (existing) {
            existing.collected += allocatedAmount;
            existing.count += 1;
          } else {
            shiftDepartmentMap.set(deptId, {
              name: deptName,
              collected: allocatedAmount,
              count: 1,
            });
          }

          // Update overall department map
          const overallExisting = overallDepartmentMap.get(deptId);
          if (overallExisting) {
            overallExisting.collected += allocatedAmount;
            overallExisting.count += 1;
          } else {
            overallDepartmentMap.set(deptId, {
              name: deptName,
              collected: allocatedAmount,
              count: 1,
            });
          }
        }
      }

      // Calculate refunds from date-filtered cash movements.
      // Include only refunds linked to an allowed department. Unallocated
      // refunds remain visible when viewing all departments.
      let shiftRefunded = 0;
      for (const refundMovement of shift.cashMovements) {
        const refundAmount = refundMovement.amount.toNumber();

        let refundDepartmentId: number | undefined;
        const firstAllocation =
          refundMovement.payment?.paymentAllocations?.[0]?.serviceCharge;

        if (firstAllocation) {
          refundDepartmentId = firstAllocation.department.id;
        } else {
          const reference = extractRefundReference(refundMovement.description);
          if (reference) {
            refundDepartmentId =
              pathologyByNumber.get(reference) ?? admissionByNumber.get(reference);
          }
        }

        if (
          (refundDepartmentId === undefined && isAllDepartmentFilter) ||
          (refundDepartmentId !== undefined &&
            matchesDepartmentFilter(refundDepartmentId))
        ) {
          shiftRefunded += refundAmount;
        }
      }

      // Build shift department breakdown
      const shiftDepartmentBreakdown: DepartmentBreakdown[] = [];
      for (const [deptId, data] of shiftDepartmentMap) {
        shiftDepartmentBreakdown.push({
          departmentId: deptId,
          departmentName: data.name,
          totalCollected: data.collected,
          transactionCount: data.count,
        });
      }
      shiftDepartmentBreakdown.sort(
        (a, b) => b.totalCollected - a.totalCollected,
      );

      // Include refund-only shifts so cancellation/refund activity is not hidden.
      if (shiftTransactionCount === 0 && shiftRefunded === 0) {
        continue;
      }

      shiftSummaries.push({
        shiftId: shift.id,
        staffId: shift.staffId,
        staffName: staffContext.selectedStaffId === null ? shift.staff.fullName : undefined,
        startTime: shift.startTime.toISOString(),
        endTime: shift.endTime?.toISOString(),
        isActive: shift.isActive,
        totalCollected: shiftCollected,
        totalRefunded: shiftRefunded,
        transactionCount: shiftTransactionCount,
        departmentBreakdown: shiftDepartmentBreakdown,
      });

      overallTotalCollected += shiftCollected;
      overallTotalRefunded += shiftRefunded;
      overallTransactionCount += shiftTransactionCount;
    }

    // 6. Build overall department breakdown
    const departmentBreakdown: DepartmentBreakdown[] = [];
    for (const [deptId, data] of overallDepartmentMap) {
      departmentBreakdown.push({
        departmentId: deptId,
        departmentName: data.name,
        totalCollected: data.collected,
        transactionCount: data.count,
      });
    }
    departmentBreakdown.sort((a, b) => b.totalCollected - a.totalCollected);

    // 7. Return response
    return NextResponse.json({
      success: true,
      data: {
        totalCollected: overallTotalCollected,
        totalRefunded: overallTotalRefunded,
        netCash: overallTotalCollected - overallTotalRefunded,
        transactionCount: overallTransactionCount,
        admittedPatientCount: admittedPatients.length,
        transactedPatientCount: transactedPatientIds.size,
        departmentBreakdown,
        shifts: shiftSummaries,
        staffName: staffContext.selectedStaffName,
        periodLabel,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        shiftsCount: shiftSummaries.length,
        departments,
        staffOptions: staffContext.staffOptions,
        receptionistBreakdown: summarizeReceptionistCash(
          staffContext,
          shiftSummaries,
          new Set(shifts.filter(shift => shift.isActive).map(shift => shift.staffId)),
        ),
        selectedStaffId: staffContext.selectedStaffId,
        canSelectStaff: staffContext.canSelectStaff,
      },
    });
  } catch (error) {
    console.error("[Session Cash API] Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch session cash data" },
      { status: 500 },
    );
  }
}
