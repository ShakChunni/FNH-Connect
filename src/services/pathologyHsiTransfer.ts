import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { GENERAL_TO_INFERTILITY_TRANSFER_MARKER, hasTransferredToInfertilityMarker } from "@/lib/infertilityTransfer";
import { isAdminRole } from "@/lib/roles";
import { createHash } from "node:crypto";
import { PublicError } from "@/lib/publicError";
import { getNextInfertilityCaseNumber, getNextInfertilityTestNumber } from "@/services/infertilityService";
import { lockRegistrationSeries } from "@/services/registrationNumberLock";
import { reconcileGeneralShiftLedger, reconcileInfertilityShiftLedger } from "@/services/shiftLedgerService";
import { formatBDT } from "@/lib/timezone";

export class PathologyTransferReviewRequired extends PublicError {}
function requireReview(condition: unknown, message: string): asserts condition {
  if (!condition) throw new PathologyTransferReviewRequired(message);
}
const sum = (values: Prisma.Decimal[]) => values.reduce((total, value) => total.add(value), new Prisma.Decimal(0));
const append = (text: string | null, marker: string) => text ? `${text}\n${marker}` : marker;
const closeEnough = (left: number, right: number) => Math.abs(left - right) < 0.005;
const testNames = (value: unknown) => {
  const names = (value as { tests?: unknown } | null)?.tests;
  return Array.isArray(names) ? names.filter((test): test is string => typeof test === "string" && !!test.trim()) : [];
};

