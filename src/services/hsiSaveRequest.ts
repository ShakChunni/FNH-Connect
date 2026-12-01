import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { PublicError } from "@/lib/publicError";

export class HsiSaveConflict extends PublicError {}

/** The idempotency row commits together with the case, investigation and cash. */
export async function withHsiSaveRequest<T extends Prisma.InputJsonObject>(
  userId: number,
  key: string,
  operation: string,
  payload: unknown,
  save: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  // The callers supply schema-parsed objects with a stable field order.
  const fingerprint = createHash("sha256").update(JSON.stringify([operation, payload])).digest("hex");
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(41028::int, hashtext(${`${userId}:${key}`}))`;
    const prior = await tx.hsiSaveRequest.findUnique({ where: { userId_key: { userId, key } } });
    if (prior) {
      if (prior.fingerprint !== fingerprint) throw new HsiSaveConflict("This save was already used. Check the existing receipt before entering a different order.");
      return { data: prior.response as T, replayed: true };
    }
    const data = await save(tx);
    await tx.hsiSaveRequest.create({ data: { userId, key, fingerprint, response: data } });
    return { data, replayed: false };
  }, { timeout: 20000 });
}
