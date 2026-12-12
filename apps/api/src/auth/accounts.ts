import type { Db } from "../db/client.js";
import type { Account } from "../types.js";

/**
 * Finds or creates the account for (issuer, subject). Safe under concurrent first calls:
 * the insert ignores a conflict and the follow-up select reads whichever row won.
 */
export async function findOrCreateAccount(db: Db, issuer: string, subject: string): Promise<Account> {
  const select = () =>
    db
      .selectFrom("accounts")
      .select(["id", "created_at"])
      .where("issuer", "=", issuer)
      .where("subject", "=", subject)
      .executeTakeFirst();

  const existing = await select();
  if (existing) {
    return { id: existing.id, createdAt: existing.created_at };
  }
  const inserted = await db
    .insertInto("accounts")
    .values({ issuer, subject })
    .onConflict((oc) => oc.columns(["issuer", "subject"]).doNothing())
    .returning(["id", "created_at"])
    .executeTakeFirst();
  const row = inserted ?? (await select());
  if (!row) {
    throw new Error("account upsert returned no row");
  }
  return { id: row.id, createdAt: row.created_at };
}
