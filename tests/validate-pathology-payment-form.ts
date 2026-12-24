import assert from "node:assert/strict";
import { usePathologyFormStore } from "../src/app/(authenticated)/pathology/stores/formStore";
import type { PathologyPatientData } from "../src/app/(authenticated)/pathology/types";
import {
  transformPathologyDataForApi,
  transformPathologyDataForEdit,
} from "../src/app/(authenticated)/pathology/utils/formTransformers";
import { getPaymentIssue } from "../src/lib/paymentCollection";

const store = () => usePathologyFormStore.getState();
const paymentIssue = () => {
  const { pathologyInfo, alreadyPaid } = store();
  return getPaymentIssue({
    grandTotal: pathologyInfo.grandTotal,
    paidAmount: pathologyInfo.paidAmount,
    alreadyPaid,
  });
};
const editPayload = () => {
  const { patientData, guardianData, pathologyInfo, alreadyPaid } = store();
  return transformPathologyDataForEdit(7, patientData, guardianData, pathologyInfo, alreadyPaid!);
};

const saved = {
  id: 7,
  patientFirstName: "Test",
  patientFullName: "Test",
  patientGender: "Female",
  testResults: { tests: ["CBC"] },
  testCharge: 1_000,
  discountType: null,
  discountValue: null,
  discountAmount: 0,
  grandTotal: 1_000,
  paidAmount: 300,
  dueAmount: 700,
} as unknown as PathologyPatientData;

// A new test: payment can be typed before any test is chosen.
assert.equal(store().alreadyPaid, null);
store().setPaidAmount(500);
assert.equal(store().pathologyInfo.paidAmount, 500);
assert.match(paymentIssue()!, /more than/);
store().setTestCharge(800);
assert.equal(store().pathologyInfo.paidAmount, 500);
assert.equal(store().pathologyInfo.dueAmount, 300);
assert.equal(paymentIssue(), null);
{
  const { patientData, guardianData, pathologyInfo } = store();
  const created = transformPathologyDataForApi(patientData, guardianData, pathologyInfo);
  assert.equal("expectedPaidAmount" in created.pathologyInfo, false);
}

// A saved 1,000 bill with 300 paid: "Collecting now" typed as 7, 70, 700, 7000.
store().initializeFormForEdit(saved);
assert.equal(store().alreadyPaid, 300);
for (const [collecting, due] of [[7, 693], [70, 630], [700, 0], [7_000, 0]]) {
  store().setPaidAmount(300 + collecting);
  assert.equal(store().pathologyInfo.paidAmount, 300 + collecting);
  assert.equal(store().pathologyInfo.dueAmount, due);
}
assert.match(paymentIssue()!, /more than the ৳700 due/);
store().setPaidAmount(1_000);
assert.equal(paymentIssue(), null);
assert.equal(editPayload().pathologyInfo.paidAmount, 1_000);
assert.equal(editPayload().pathologyInfo.expectedPaidAmount, 300);

// Unusable input means no new payment, never a refund.
for (const bad of [Number.NaN, Infinity, -1]) {
  store().setPaidAmount(bad);
  assert.equal(store().pathologyInfo.paidAmount, 300);
}

// Editing other details leaves the payment alone.
store().updatePathologyInfo("remarks", "note");
assert.equal(store().pathologyInfo.paidAmount, 300);

// Lowering the bill below what was paid blocks the save until a refund is chosen.
store().setTestCharge(200);
assert.equal(store().pathologyInfo.paidAmount, 300);
assert.match(paymentIssue()!, /৳100 less than what was already paid/);
store().setPaidAmount(200);
assert.equal(paymentIssue(), null);
store().initializeFormForEdit(saved);
store().setDiscount("percentage", 80);
assert.match(paymentIssue()!, /less than what was already paid/);

// Percentage discounts settle to 2 decimals with no stray balance.
store().initializeFormForEdit(saved);
store().setTestCharge(999.99);
store().setDiscount("percentage", 33.33);
const { discountAmount, grandTotal } = store().pathologyInfo;
assert.equal(discountAmount, 333.3);
assert.equal(grandTotal, 666.69);
store().setPaidAmount(666.69);
assert.equal(store().pathologyInfo.dueAmount, 0);
assert.equal(paymentIssue(), null);

store().resetForm();
assert.equal(store().alreadyPaid, null);
assert.equal(store().pathologyInfo.paidAmount, 0);
console.log("Pathology payment form validation passed");
