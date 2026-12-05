import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatBDT } from "@/lib/timezone";
import { GENERAL_TO_INFERTILITY_TRANSFER_MARKER } from "@/lib/infertilityTransfer";
import { summarizeReceptionistCash, type SessionCashStaffContext } from "@/services/sessionCashAccessService";
import type { PaymentDetail, RefundDetail, ShiftDetailedSummary } from "@/app/(authenticated)/dashboard/components/SessionCashTracker/types";

const label = "HSI Center";
const collectionTypes = ["COLLECTION", "PAYMENT_RECEIVED"];
const paymentSelect = {
  id: true, amount: true, notes: true, paymentDate: true, paymentMethod: true,
  patientAccount: { select: { patient: { select: { id: true, fullName: true, phoneNumber: true } } } },
  paymentAllocations: {
    where: { isMigrationSuperseded: false, serviceCharge: { isMigrationSuperseded: false } },
    select: { serviceCharge: { select: { serviceName: true, serviceType: true, infertilityTest: { select: { testNumber: true } } } } },
  },
} satisfies Prisma.InfertilityPaymentSelect;
type Payment = Prisma.InfertilityPaymentGetPayload<{ select: typeof paymentSelect }>;
const total = (values: Array<Prisma.Decimal | number>) => values.reduce<Prisma.Decimal>((sum, value) => sum.add(value), new Prisma.Decimal(0));
const transferred = (notes: string | null) => notes?.includes(GENERAL_TO_INFERTILITY_TRANSFER_MARKER) ?? false;

function paymentContext(payment: Payment | null) {
  const patient = payment?.patientAccount.patient;
  const charges = payment?.paymentAllocations.map(row => row.serviceCharge) ?? [];
  const refs = [...new Set(charges.map(charge => charge.infertilityTest?.testNumber).filter(Boolean))];
  return {
    registrationId: refs.length ? refs.join(", ") : "—",
    patientId: patient?.id,
    patientName: patient?.fullName ?? "Unlinked entry",
    patientPhone: patient?.phoneNumber ?? undefined,
    serviceName: charges.length === 1 ? charges[0].serviceName : "HSI Center services",
    serviceType: charges.length === 1 ? charges[0].serviceType : "INFERTILITY_TEST",
    departmentName: label,
  };
}

