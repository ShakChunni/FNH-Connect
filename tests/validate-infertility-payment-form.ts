import assert from "node:assert/strict";
import { useInfertilityTestFormStore } from "../src/app/(authenticated)/infertility/stores/testFormStore";
import type { InfertilityTestData } from "../src/app/(authenticated)/infertility/types";
import { getPaymentIssue } from "../src/lib/paymentCollection";

const store = useInfertilityTestFormStore;
const issue = () => {
  const { testInfo, alreadyPaid, openedGrandTotal } = store.getState();
  return getPaymentIssue({
    grandTotal: testInfo.grandTotal,
    paidAmount: testInfo.paidAmount,
    alreadyPaid,
    unchangedGrandTotal: openedGrandTotal ?? undefined,
  });
};
const open = (bill: Partial<InfertilityTestData>) =>
  store.getState().initializeFormForEdit({
    id: 1,
    subjectType: "PATIENT",
    testResults: { tests: ["CBC"] },
    discountType: null,
    discountValue: null,
    ...bill,
  } as InfertilityTestData);

// New investigation: typing before tests are chosen is kept, but cannot be saved.
assert.equal(store.getState().alreadyPaid, null);
store.getState().setPaidAmount(500);
assert.equal(store.getState().testInfo.paidAmount, 500);
assert.match(issue()!, /more than the ৳0 due/);
store.getState().setTestCharge(1_000);
assert.equal(store.getState().testInfo.dueAmount, 500);
assert.equal(issue(), null);

// Saved bill of 1,000 with 300 paid: the panel sends 300 plus each typed prefix.
open({ testCharge: 1_000, grandTotal: 1_000, paidAmount: 300 });
assert.equal(store.getState().alreadyPaid, 300);
assert.equal(store.getState().openedGrandTotal, 1_000);
assert.equal(issue(), null);
for (const typed of [7, 70, 700, 7_000]) {
  store.getState().setPaidAmount(300 + typed);
  assert.equal(store.getState().testInfo.paidAmount, 300 + typed);
  assert.equal(store.getState().alreadyPaid, 300);
}
assert.match(issue()!, /more than the ৳700 due/);
store.getState().setPaidAmount(1_000);
assert.equal(store.getState().testInfo.dueAmount, 0);
assert.equal(issue(), null);

// Invalid input never reaches the total.
store.getState().setPaidAmount(Number.NaN);
assert.equal(store.getState().testInfo.paidAmount, 1_000);
store.getState().setPaidAmount(-5);
assert.equal(store.getState().testInfo.paidAmount, 0);

// Reducing the charge below what was paid keeps the payment and blocks the save.
store.getState().setPaidAmount(300);
store.getState().setTestCharge(200);
assert.equal(store.getState().testInfo.paidAmount, 300);
assert.match(issue()!, /৳100 less than what was already paid/);
store.getState().setPaidAmount(200);
assert.equal(issue(), null);

// A historical overpayment is allowed only while the bill is unchanged.
open({ testCharge: 400, grandTotal: 400, paidAmount: 450 });
assert.equal(issue(), null);
store.getState().setDiscount("value", 50);
assert.notEqual(issue(), null);

// Discounts round to 2 decimals like the server.
open({ testCharge: 333.33, grandTotal: 333.33, paidAmount: 0 });
store.getState().setDiscount("percentage", 12.5);
assert.equal(store.getState().testInfo.discountAmount, 41.67);
assert.equal(store.getState().testInfo.grandTotal, 291.66);
assert.equal(store.getState().testInfo.dueAmount, 291.66);

store.getState().resetForm();
assert.equal(store.getState().alreadyPaid, null);
assert.equal(store.getState().openedGrandTotal, null);
assert.equal(store.getState().testInfo.paidAmount, 0);
console.log("Infertility payment form validation passed");
