import assert from "node:assert/strict";
import { getPaymentIssue, summarizePayment } from "../src/lib/paymentCollection";

// 300 paid at admission, then a 10,000 service charge.
const bill = { grandTotal: 10_300, alreadyPaid: 300, minimumPaid: 300 };
assert.deepEqual(summarizePayment({ ...bill, paidAmount: 5_300 }), { base: 300, openingDue: 10_000, collecting: 5_000, refund: 0, due: 5_000, excess: 0 });
for (const paidAmount of [300, 305, 5_300, 10_300]) assert.equal(getPaymentIssue({ ...bill, paidAmount }), null);
assert.match(getPaymentIssue({ ...bill, paidAmount: 10_301 })!, /more than the ৳10,000 due/);
assert.match(getPaymentIssue({ ...bill, paidAmount: 299 })!, /cannot be less than ৳300/);
for (const paidAmount of [-1, Number.NaN, Infinity]) assert.match(getPaymentIssue({ ...bill, paidAmount })!, /valid payment/);

// Lowering charges below the paid total needs an explicit refund.
const lowered = { grandTotal: 1_000, alreadyPaid: 5_000, minimumPaid: 300 };
assert.match(getPaymentIssue({ ...lowered, paidAmount: 5_000 })!, /৳4,000 less than what was already paid/);
assert.equal(getPaymentIssue({ ...lowered, paidAmount: 1_000 }), null);
assert.equal(summarizePayment({ ...lowered, paidAmount: 1_000 }).refund, 4_000);

// The minimum never exceeds the bill, and does not lock older underpaid bills.
assert.equal(getPaymentIssue({ grandTotal: 100, paidAmount: 100, alreadyPaid: null, minimumPaid: 300 }), null);
assert.equal(getPaymentIssue({ grandTotal: 900, paidAmount: 0, alreadyPaid: 0, minimumPaid: 300 }), null);
assert.match(getPaymentIssue({ grandTotal: 900, paidAmount: 0, alreadyPaid: null, minimumPaid: 300 })!, /cannot be less/);

// A historical overpayment survives an unrelated edit only while the bill is unchanged.
const overpaid = { grandTotal: 400, paidAmount: 450, alreadyPaid: 450 };
assert.equal(getPaymentIssue({ ...overpaid, unchangedGrandTotal: 400 }), null);
assert.notEqual(getPaymentIssue({ ...overpaid, unchangedGrandTotal: 500 }), null);
assert.notEqual(getPaymentIssue(overpaid), null);

// Decimal amounts must not leave a stray balance.
assert.equal(summarizePayment({ grandTotal: 0.3, paidAmount: 0.1 + 0.2, alreadyPaid: null }).due, 0);
assert.equal(getPaymentIssue({ grandTotal: 0.3, paidAmount: 0.1 + 0.2, alreadyPaid: null }), null);
console.log("Payment collection validation passed");
