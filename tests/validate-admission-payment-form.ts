import assert from "node:assert/strict";
import { useAdmissionFormStore } from "../src/app/(authenticated)/general-admission/stores/formStore";
import type { AdmissionPatientData } from "../src/app/(authenticated)/general-admission/types";
import { getPaymentIssue } from "../src/lib/paymentCollection";

const store = () => useAdmissionFormStore.getState();
const money = () => store().financialData;
const issue = () =>
  getPaymentIssue({
    grandTotal: money().grandTotal,
    paidAmount: money().paidAmount,
    alreadyPaid: store().alreadyPaid,
    minimumPaid: money().admissionFee,
  });
const saved = (overrides: Partial<AdmissionPatientData> = {}) =>
  ({
    id: 1, status: "Admitted", medicineBillingEnabled: true, admissionFee: 300, medicineCharge: 0,
    discountType: null, discountValue: null, totalAmount: 300, grandTotal: 300, paidAmount: 300, dueAmount: 0,
    ...overrides,
  }) as AdmissionPatientData;

// A new admission defaults to the 300 fee paid, with nothing saved yet.
assert.equal(store().alreadyPaid, null);
assert.equal(money().paidAmount, 300);
assert.equal(issue(), null);

// 300 paid at admission, then a 10,000 service charge: typing 5000 never snaps.
store().initializeFormForEdit(saved());
store().setCharge("serviceCharge", 10_000);
assert.equal(money().grandTotal, 10_300);
for (const typed of [5, 50, 500, 5_000]) {
  store().setPaidAmount(300 + typed);
  assert.equal(money().paidAmount, 300 + typed);
  assert.equal(money().dueAmount, 10_000 - typed);
  assert.equal(issue(), null);
}
// Out-of-range totals stay as typed and are reported instead of rewritten.
store().setPaidAmount(5);
assert.equal(money().paidAmount, 5);
assert.match(issue()!, /cannot be less/);
store().setPaidAmount(20_000);
assert.equal(money().paidAmount, 20_000);
assert.equal(money().dueAmount, 0);
assert.match(issue()!, /more than/);
for (const invalid of [Number.NaN, Infinity, -1]) store().setPaidAmount(invalid);
assert.equal(money().paidAmount, 20_000);
assert.equal(store().alreadyPaid, 300);

// Canceling and undoing it restores the bill, whichever action sets the status.
const medicine = {
  medicineId: 1, packageCode: null, operationName: "", requestedMedicineName: null, medicineName: "A",
  genericName: null, groupName: null, companyName: null, quantity: 2, unitPrice: 50, totalAmount: 100,
};
store().setMedicineChargeItems([medicine]);
store().setDiscount("percentage", 10);
store().setPaidAmount(5_300);
const before = { money: money(), items: store().medicineChargeItems };
const cancelWays = [
  () => store().updateAdmissionInfo("status", "Canceled"),
  () => store().setAdmissionInfo({ status: "Canceled" }),
];
for (const cancel of cancelWays) {
  cancel();
  cancel(); // Choosing Canceled twice must not overwrite the kept bill.
  const { admissionFee, serviceCharge, medicineCharge, grandTotal, paidAmount, dueAmount } = money();
  assert.deepEqual([admissionFee, serviceCharge, medicineCharge, grandTotal, paidAmount, dueAmount], [0, 0, 0, 0, 0, 0]);
  store().setMedicineChargeItems([medicine]); // A late pharmacy response is ignored.
  assert.equal(store().medicineChargeItems.length, 0);
  store().updateAdmissionInfo("status", "Under Treatment");
  assert.deepEqual(money(), before.money);
  assert.deepEqual(store().medicineChargeItems, before.items);
}

// The kept bill never leaks into the next admission.
store().updateAdmissionInfo("status", "Canceled");
store().resetForm();
assert.equal(store().canceledSnapshot, null);
assert.equal(store().alreadyPaid, null);

// Already canceled when opened: zeros while canceled, a payable bill once reopened.
store().initializeFormForEdit(saved({ status: "Canceled", admissionFee: 0, totalAmount: 0, grandTotal: 0, paidAmount: 0 }));
assert.deepEqual([money().admissionFee, money().grandTotal, money().paidAmount], [0, 0, 0]);
store().updateAdmissionInfo("status", "Admitted");
assert.deepEqual([money().admissionFee, money().grandTotal, money().dueAmount], [300, 300, 300]);
store().setCharge("serviceCharge", 1_000);
store().setPaidAmount(1_300);
assert.equal(money().dueAmount, 0);
assert.equal(issue(), null);
console.log("Admission payment form validation passed");