/** Keep one date/shift calculation for the HSI card and both print reports. */
export async function getDashboardHsiCash(
  staff: SessionCashStaffContext,
  { startDate, endDate, periodLabel }: { startDate: Date; endDate: Date; periodLabel: string },
  detailed: boolean,
) {
  const range = { gte: startDate, lt: endDate };
  const paymentWhere = { isMigrationSuperseded: false, paymentDate: range };
  const movementWhere: Prisma.InfertilityCashMovementWhereInput = {
    isMigrationSuperseded: false,
    timestamp: range,
    OR: [
      { paymentId: null, movementType: { in: [...collectionTypes, "REFUND"] } },
      { movementType: "REFUND", payment: { isMigrationSuperseded: false } },
    ],
  };
  const shifts = await prisma.infertilityShift.findMany({
    where: {
      staffId: { in: staff.staffIds },
      OR: [{ startTime: range }, { isActive: true }, { payments: { some: paymentWhere } }, { cashMovements: { some: movementWhere } }],
    },
    orderBy: [{ isActive: "desc" }, { startTime: "desc" }, { id: "desc" }],
    select: {
      id: true, isActive: true, startTime: true, endTime: true,
      staffId: true, staff: { select: { fullName: true } },
      payments: { where: paymentWhere, select: paymentSelect, orderBy: [{ paymentDate: "asc" }, { id: "asc" }] },
      cashMovements: {
        where: movementWhere,
        select: { id: true, amount: true, movementType: true, description: true, timestamp: true, payment: { select: paymentSelect } },
        orderBy: [{ timestamp: "asc" }, { id: "asc" }],
      },
    },
  });

  const patients = new Set<number>();
  let transferNet = new Prisma.Decimal(0);
  const lines: (ShiftDetailedSummary & { staffId: number })[] = shifts.map(shift => {
    const legacyCollections = shift.cashMovements.filter(movement => collectionTypes.includes(movement.movementType));
    const refundRows = shift.cashMovements.filter(movement => movement.movementType === "REFUND");
    const collected = total([...shift.payments.map(payment => payment.amount), ...legacyCollections.map(movement => movement.amount)]).toNumber();
    const refunded = total(refundRows.map(movement => movement.amount.abs())).toNumber();
    const count = shift.payments.length + legacyCollections.length;
    for (const payment of shift.payments) {
      patients.add(payment.patientAccount.patient.id);
      if (transferred(payment.notes)) transferNet = transferNet.add(payment.amount);
    }
    for (const refund of refundRows) {
      const id = refund.payment?.patientAccount.patient.id;
      if (id) patients.add(id);
      if (transferred(refund.payment?.notes ?? refund.description)) transferNet = transferNet.sub(refund.amount.abs());
    }
    const payments: PaymentDetail[] = detailed ? [
      ...shift.payments.map(payment => ({
        ...paymentContext(payment), patientId: payment.patientAccount.patient.id,
        paymentId: payment.id, paymentDate: payment.paymentDate.toISOString(), amount: payment.amount.toNumber(), paymentMethod: payment.paymentMethod,
      })),
      ...legacyCollections.map(movement => ({
        ...paymentContext(null), patientId: 0, paymentId: -movement.id, paymentDate: movement.timestamp.toISOString(),
        amount: movement.amount.toNumber(), paymentMethod: "Cash", serviceName: "Legacy unlinked collection",
      })),
    ].sort((a, b) => a.paymentDate.localeCompare(b.paymentDate)) : [];
    const refunds: RefundDetail[] = detailed ? refundRows.map(movement => ({
      ...paymentContext(movement.payment), paymentId: movement.payment?.id,
      refundDate: movement.timestamp.toISOString(), amount: movement.amount.abs().toNumber(),
    })) : [];
    return {
      shiftId: shift.id, startTime: shift.startTime.toISOString(), endTime: shift.endTime?.toISOString(),
      staffId: shift.staffId, staffName: staff.selectedStaffId === null ? shift.staff.fullName : undefined,
      shiftDate: formatBDT(shift.startTime, "MMM dd, yyyy"), isActive: shift.isActive,
      totalCollected: collected, totalRefunded: refunded, transactionCount: count,
      departmentBreakdown: count ? [{ departmentId: 0, departmentName: label, totalCollected: collected, transactionCount: count }] : [],
      payments, refunds,
    };
  });
  const totalCollected = total(lines.map(line => line.totalCollected));
  const totalRefunded = total(lines.map(line => line.totalRefunded));
  const transactionCount = lines.reduce((sum, line) => sum + line.transactionCount, 0);
  // General and HSI shifts open as a pair. In the team report, list only
  // shifts with HSI cash activity, while still showing actual open status in the roster.
  const activityLines = lines.filter(line => line.transactionCount > 0 || line.totalRefunded !== 0);
  const reportLines = staff.selectedStaffId === null ? activityLines : lines;
  return {
    totalCollected: totalCollected.toNumber(), totalRefunded: totalRefunded.toNumber(), netCash: totalCollected.sub(totalRefunded).toNumber(),
    transactionCount, admittedPatientCount: 0, transactedPatientCount: patients.size, transferNet: transferNet.toNumber(),
    departmentBreakdown: transactionCount ? [{ departmentId: 0, departmentName: label, totalCollected: totalCollected.toNumber(), transactionCount }] : [],
    shifts: detailed ? reportLines : reportLines.map(({ payments: _payments, refunds: _refunds, ...line }) => line),
    shiftsCount: reportLines.length, staffName: staff.selectedStaffName, selectedStaffId: staff.selectedStaffId,
    canSelectStaff: staff.canSelectStaff, staffOptions: staff.staffOptions, departments: [],
    receptionistBreakdown: summarizeReceptionistCash(
      staff,
      activityLines,
      new Set(shifts.filter(shift => shift.isActive).map(shift => shift.staffId)),
    ),
    periodLabel, startDate: startDate.toISOString(), endDate: endDate.toISOString(),
  };
}
