import { sql, type Kysely } from "kysely";

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("accounts")
    .addColumn("id", "uuid", (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("issuer", "text", (col) => col.notNull().check(sql`char_length(issuer) between 1 and 512`))
    .addColumn("subject", "text", (col) => col.notNull().check(sql`char_length(subject) between 1 and 255`))
    .addColumn("created_at", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addUniqueConstraint("accounts_issuer_subject_key", ["issuer", "subject"])
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("accounts").execute();
}
