/** Only deliberately raised domain errors may carry messages to authenticated users. */
export class PublicError extends Error {}

/** The bill's paid total changed after the caller loaded it (HTTP 409). */
export class PaymentConflictError extends PublicError {
  constructor() {
    super("Another payment was recorded on this bill after you opened it. Close it and open it again to see the latest amount.");
  }
}

/** The submitted paid total is more than the bill (HTTP 400). */
export class PaymentExceedsBillError extends PublicError {
  constructor() {
    super("The total paid is more than the bill total. Correct the payment or the charges and save again.");
  }
}

export function publicErrorMessage(error: unknown, fallback = "Unable to process request"): string {
  return error instanceof PublicError ? error.message : fallback;
}
