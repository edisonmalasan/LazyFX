import type { ColumnType, Generated, Selectable } from "kysely";

type CreatedAt = ColumnType<Date, never, never>;
type UpdatedAt = ColumnType<Date, never, Date>;

export interface AccountsTable {
  id: Generated<string>;
  issuer: string;
  subject: string;
  created_at: CreatedAt;
}

export interface RateLimitsTable {
  key: string;
  window_start: Date;
  count: number;
}

export type ProductStatus = "active" | "inactive";

export interface ProductsTable {
  id: Generated<string>;
  slug: string;
  name: string;
  status: ColumnType<ProductStatus, ProductStatus | undefined, ProductStatus>;
  keygen_policy_id: string;
  provider_variant_id: string;
  created_at: CreatedAt;
}

export interface ReleasesTable {
  id: Generated<string>;
  product_id: string;
  version: string;
  platform: string;
  object_key: string;
  sha256: string;
  published_at: Date | null;
  created_at: CreatedAt;
}

export interface CheckoutIntentsTable {
  id: Generated<string>;
  account_id: string;
  product_id: string;
  created_at: CreatedAt;
  expires_at: Date;
}

export type OrderStatus = "paid" | "refunded" | "needs_review";

export interface OrdersTable {
  id: Generated<string>;
  provider: string;
  provider_order_id: string;
  provider_variant_id: string | null;
  intent_id: string | null;
  account_id: string | null;
  status: OrderStatus;
  created_at: CreatedAt;
  updated_at: UpdatedAt;
}

export type WebhookOutcome = "granted" | "revoked" | "needs_review" | "ignored";

export interface WebhookEventsTable {
  id: Generated<string>;
  provider: string;
  event_key: string;
  event_name: string;
  outcome: WebhookOutcome;
  received_at: CreatedAt;
}

export type EntitlementStatus = "pending_license" | "active" | "revoked";

export interface EntitlementsTable {
  id: Generated<string>;
  account_id: string;
  order_id: string;
  product_id: string;
  keygen_license_id: string | null;
  status: ColumnType<EntitlementStatus, EntitlementStatus | undefined, EntitlementStatus>;
  license_suspended_at: Date | null;
  created_at: CreatedAt;
  updated_at: UpdatedAt;
}

export interface AuditEventsTable {
  id: Generated<string>;
  kind: string;
  account_id: string | null;
  order_id: string | null;
  entitlement_id: string | null;
  details: ColumnType<Record<string, string>, string | undefined, never>;
  created_at: CreatedAt;
}

export interface DeviceActivationsTable {
  id: Generated<string>;
  entitlement_id: string;
  account_id: string;
  keygen_machine_id: string;
  /** HMAC-SHA256 (hex) of the fingerprint with FINGERPRINT_PEPPER. Never the raw fingerprint. */
  fingerprint_hash: string;
  platform: string;
  name: string;
  activated_at: Date;
  deactivated_at: Date | null;
}

export interface Database {
  accounts: AccountsTable;
  rate_limits: RateLimitsTable;
  products: ProductsTable;
  releases: ReleasesTable;
  checkout_intents: CheckoutIntentsTable;
  orders: OrdersTable;
  webhook_events: WebhookEventsTable;
  entitlements: EntitlementsTable;
  audit_events: AuditEventsTable;
  device_activations: DeviceActivationsTable;
}

export type AccountRow = Selectable<AccountsTable>;
export type ProductRow = Selectable<ProductsTable>;
export type EntitlementRow = Selectable<EntitlementsTable>;
