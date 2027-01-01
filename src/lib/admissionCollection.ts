/** Charged for every admission. A canceled admission has its fee cleared. */
export const STANDARD_ADMISSION_FEE = 300;

/**
 * Money taken for an admission is counted in two parts. It fills the admission
 * fee first. Everything collected beyond that is the discharge amount.
 */
export function splitAdmissionPayment(admission: {
  admissionFee: number;
  paidAmount: number;
}): { admissionFee: number; discharge: number } {
  const paid = Math.max(0, Number(admission.paidAmount) || 0);
  const fee = Math.min(paid, Math.max(0, Number(admission.admissionFee) || 0));
  return { admissionFee: fee, discharge: Math.round((paid - fee) * 100) / 100 };
}

interface AdmissionMoneyStep {
  /** Left out for a refund. */
  id?: number;
  /** Negative for a refund. */
  amount: number;
}

/**
 * How much of each payment went to the admission fee. The steps must belong to
 * one admission and be in the order in which they happened. A refund gives back
 * the discharge money first, so a refunded fee can be paid again as a fee.
 */
export function admissionFeeShares(fee: number, steps: AdmissionMoneyStep[]): Map<number, number> {
  const shares = new Map<number, number>();
  const feeIn = (paid: number) => splitAdmissionPayment({ admissionFee: fee, paidAmount: paid }).admissionFee;
  let paid = 0;
  for (const { id, amount } of steps) {
    const next = Math.max(0, paid + amount);
    if (id !== undefined) shares.set(id, feeIn(next) - feeIn(paid));
    paid = next;
  }
  return shares;
}