export async function reviewOrTransferPathology(sourceId: number, actorId: number, approval?: { revision: string; confirmClosedShifts: boolean }) {
  const apply = !!approval;
  return prisma.$transaction(async (tx) => {
    if (apply) {
      await tx.$executeRaw`SET LOCAL lock_timeout = '4s'`;
      await lockRegistrationSeries(tx, "PATH");
      await lockRegistrationSeries(tx, "INFT");
      await tx.$queryRaw`SELECT "id" FROM "PathologyTest" WHERE "id" = ${sourceId} FOR UPDATE`;
    } else {
      await tx.$executeRaw`SET TRANSACTION READ ONLY`;
    }
    const actor = await tx.user.findUnique({ where: { id: actorId }, select: { isActive: true, role: true, staff: { select: { isActive: true } } } });
    requireReview(actor?.isActive && actor.staff.isActive && isAdminRole(actor.role), "An active administrator is required.");
    const source = await tx.pathologyTest.findFirst({
      where: { id: sourceId },
      include: { patient: { select: { hospitalId: true, bloodGroup: true, fullName: true, phoneNumber: true } }, serviceCharges: { include: { paymentAllocations: true } } },
    });
    requireReview(source, "Pathology record not found.");
    const sourceNumber = source.testNumber;
    const prior = await tx.infertilityTest.findUnique({ where: { sourcePathologyTestId: source.id }, select: {
      id: true, testNumber: true, infertilityPatientId: true, isMigrationSuperseded: true,
      infertilityPatient: { select: { patientId: true, mergedIntoId: true, caseNumber: true } },
    } });
    if (source.migratedToInfertility && prior && !prior.isMigrationSuperseded && prior.infertilityPatient.patientId === source.patientId && !prior.infertilityPatient.mergedIntoId) {
      return { status: "already-transferred" as const, originalNumber: sourceNumber, hsiCase: prior.infertilityPatient.caseNumber, hsiInvestigation: prior.testNumber };
    }
    requireReview(!source.migratedToInfertility && !prior, "Inconsistent or superseded previous transfer; review manually.");
    requireReview(/^PATH-\d{2}-\d{5}$/.test(sourceNumber), "This legacy receipt needs individual review.");
    requireReview(!source.admissionId, "Source is linked to an admission; review the admission and billing before transferring.");
    const cases = await tx.infertilityPatient.findMany({
      where: { patientId: source.patientId }, select: { id: true, hospitalId: true, caseNumber: true, mergedIntoId: true },
    });
    const destinationHospitalId = source.patient.hospitalId;
    requireReview(destinationHospitalId, "The patient is missing a destination hospital.");
    const hospital = await tx.hospital.findUnique({ where: { id: destinationHospitalId }, select: { name: true } });
    requireReview(hospital, "Destination hospital not found.");
    let department = await tx.department.findUnique({ where: { name: "HSI Center" } });
    if (!department?.isActive) department = await tx.department.findUnique({ where: { name: "Gynecology" } });
    if (!department?.isActive) department = await tx.department.findUnique({ where: { name: "Infertility" } });
    requireReview(department?.isActive, "No active HSI billing department was found.");
    const departmentId = department.id;
    const currentCases = cases.filter(c => c.hospitalId === destinationHospitalId && c.mergedIntoId === null);
    requireReview(!cases.length || (cases.length === 1 && currentCases.length === 1), "Existing HSI case(s) require explicit review; do not guess a destination or duplicate the patient.");
    const existingCase = currentCases[0];
    if (!existingCase) {
      const identityChecks: Prisma.PatientWhereInput[] = [{ fullName: { equals: source.patient.fullName.trim(), mode: "insensitive" } }];
      const digits = source.patient.phoneNumber?.replace(/\D/g, "") ?? "";
      if (digits) {
        const mobile = digits.replace(/^(?:00)?880(?=1\d{9}$)/, "0");
        const international = /^01\d{9}$/.test(mobile) ? [`+880${mobile.slice(1)}`, `880${mobile.slice(1)}`, `00880${mobile.slice(1)}`] : [];
        identityChecks.push({ phoneNumber: { in: [source.patient.phoneNumber!.trim(), digits, mobile, ...international] } });
      }
      const possibleMatch = await tx.infertilityPatient.findFirst({
        where: { mergedIntoId: null, patientId: { not: source.patientId }, patient: { OR: identityChecks } }, select: { id: true },
      });
      requireReview(!possibleMatch, "A different patient row may already have an HSI case. Review identity before creating a duplicate.");
    }
    if (existingCase) {
      const sameDay = new Date(`${formatBDT(source.testDate, "yyyy-MM-dd")}T00:00:00+06:00`);
      const nextDay = new Date(+sameDay + 86_400_000);
      const possibleDuplicate = await tx.infertilityTest.findMany({
        where: { infertilityPatientId: existingCase.id, isMigrationSuperseded: false, testDate: { gte: sameDay, lt: nextDay } }, select: { testResults: true },
      });
      const sameTests = (value: unknown) => JSON.stringify(testNames(value).map(name => name.trim().toLowerCase()).sort());
      requireReview(!possibleDuplicate.some(test => sameTests(test.testResults) === sameTests(source.testResults)), "An HSI investigation for the same case, day, and tests already exists. Review it before moving charges.");
    }
    const charges = source.serviceCharges;
    requireReview(charges.length > 0 && sum(charges.map(c => c.finalAmount)).equals(source.grandTotal), "Pathology charges do not reconcile with the test.");
    const chargeIds = new Set(charges.map(c => c.id));
    const allocations = charges.flatMap(c => c.paymentAllocations);
    const payments = await tx.payment.findMany({
      where: { id: { in: [...new Set(allocations.map(a => a.paymentId))] } },
      include: { paymentAllocations: true, cashMovements: true },
    });
    const account = await tx.patientAccount.findUnique({ where: { patientId: source.patientId } });
    requireReview(account && charges.every(c => c.patientAccountId === account.id && !c.admissionId && !c.doctorChamberVisitId && !hasTransferredToInfertilityMarker(c.description)), "Source account or charge ownership is inconsistent.");
    requireReview(account.totalCharges.gte(source.grandTotal) && account.totalPaid.gte(source.paidAmount) && account.totalDue.gte(source.dueAmount), "Source account totals would become negative; reconcile it first.");
    const paymentsMentioningReceipt = await tx.payment.findMany({ where: { patientAccountId: account.id, notes: { contains: sourceNumber } }, select: { id: true } });
    requireReview(paymentsMentioningReceipt.every(p => payments.some(linked => linked.id === p.id)), "A source payment is mentioned but not allocated to this test; review it manually.");
    const orphanMovements = await tx.cashMovement.count({ where: { paymentId: null, description: { contains: sourceNumber } } });
    requireReview(orphanMovements === 0, "Unlinked cash movements mention this receipt; review them manually.");
    const movements = payments.flatMap(p => p.cashMovements);
    const isCollection = (movement: { movementType: string }) => ["COLLECTION", "PAYMENT_RECEIVED"].includes(movement.movementType);
    for (const payment of payments) {
      requireReview(payment.patientAccountId === account.id && payment.amount.gt(0) && !hasTransferredToInfertilityMarker(payment.notes) && payment.paymentAllocations.every(a => chargeIds.has(a.serviceChargeId) && a.allocatedAmount.gte(0)), "A payment is shared with another charge/account or already transferred; review it manually.");
      requireReview(sum(payment.paymentAllocations.map(a => a.allocatedAmount)).equals(payment.amount), "A payment contains an unapplied or mismatched amount.");
      requireReview(payment.cashMovements.every(m => !hasTransferredToInfertilityMarker(m.description) && m.amount.gte(0) && (isCollection(m) ? m.shiftId === payment.shiftId : m.movementType === "REFUND")), "A payment contains unsupported or inconsistent cash movements.");
      requireReview(sum(payment.cashMovements.filter(isCollection).map(m => m.amount)).equals(payment.amount), "A payment is missing its matching collection movement.");
    }
    const net = sum(payments.map(p => p.amount)).sub(sum(movements.filter(m => m.movementType === "REFUND").map(m => m.amount)));
    requireReview(net.equals(source.paidAmount), "Payments minus refunds do not match the source's paid amount.");
    const shiftIds = [...new Set([...payments.map(p => p.shiftId), ...movements.map(m => m.shiftId)])];
    const shifts = await tx.shift.findMany({ where: { id: { in: shiftIds } }, orderBy: { id: "asc" } });
    requireReview(shifts.length === shiftIds.length && payments.every(p => shifts.some(s => s.id === p.shiftId && s.staffId === p.collectedById)), "A collection shift or receptionist does not match the source ledger.");
    const linkedShifts = await tx.infertilityShift.findMany({ where: { sourceShiftId: { in: shiftIds } } });
    requireReview(linkedShifts.every(link => shifts.some(s => s.id === link.sourceShiftId && s.staffId === link.staffId && s.isActive === link.isActive)), "Existing linked shifts disagree; reconcile them first.");
    const unpairedStaff = shifts.filter(shift => shift.isActive && !linkedShifts.some(link => link.sourceShiftId === shift.id)).map(shift => shift.staffId);
    if (unpairedStaff.length) {
      const activeHsiShift = await tx.infertilityShift.findFirst({ where: { staffId: { in: unpairedStaff }, isActive: true }, select: { id: true } });
      requireReview(!activeHsiShift, "An active HSI shift does not match the source shift. Reconcile the pairing before transferring.");
    }
    const closedShifts = shifts.filter(s => !s.isActive).map(s => s.id);
    const cashByShift = shifts.map(shift => ({
      generalShiftId: shift.id,
      hsiShiftId: linkedShifts.find(s => s.sourceShiftId === shift.id)?.id ?? null,
      collection: sum(payments.filter(p => p.shiftId === shift.id).map(p => p.amount)).toString(),
      refund: sum(movements.filter(m => m.shiftId === shift.id && m.movementType === "REFUND").map(m => m.amount)).toString(),
    }));
    const revision = createHash("sha256").update(JSON.stringify({
      source: source.updatedAt, patient: source.patient, caseId: existingCase?.id, hospital: destinationHospitalId, departmentId,
      charges: charges.map(c => [c.id, c.updatedAt]).sort(), payments: payments.map(p => [p.id, p.updatedAt]).sort(),
      allocations: allocations.map(a => [a.id, a.allocatedAmount.toString()]).sort(),
      movements: movements.map(m => [m.id, m.shiftId, m.movementType, m.amount.toString()]).sort(),
      shifts: shifts.map(row => [row.id, row.isActive]), links: cashByShift,
    })).digest("hex");
    const plan = {
      originalNumber: sourceNumber, patientName: source.patient.fullName, hospitalName: hospital.name,
      existingCase: existingCase?.caseNumber ?? null,
      tests: testNames(source.testResults),
      paid: net.toString(), dues: source.dueAmount.toString(), cashByShift, closedShiftIds: closedShifts, revision,
    };
    requireReview(plan.tests.length > 0, "This receipt has no printable investigation list; review it manually.");
    requireReview(!approval || approval.revision === revision, "This receipt changed after preview. Open a new preview before confirming.");
    requireReview(!approval || !closedShifts.length || approval.confirmClosedShifts, "Confirm that you reviewed the affected closed shifts.");
    if (apply) for (const staffId of [...new Set(shifts.map(row => row.staffId))].sort((a, b) => a - b)) {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${staffId}::int)`;
    }
    for (const s of shifts) {
      const ledger = await reconcileGeneralShiftLedger(tx, s.id, s.openingCash);
      requireReview(closeEnough(Number(s.systemCash), ledger.systemCash) && closeEnough(Number(s.totalCollected), ledger.totalCollected) && closeEnough(Number(s.totalRefunded), ledger.totalRefunded), "A General shift already has out-of-balance cash totals; reconcile it separately first.");
    }
    for (const s of linkedShifts) {
      const ledger = await reconcileInfertilityShiftLedger(tx, s.id, s.openingCash);
      requireReview(closeEnough(Number(s.systemCash), ledger.systemCash) && closeEnough(Number(s.totalCollected), ledger.totalCollected) && closeEnough(Number(s.totalRefunded), ledger.totalRefunded), "An HSI shift already has out-of-balance cash totals; reconcile it separately first.");
    }
    if (!apply) return { status: "preview" as const, ...plan };
    const hsiCase = existingCase ?? await tx.infertilityPatient.create({ data: {
      patientId: source.patientId, hospitalId: destinationHospitalId, caseNumber: await getNextInfertilityCaseNumber(tx),
      bloodGroup: source.patient.bloodGroup, status: "Active", createdBy: source.createdBy, createdAt: source.createdAt,
    } });
    const testNumber = await getNextInfertilityTestNumber(tx);
    const marker = `${GENERAL_TO_INFERTILITY_TRANSFER_MARKER} ${hsiCase.caseNumber}, investigation ${testNumber}, from ${sourceNumber}]`;
    const investigation = await tx.infertilityTest.create({ data: {
      infertilityPatientId: hsiCase.id, sourcePathologyTestId: source.id, subjectType: "PATIENT", testNumber,
      orderedById: source.orderedById, doneById: source.doneById, testDate: source.testDate, reportDate: source.reportDate,
      testCategory: source.testCategory, testResults: source.testResults ?? Prisma.DbNull, remarks: source.remarks, isCompleted: source.isCompleted,
      testCharge: source.testCharge, discountType: source.discountType, discountValue: source.discountValue, discountAmount: source.discountAmount,
      grandTotal: source.grandTotal, paidAmount: source.paidAmount, dueAmount: source.dueAmount,
      createdBy: source.createdBy, createdAt: source.createdAt, updatedAt: source.updatedAt, lastModifiedBy: source.lastModifiedBy,
    } });
    const totals = { totalCharges: source.grandTotal, totalPaid: source.paidAmount, totalDue: source.dueAmount };
    const hsiAccount = await tx.infertilityPatientAccount.upsert({ where: { patientId: source.patientId },
      create: { patientId: source.patientId, ...totals },
      update: { totalCharges: { increment: totals.totalCharges }, totalPaid: { increment: totals.totalPaid }, totalDue: { increment: totals.totalDue } },
    });
    const hsiCharges = new Map<number, number>();
    for (const charge of charges) {
      const copied = await tx.infertilityServiceCharge.create({ data: {
        sourceServiceChargeId: charge.id, infertilityTestId: investigation.id, patientAccountId: hsiAccount.id,
        serviceType: "INFERTILITY_TEST", serviceName: `HSI Center Investigation - ${testNumber}`, departmentId,
        originalAmount: charge.originalAmount, discountAmount: charge.discountAmount, finalAmount: charge.finalAmount,
        serviceDate: charge.serviceDate, description: append(charge.description, marker), createdBy: charge.createdBy, createdAt: charge.createdAt, updatedAt: charge.updatedAt,
      } });
      hsiCharges.set(charge.id, copied.id);
      await tx.serviceCharge.update({ where: { id: charge.id }, data: { description: append(charge.description, marker) } });
    }
    const hsiShifts = new Map(linkedShifts.map(s => [s.sourceShiftId!, s]));
    for (const s of shifts) {
      if (!hsiShifts.has(s.id)) hsiShifts.set(s.id, await tx.infertilityShift.create({ data: {
        staffId: s.staffId, startTime: s.startTime, endTime: s.endTime, isActive: s.isActive, sourceShiftId: s.id,
        notes: `Historical shift linked to General shift #${s.id} for an audited receipt transfer`,
      } }));
    }
    for (const payment of payments) {
      const copied = await tx.infertilityPayment.create({ data: {
        sourcePaymentId: payment.id, patientAccountId: hsiAccount.id, shiftId: hsiShifts.get(payment.shiftId)!.id,
        amount: payment.amount, paymentDate: payment.paymentDate, paymentMethod: payment.paymentMethod, collectedById: payment.collectedById,
        receiptNumber: `RCP-INF-TRANSFER-${payment.id}`, notes: append(payment.notes, `${marker} Original ledger receipt: ${payment.receiptNumber}`),
        createdAt: payment.createdAt, updatedAt: payment.updatedAt,
      } });
      await tx.infertilityPaymentAllocation.createMany({ data: payment.paymentAllocations.map(a => ({
        sourcePaymentAllocationId: a.id, paymentId: copied.id, serviceChargeId: hsiCharges.get(a.serviceChargeId)!, allocatedAmount: a.allocatedAmount,
      })) });
      await tx.payment.update({ where: { id: payment.id }, data: { notes: append(payment.notes, marker) } });
      for (const movement of payment.cashMovements) {
        await tx.infertilityCashMovement.create({ data: { sourceCashMovementId: movement.id, paymentId: copied.id,
          shiftId: hsiShifts.get(movement.shiftId)!.id, amount: movement.amount, timestamp: movement.timestamp,
          movementType: isCollection(movement) ? "PAYMENT_RECEIVED" : "REFUND", description: append(movement.description, marker),
        } });
        await tx.cashMovement.update({ where: { id: movement.id }, data: { description: append(movement.description, marker) } });
      }
    }
    await tx.patientAccount.update({ where: { id: account.id }, data: {
      totalCharges: { decrement: totals.totalCharges }, totalPaid: { decrement: totals.totalPaid }, totalDue: { decrement: totals.totalDue },
    } });
    for (const s of shifts) {
      const hsiShift = hsiShifts.get(s.id)!;
      const generalLedger = await reconcileGeneralShiftLedger(tx, s.id, s.openingCash);
      const hsiLedger = await reconcileInfertilityShiftLedger(tx, hsiShift.id, hsiShift.openingCash);
      const { collection, refund } = cashByShift.find(entry => entry.generalShiftId === s.id)!;
      const delta = Number(collection) - Number(refund);
      requireReview(closeEnough(Number(s.systemCash) - generalLedger.systemCash, delta) && closeEnough(hsiLedger.systemCash - Number(hsiShift.systemCash), delta), "Transferred cash is not balanced across the two shifts; rolled back.");
      await tx.shift.update({ where: { id: s.id }, data: { ...generalLedger, ...(!s.isActive && { variance: s.closingCash.sub(generalLedger.systemCash) }) } });
      await tx.infertilityShift.update({ where: { id: hsiShift.id }, data: { ...hsiLedger, ...(!hsiShift.isActive && { variance: hsiShift.closingCash.sub(hsiLedger.systemCash) }) } });
    }
    await tx.pathologyTest.update({ where: { id: source.id, migratedToInfertility: false }, data: {
      migratedToInfertility: true, remarks: append(source.remarks, marker),
    } });
    await tx.activityLog.create({ data: { userId: actorId, action: "TRANSFER", entityType: "PathologyTest", entityId: source.id,
      description: `${marker} Source archived; original number reserved.` } });
    return { status: "transferred" as const, originalNumber: sourceNumber, hsiCase: hsiCase.caseNumber, hsiInvestigation: testNumber };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 25_000 });

}
