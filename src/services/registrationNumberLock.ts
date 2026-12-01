import { Prisma } from "@prisma/client";

const namespace = { PATH: 41026, INFT: 41027 } as const;

/** Serialise receipt-number allocation with a transfer in the same series. */
export async function lockRegistrationSeries(tx: Prisma.TransactionClient, series: keyof typeof namespace) {
  await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(${namespace[series]}::int, 0)`);
}
