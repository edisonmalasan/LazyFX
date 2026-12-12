import { sql, type Kysely } from "kysely";

/**
 * Device activations: one row per machine an entitlement was activated on. A row with a null
 * `deactivated_at` is the active device; a partial unique index allows at most one per entitlement.
 * Deactivated rows are the transfer history counted by the transfer limit.
 * Fingerprints are stored only as an HMAC-SHA256 with a server-side pepper, never raw.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("device_activations")
    .addColumn("id", "uuid", (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("entitlement_id", "uuid", (col) => col.notNull().references("entitlements.id").onDelete("restrict"))
    .addColumn("account_id", "uuid", (col) => col.notNull().references("accounts.id").onDelete("restrict"))
    .addColumn("keygen_machine_id", "text", (col) => col.notNull().check(sql`keygen_machine_id ~ '^[A-Za-z0-9-]{1,64}$'`))
    .addColumn("fingerprint_hash", "text", (col) => col.notNull().check(sql`fingerprint_hash ~ '^[0-9a-f]{64}$'`))
    .addColumn("platform", "text", (col) => col.notNull().check(sql`char_length(platform) between 1 and 32`))
    .addColumn("name", "text", (col) => col.notNull().check(sql`char_length(name) between 1 and 64`))
    .addColumn("activated_at", "timestamptz", (col) => col.notNull())
    .addColumn("deactivated_at", "timestamptz")
    .addCheckConstraint("device_activations_deactivated_after_activated", sql`deactivated_at is null or deactivated_at >= activated_at`)
    .execute();
  await db.schema
    .createIndex("device_activations_one_active_idx")
    .unique()
    .on("device_activations")
    .column("entitlement_id")
    .where(sql.ref("deactivated_at"), "is", null)
    .execute();
  await db.schema
    .createIndex("device_activations_entitlement_deactivated_idx")
    .on("device_activations")
    .columns(["entitlement_id", "deactivated_at"])
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("device_activations").execute();
}
