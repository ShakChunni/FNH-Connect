import { admissionFeeShares, STANDARD_ADMISSION_FEE } from "@/lib/admissionCollection";
import { prisma } from "@/lib/prisma";

const REFUND_PREFIX = "Refund for ";

interface DateRange {
  startDate: Date;
  endDate: Date;
}

interface AdmittedPatients {
  total: number;
  byStaff: Map<number, number>;
  byDepartment: Map<number, { name: string; count: number }>;
}

/**
 * Patients admitted by the given staff in a period. It is intentionally separate
 * from payments: one person can record the admission and another can collect the
 * money for it later. A patient admitted twice is counted once.
 */
export async function getAdmittedPatients(
  staffIds: number[],
  { startDate, endDate }: DateRange,
  departmentIds?: number[],
): Promise<AdmittedPatients> {
  const admissions = await prisma.admission.findMany({
    where: {
      createdBy: { in: staffIds },
      dateAdmitted: { gte: startDate, lt: endDate },
      ...(departmentIds ? { departmentId: { in: departmentIds } } : {}),
    },
    select: {
      patientId: true,
      createdBy: true,
      departmentId: true,
      department: { select: { name: true } },
    },
    distinct: ["patientId", "createdBy", "departmentId"],
  });

  const patients = new Set<number>();
  const staff = new Map<number, Set<number>>();
  const departments = new Map<number, { name: string; patients: Set<number> }>();
  for (const { patientId, createdBy, departmentId, department } of admissions) {
    patients.add(patientId);
    staff.set(createdBy, (staff.get(createdBy) ?? new Set()).add(patientId));
    const entry = departments.get(departmentId) ?? { name: department.name, patients: new Set() };
    entry.patients.add(patientId);
    departments.set(departmentId, entry);
  }

  return {
    total: patients.size,
    byStaff: new Map(Array.from(staff, ([id, ids]) => [id, ids.size])),
    byDepartment: new Map(
      Array.from(departments, ([id, entry]) => [id, { name: entry.name, count: entry.patients.size }]),
    ),
  };
}

/**
 * For payments taken in a period, the part of each allocation that paid the
 * admission fee. Earlier payments and refunds are read too, because the fee is
 * filled first.
 */
export async function getAdmissionFeeShares(
  staffIds: number[],
  { startDate, endDate }: DateRange,
): Promise<Map<number, number>> {
  const allocations = await prisma.paymentAllocation.findMany({
    where: {
      serviceCharge: {
        admission: {
          serviceCharges: {
            some: {
              paymentAllocations: {
                some: {
                  payment: {
                    paymentDate: { gte: startDate, lt: endDate },
                    shift: { staffId: { in: staffIds } },
                  },
                },
              },
            },
          },
        },
      },
    },
    select: {
      id: true,
      allocatedAmount: true,
      payment: { select: { paymentDate: true } },
      serviceCharge: {
        select: {
          admission: {
            select: { admissionNumber: true, admissionFee: true, status: true },
          },
        },
      },
    },
    orderBy: [{ payment: { paymentDate: "asc" } }, { id: "asc" }],
  });

  if (allocations.length === 0) return new Map();

  const admissions = new Map<
    string,
    { fee: number; steps: { id?: number; amount: number; at: number }[] }
  >();
  for (const { id, allocatedAmount, payment, serviceCharge } of allocations) {
    const admission = serviceCharge.admission;
    if (!admission) continue;
    const entry = admissions.get(admission.admissionNumber) ?? {
      fee:
        admission.status === "Canceled" ? STANDARD_ADMISSION_FEE : admission.admissionFee.toNumber(),
      steps: [],
    };
    entry.steps.push({ id, amount: allocatedAmount.toNumber(), at: payment.paymentDate.getTime() });
    admissions.set(admission.admissionNumber, entry);
  }

  // Refunds name their admission in the description, as written when it is saved.
  const refunds = await prisma.cashMovement.findMany({
    where: {
      movementType: "REFUND",
      description: { startsWith: REFUND_PREFIX },
      timestamp: { lt: endDate },
    },
    select: { amount: true, description: true, timestamp: true },
  });
  for (const { amount, description, timestamp } of refunds) {
    admissions
      .get(description?.slice(REFUND_PREFIX.length).trim() ?? "")
      ?.steps.push({ amount: -amount.toNumber(), at: timestamp.getTime() });
  }

  const shares = new Map<number, number>();
  for (const { fee, steps } of admissions.values()) {
    steps.sort((a, b) => a.at - b.at);
    for (const [id, share] of admissionFeeShares(fee, steps)) shares.set(id, share);
  }
  return shares;
}

export interface DepartmentMoney {
  name: string;
  collected: number;
  count: number;
  /** The two parts of admission money. Both stay zero for other departments. */
  admissionFees: number;
  discharge: number;
}

export function addDepartmentMoney(
  departments: Map<number, DepartmentMoney>,
  allocation: {
    id: number;
    serviceCharge: { admissionId: number | null; department: { id: number; name: string } };
  },
  amount: number,
  feeShares: Map<number, number>,
) {
  const { department, admissionId } = allocation.serviceCharge;
  const entry = departments.get(department.id) ?? {
    name: department.name,
    collected: 0,
    count: 0,
    admissionFees: 0,
    discharge: 0,
  };
  entry.collected += amount;
  entry.count += 1;
  if (admissionId !== null) {
    const fee = feeShares.get(allocation.id) ?? 0;
    entry.admissionFees += fee;
    entry.discharge += amount - fee;
  }
  departments.set(department.id, entry);
}

/** One row for each department that admitted someone or took money. */
export function departmentActivity(
  money: Map<number, DepartmentMoney>,
  admitted: AdmittedPatients,
) {
  const ids = new Set([...money.keys(), ...admitted.byDepartment.keys()]);
  return Array.from(ids, (departmentId) => {
    const collected = money.get(departmentId);
    const patients = admitted.byDepartment.get(departmentId);
    return {
      departmentId,
      departmentName: collected?.name ?? patients?.name ?? "",
      totalCollected: collected?.collected ?? 0,
      transactionCount: collected?.count ?? 0,
      admittedPatientCount: patients?.count ?? 0,
      admissionFees: collected?.admissionFees ?? 0,
      discharge: collected?.discharge ?? 0,
    };
  }).sort(
    (a, b) =>
      b.totalCollected - a.totalCollected || b.admittedPatientCount - a.admittedPatientCount,
  );
}
