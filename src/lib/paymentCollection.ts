/**
 * Payment rules shared by every bill form (admission, pathology, HSI).
 *
 * Forms submit `paidAmount` as the bill's running total. Staff think in "money
 * received now", so the panel edits the difference and these helpers convert.
 * Nothing here may alter an amount while it is being typed: limits are reported
 * by `getPaymentIssue` and enforced on save.
 */
export interface PaymentInput {
  grandTotal: number;
  /** Total paid on the form, including money already collected. */
  paidAmount: number;
  /** Total paid when the saved bill was opened; null for a new bill. */
  alreadyPaid: number | null;
  /** Smallest acceptable total paid, such as the admission fee. */
  minimumPaid?: number;
  /** Bill total when opened. Set only where the server keeps an old overpayment untouched. */
  unchangedGrandTotal?: number;
}

export const roundMoney = (value: number) =>
  Math.round((value + Number.EPSILON) * 100) / 100;

export const formatTaka = (value: number) =>
  `৳${roundMoney(value).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

export function summarizePayment({ grandTotal, paidAmount, alreadyPaid }: PaymentInput) {
  const base = alreadyPaid ?? 0;
  return {
    base,
    /** Balance before this visit's payment. */
    openingDue: roundMoney(Math.max(0, grandTotal - base)),
    collecting: roundMoney(Math.max(0, paidAmount - base)),
    refund: roundMoney(Math.max(0, base - paidAmount)),
    due: roundMoney(Math.max(0, grandTotal - paidAmount)),
    excess: roundMoney(Math.max(0, paidAmount - grandTotal)),
  };
}

/** Explain why this payment cannot be saved, or return null when it can. */
export function getPaymentIssue(input: PaymentInput): string | null {
  const { grandTotal, paidAmount, alreadyPaid, minimumPaid = 0, unchangedGrandTotal } = input;
  if (!Number.isFinite(paidAmount) || paidAmount < 0) return "Enter a valid payment amount";

  const { collecting, openingDue, excess, refund } = summarizePayment(input);
  const untouched = alreadyPaid !== null && roundMoney(paidAmount - alreadyPaid) === 0;

  if (excess > 0) {
    if (untouched && unchangedGrandTotal !== undefined && roundMoney(grandTotal - unchangedGrandTotal) === 0) {
      return null;
    }
    if (refund > 0) return `Total paid cannot be more than the ${formatTaka(grandTotal)} bill`;
    return collecting > 0
      ? `Payment is more than the ${formatTaka(openingDue)} due`
      : `The bill is ${formatTaka(excess)} less than what was already paid. Record a refund or correct the charges`;
  }

  // An older bill below the minimum can still have its other details edited.
  const minimum = Math.min(minimumPaid, grandTotal);
  if (!untouched && roundMoney(minimum - paidAmount) > 0) {
    return `Total paid cannot be less than ${formatTaka(minimum)}`;
  }
  return null;
}
