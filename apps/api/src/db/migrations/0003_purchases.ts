import { sql, type Kysely } from "kysely";

/**
 * Catalog, checkout intents, orders, webhook events, entitlements (ownership) and the audit log.
 * Status columns use text with CHECK constraints so adding a value is a small migration.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("products")
    .addColumn("id", "uuid", (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("slug", "text", (col) => col.notNull().unique().check(sql`slug ~ '^[a-z0-9][a-z0-9-]{0,62}$'`))
    .addColumn("name", "text", (col) => col.notNull().check(sql`char_length(name) between 1 and 200`))
    .addColumn("status", "text", (col) => col.notNull().defaultTo("inactive").check(sql`status in ('active', 'inactive')`))
    .addColumn("keygen_policy_id", "text", (col) => col.notNull().check(sql`char_length(keygen_policy_id) between 1 and 64`))
    .addColumn("provider_variant_id", "text", (col) =>
      col.notNull().unique().check(sql`char_length(provider_variant_id) between 1 and 64`),
    )
    .addColumn("created_at", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createTable("releases")
    .addColumn("id", "uuid", (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("product_id", "uuid", (col) => col.notNull().references("products.id").onDelete("restrict"))
    .addColumn("version", "text", (col) => col.notNull().check(sql`char_length(version) between 1 and 64`))
    .addColumn("platform", "text", (col) => col.notNull().check(sql`char_length(platform) between 1 and 32`))
    .addColumn("object_key", "text", (col) => col.notNull().check(sql`char_length(object_key) between 1 and 512`))
    .addColumn("sha256", "text", (col) => col.notNull().check(sql`sha256 ~ '^[0-9a-f]{64}$'`))
    .addColumn("published_at", "timestamptz")
    .addColumn("created_at", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addUniqueConstraint("releases_product_version_platform_key", ["product_id", "version", "platform"])
    .execute();

  await db.schema
    .createTable("checkout_intents")
    .addColumn("id", "uuid", (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("account_id", "uuid", (col) => col.notNull().references("accounts.id").onDelete("restrict"))
    .addColumn("product_id", "uuid", (col) => col.notNull().references("products.id").onDelete("restrict"))
    .addColumn("created_at", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("expires_at", "timestamptz", (col) => col.notNull())
    .execute();
  await db.schema.createIndex("checkout_intents_account_id_idx").on("checkout_intents").column("account_id").execute();

  await db.schema
    .createTable("orders")
    .addColumn("id", "uuid", (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("provider", "text", (col) => col.notNull().check(sql`char_length(provider) between 1 and 32`))
    .addColumn("provider_order_id", "text", (col) => col.notNull().check(sql`char_length(provider_order_id) between 1 and 128`))
    .addColumn("provider_variant_id", "text", (col) => col.check(sql`char_length(provider_variant_id) between 1 and 64`))
    // Null for orders held for review whose intent is unknown.
    .addColumn("intent_id", "uuid", (col) => col.references("checkout_intents.id").onDelete("restrict"))
    .addColumn("account_id", "uuid", (col) => col.references("accounts.id").onDelete("restrict"))
    .addColumn("status", "text", (col) => col.notNull().check(sql`status in ('paid', 'refunded', 'needs_review')`))
    .addColumn("created_at", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addUniqueConstraint("orders_provider_order_key", ["provider", "provider_order_id"])
    .execute();

  await db.schema
    .createTable("webhook_events")
    .addColumn("id", "uuid", (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("provider", "text", (col) => col.notNull())
    .addColumn("event_key", "text", (col) => col.notNull().unique().check(sql`char_length(event_key) between 1 and 300`))
    .addColumn("event_name", "text", (col) => col.notNull())
    .addColumn("outcome", "text", (col) =>
      col.notNull().check(sql`outcome in ('granted', 'revoked', 'needs_review', 'ignored')`),
    )
    .addColumn("received_at", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createTable("entitlements")
    .addColumn("id", "uuid", (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("account_id", "uuid", (col) => col.notNull().references("accounts.id").onDelete("restrict"))
    .addColumn("order_id", "uuid", (col) => col.notNull().references("orders.id").onDelete("restrict"))
    .addColumn("product_id", "uuid", (col) => col.notNull().references("products.id").onDelete("restrict"))
    .addColumn("keygen_license_id", "text", (col) => col.unique())
    .addColumn("status", "text", (col) =>
      col.notNull().defaultTo("pending_license").check(sql`status in ('pending_license', 'active', 'revoked')`),
    )
    .addColumn("license_suspended_at", "timestamptz")
    .addColumn("created_at", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addUniqueConstraint("entitlements_order_product_key", ["order_id", "product_id"])
    .execute();
  await db.schema.createIndex("entitlements_account_id_idx").on("entitlements").column("account_id").execute();

  // Our own audit log (Keygen CE has no event logs). IDs only: never tokens, emails, payloads or fingerprints.
  await db.schema
    .createTable("audit_events")
    .addColumn("id", "uuid", (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("kind", "text", (col) => col.notNull().check(sql`kind ~ '^[a-z_]+(\\.[a-z_]+)+$'`))
    .addColumn("account_id", "uuid", (col) => col.references("accounts.id").onDelete("restrict"))
    .addColumn("order_id", "uuid", (col) => col.references("orders.id").onDelete("restrict"))
    .addColumn("entitlement_id", "uuid", (col) => col.references("entitlements.id").onDelete("restrict"))
    .addColumn("details", "jsonb", (col) => col.notNull().defaultTo(sql`'{}'::jsonb`))
    .addColumn("created_at", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();
  await db.schema.createIndex("audit_events_account_id_idx").on("audit_events").column("account_id").execute();
  await db.schema.createIndex("audit_events_entitlement_id_idx").on("audit_events").column("entitlement_id").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  for (const table of ["audit_events", "entitlements", "webhook_events", "orders", "checkout_intents", "releases", "products"]) {
    await db.schema.dropTable(table).execute();
  }
}
