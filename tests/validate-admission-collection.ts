import assert from "node:assert/strict";
import { admissionFeeShares, splitAdmissionPayment } from "../src/lib/admissionCollection";
import {
  addDepartmentMoney,
  departmentActivity,
  type DepartmentMoney,
} from "../src/services/departmentActivityService";

// The admission fee is filled first; the rest is the discharge amount.
const split = (admissionFee: number, paidAmount: number) =>
  splitAdmissionPayment({ admissionFee, paidAmount });
assert.deepEqual(split(300, 0), { admissionFee: 0, discharge: 0 });
assert.deepEqual(split(300, 200), { admissionFee: 200, discharge: 0 });
assert.deepEqual(split(300, 300), { admissionFee: 300, discharge: 0 });
assert.deepEqual(split(300, 12300.55), { admissionFee: 300, discharge: 12000.55 });
assert.deepEqual(split(0, 0), { admissionFee: 0, discharge: 0 }, "Canceled admissions have neither");

const payments = [
  { id: 1, amount: 200 },
  { id: 2, amount: 500 },
  { id: 3, amount: 1000 },
];
assert.deepEqual(Array.from(admissionFeeShares(300, payments)), [[1, 200], [2, 100], [3, 0]]);

// Refunds give back the discharge money first, and a refunded fee can be paid again.
assert.deepEqual(
  Array.from(admissionFeeShares(300, [{ id: 1, amount: 300 }, { amount: -300 }, { id: 2, amount: 300 }])),
  [[1, 300], [2, 300]],
);
assert.deepEqual(
  Array.from(admissionFeeShares(300, [{ id: 1, amount: 1000 }, { amount: -500 }, { id: 2, amount: 400 }])),
  [[1, 300], [2, 0]],
);

const money = new Map<number, DepartmentMoney>();
const gyne = { id: 7, name: "Gynecology" };
const shares = admissionFeeShares(300, payments);
const pay = (id: number, amount: number) =>
  addDepartmentMoney(money, { id, serviceCharge: { admissionId: 1, department: gyne } }, amount, shares);
pay(2, 500);
pay(3, 1000);
addDepartmentMoney(
  money,
  { id: 9, serviceCharge: { admissionId: null, department: { id: 1, name: "Pathology" } } },
  800,
  shares,
);

const rows = departmentActivity(money, {
  total: 3,
  byStaff: new Map(),
  byDepartment: new Map([
    [7, { name: "Gynecology", count: 2 }],
    [8, { name: "Surgery", count: 1 }],
  ]),
});
assert.deepEqual(rows, [
  { departmentId: 7, departmentName: "Gynecology", totalCollected: 1500, transactionCount: 2, admittedPatientCount: 2, admissionFees: 100, discharge: 1400 },
  { departmentId: 1, departmentName: "Pathology", totalCollected: 800, transactionCount: 1, admittedPatientCount: 0, admissionFees: 0, discharge: 0 },
  { departmentId: 8, departmentName: "Surgery", totalCollected: 0, transactionCount: 0, admittedPatientCount: 1, admissionFees: 0, discharge: 0 },
]);

console.log("Admission fee, discharge and department activity checks passed");
