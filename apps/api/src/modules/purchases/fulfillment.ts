import type { Db } from "../../db/client.js";
import type { WebhookOutcome } from "../../db/schema.js";
import type { Logger } from "../../logger.js";
import { recordAudit } from "../audit/audit.js";
import type { LicenseService } from "../licensing/keygen.js";
import type { PaymentEvent } from "../payments/provider.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Thrown when the provider should deliver the event again later (the route answers 503). */
export class RetryLater extends Error {
  override readonly name = "RetryLater";
  constructor(readonly reason: string) {
    super(`retry later: ${reason}`);
  }
}

export type FulfillmentResult = { duplicate: boolean; outcome: WebhookOutcome | "duplicate" };

export interface FulfillmentDeps {
  db: Db;
  licenses: LicenseService;
  log: Logger;
  provider: string;
}

/**
 * Applies a verified provider event.
 *
 * Idempotency: the event row (unique event_key = provider:order:event), the order (unique
 * provider + provider order ID) and the entitlements (unique order + product) are written in one
 * transaction. A second delivery, sequential or concurrent, blocks on the event_key insert and
 * then takes the duplicate path, which only finishes work the first delivery left undone.
 *
 * Keygen calls happen after that transaction, one entitlement at a time under a row lock, and look
 * up the license by entitlement ID before creating one. If Keygen fails the entitlement stays
 * `pending_license` (or revoked but not yet suspended) and RetryLater asks the provider to retry.
 */
export async function applyPaymentEvent(deps: FulfillmentDeps, event: PaymentEvent): Promise<FulfillmentResult> {
  switch (event.kind) {
    case "order_created":
      return handleOrderCreated(deps, event);
    case "order_refunded":
      return handleOrderRefunded(deps, event);
    case "ignored":
      deps.log.info({ event: "webhook.ignored", provider: deps.provider, eventName: event.eventName }, "event not handled");
      return { duplicate: false, outcome: "ignored" };
  }
}

function eventKey(provider: string, providerOrderId: string, eventName: string): string {
  return `${provider}:${providerOrderId}:${eventName}`;
}

type CreatedEvent = Extract<PaymentEvent, { kind: "order_created" }>;
type RefundedEvent = Extract<PaymentEvent, { kind: "order_refunded" }>;

async function handleOrderCreated(deps: FulfillmentDeps, event: CreatedEvent): Promise<FulfillmentResult> {
  const { db, provider, log } = deps;
  const key = eventKey(provider, event.providerOrderId, event.eventName);

  if (event.status !== "paid") {
    // Not recorded: the event key must stay free for the same order's later `paid` delivery.
    log.info({ event: "webhook.ignored", provider, eventName: event.eventName, reason: "not_paid" }, "unpaid order ignored");
    return { duplicate: false, outcome: "ignored" };
  }

  const recorded = await db.transaction().execute(async (trx) => {
    const inserted = await trx
      .insertInto("webhook_events")
      .values({ provider, event_key: key, event_name: event.eventName, outcome: "ignored" })
      .onConflict((oc) => oc.column("event_key").doNothing())
      .returning("id")
      .executeTakeFirst();
    if (!inserted) {
      return { duplicate: true as const };
    }
    const setOutcome = (outcome: WebhookOutcome) =>
      trx.updateTable("webhook_events").set({ outcome }).where("id", "=", inserted.id).execute();

    // Row locks on the intent and then the account serialize grants that could collide
    // (two orders for one intent, or two intents for one account and product).
    const intent =
      event.intentId !== undefined && UUID.test(event.intentId)
        ? await trx
            .selectFrom("checkout_intents")
            .select(["id", "account_id", "product_id"])
            .where("id", "=", event.intentId)
            .forUpdate()
            .executeTakeFirst()
        : undefined;
    const product = await trx
      .selectFrom("products")
      .select(["id"])
      .where("provider_variant_id", "=", event.variantId)
      .executeTakeFirst();
    if (intent) {
      await trx.selectFrom("accounts").select("id").where("id", "=", intent.account_id).forUpdate().executeTakeFirst();
    }

    // An expired intent still grants: the customer has already paid. Only unknown or mismatched ones are held.
    let reviewReason: string | undefined = !intent
      ? "unknown_intent"
      : !product
        ? "unknown_product"
        : product.id !== intent.product_id
          ? "product_mismatch"
          : undefined;
    if (reviewReason === undefined && intent && product) {
      const intentUsed = await trx.selectFrom("orders").select("id").where("intent_id", "=", intent.id).executeTakeFirst();
      // Owned means granted and not revoked; a re-purchase after a refund is allowed.
      const owned = await trx
        .selectFrom("entitlements")
        .select("id")
        .where("account_id", "=", intent.account_id)
        .where("product_id", "=", product.id)
        .where("status", "in", ["pending_license", "active"])
        .executeTakeFirst();
      reviewReason = intentUsed ? "intent_already_used" : owned ? "already_owned" : undefined;
    }

    if (reviewReason !== undefined || !intent || !product) {
      const order = await trx
        .insertInto("orders")
        .values({
          provider,
          provider_order_id: event.providerOrderId,
          provider_variant_id: event.variantId,
          intent_id: intent?.id ?? null,
          account_id: intent?.account_id ?? null,
          status: "needs_review",
        })
        .onConflict((oc) => oc.columns(["provider", "provider_order_id"]).doNothing())
        .returning("id")
        .executeTakeFirst();
      await recordAudit(trx, {
        kind: "order.needs_review",
        accountId: intent?.account_id ?? null,
        orderId: order?.id ?? null,
        details: { providerOrderId: event.providerOrderId, reason: reviewReason ?? "unknown" },
      });
      await setOutcome("needs_review");
      return { duplicate: false as const, outcome: "needs_review" as const, orderId: undefined };
    }

    const order = await trx
      .insertInto("orders")
      .values({
        provider,
        provider_order_id: event.providerOrderId,
        provider_variant_id: event.variantId,
        intent_id: intent.id,
        account_id: intent.account_id,
        status: "paid",
      })
      .onConflict((oc) => oc.columns(["provider", "provider_order_id"]).doNothing())
      .returning("id")
      .executeTakeFirst();
    if (!order) {
      // The order exists from another event; finish whatever it left pending.
      await setOutcome("ignored");
      return { duplicate: true as const };
    }
    const entitlement = await trx
      .insertInto("entitlements")
      .values({ account_id: intent.account_id, order_id: order.id, product_id: product.id })
      .onConflict((oc) => oc.columns(["order_id", "product_id"]).doNothing())
      .returning("id")
      .executeTakeFirst();
    await recordAudit(trx, {
      kind: "order.granted",
      accountId: intent.account_id,
      orderId: order.id,
      entitlementId: entitlement?.id ?? null,
      details: { providerOrderId: event.providerOrderId },
    });
    await setOutcome("granted");
    return { duplicate: false as const, outcome: "granted" as const, orderId: order.id };
  });

  if (recorded.duplicate) {
    log.info({ event: "webhook.duplicate", provider, eventName: event.eventName }, "duplicate event");
    const orderId = await findOrderId(deps, event.providerOrderId);
    if (orderId) await provisionPending(deps, orderId);
    return { duplicate: true, outcome: "duplicate" };
  }
  if (recorded.outcome === "needs_review") {
    log.warn({ event: "webhook.needs_review", provider, eventName: event.eventName }, "order held for review");
  }
  if (recorded.orderId) {
    await provisionPending(deps, recorded.orderId);
  }
  return { duplicate: false, outcome: recorded.outcome };
}

async function handleOrderRefunded(deps: FulfillmentDeps, event: RefundedEvent): Promise<FulfillmentResult> {
  const { db, provider, log } = deps;
  const key = eventKey(provider, event.providerOrderId, event.eventName);

  const recorded = await db.transaction().execute(async (trx) => {
    const inserted = await trx
      .insertInto("webhook_events")
      .values({ provider, event_key: key, event_name: event.eventName, outcome: "ignored" })
      .onConflict((oc) => oc.column("event_key").doNothing())
      .returning("id")
      .executeTakeFirst();
    if (!inserted) {
      return { duplicate: true as const };
    }
    const setOutcome = (outcome: WebhookOutcome) =>
      trx.updateTable("webhook_events").set({ outcome }).where("id", "=", inserted.id).execute();

    const order = await trx
      .selectFrom("orders")
      .select(["id", "account_id", "status"])
      .where("provider", "=", provider)
      .where("provider_order_id", "=", event.providerOrderId)
      .forUpdate()
      .executeTakeFirst();
    if (!order) {
      // Refund arrived before the order: roll back the event row so the provider's retry is processed.
      throw new RetryLater("refund_for_unknown_order");
    }

    if (event.status !== "refunded") {
      // Partial refunds keep ownership; a person decides.
      await recordAudit(trx, {
        kind: "order.needs_review",
        accountId: order.account_id,
        orderId: order.id,
        details: { providerOrderId: event.providerOrderId, reason: "partial_refund" },
      });
      await setOutcome("needs_review");
      return { duplicate: false as const, outcome: "needs_review" as const, orderId: order.id };
    }

    const now = new Date();
    await trx.updateTable("orders").set({ status: "refunded", updated_at: now }).where("id", "=", order.id).execute();
    const revoked = await trx
      .updateTable("entitlements")
      .set({ status: "revoked", updated_at: now })
      .where("order_id", "=", order.id)
      .where("status", "!=", "revoked")
      .returning(["id", "account_id"])
      .execute();
    for (const row of revoked) {
      await recordAudit(trx, { kind: "entitlement.revoked", accountId: row.account_id, orderId: order.id, entitlementId: row.id });
    }
    await recordAudit(trx, {
      kind: "order.refunded",
      accountId: order.account_id,
      orderId: order.id,
      details: { providerOrderId: event.providerOrderId },
    });
    await setOutcome("revoked");
    return { duplicate: false as const, outcome: "revoked" as const, orderId: order.id };
  });

  if (recorded.duplicate) {
    log.info({ event: "webhook.duplicate", provider, eventName: event.eventName }, "duplicate event");
    const orderId = await findOrderId(deps, event.providerOrderId);
    if (orderId) await suspendRevoked(deps, orderId);
    return { duplicate: true, outcome: "duplicate" };
  }
  log.info({ event: "purchase.refunded", provider, orderId: recorded.orderId }, "order refunded");
  await suspendRevoked(deps, recorded.orderId);
  return { duplicate: false, outcome: recorded.outcome };
}

async function findOrderId(deps: FulfillmentDeps, providerOrderId: string): Promise<string | undefined> {
  const row = await deps.db
    .selectFrom("orders")
    .select("id")
    .where("provider", "=", deps.provider)
    .where("provider_order_id", "=", providerOrderId)
    .executeTakeFirst();
  return row?.id;
}

/** Creates (or adopts) the Keygen license for every pending entitlement of an order. */
export async function provisionPending(deps: FulfillmentDeps, orderId: string): Promise<void> {
  const pending = await deps.db
    .selectFrom("entitlements")
    .select("id")
    .where("order_id", "=", orderId)
    .where("status", "=", "pending_license")
    .execute();
  for (const { id } of pending) {
    await provisionEntitlement(deps, id);
  }
}

async function provisionEntitlement(deps: FulfillmentDeps, entitlementId: string): Promise<void> {
  const { db, licenses, log } = deps;
  try {
    await db.transaction().execute(async (trx) => {
      // The row lock serializes concurrent deliveries; the loser sees `active` and stops.
      const ent = await trx
        .selectFrom("entitlements")
        .select(["id", "status", "product_id", "account_id", "order_id"])
        .where("id", "=", entitlementId)
        .forUpdate()
        .executeTakeFirst();
      if (ent?.status !== "pending_license") return;
      const product = await trx
        .selectFrom("products")
        .select("keygen_policy_id")
        .where("id", "=", ent.product_id)
        .executeTakeFirstOrThrow();

      const existing = await licenses.findLicenseByEntitlement({ entitlementId: ent.id, policyId: product.keygen_policy_id });
      const licenseId = existing ?? (await licenses.createLicense({ policyId: product.keygen_policy_id, entitlementId: ent.id }));
      await trx
        .updateTable("entitlements")
        .set({ keygen_license_id: licenseId, status: "active", updated_at: new Date() })
        .where("id", "=", ent.id)
        .execute();
      await recordAudit(trx, {
        kind: "entitlement.license_provisioned",
        accountId: ent.account_id,
        orderId: ent.order_id,
        entitlementId: ent.id,
        details: { licenseId, adopted: existing ? "true" : "false" },
      });
      log.info({ event: "license.provisioned", entitlementId: ent.id, licenseId }, "license provisioned");
    });
  } catch (error) {
    log.error({ event: "license.provision_failed", entitlementId, err: error }, "license provisioning failed");
    throw new RetryLater("license_provision_failed");
  }
}

/** Suspends the Keygen license of every revoked entitlement of an order not yet suspended. */
export async function suspendRevoked(deps: FulfillmentDeps, orderId: string): Promise<void> {
  const rows = await deps.db
    .selectFrom("entitlements")
    .select("id")
    .where("order_id", "=", orderId)
    .where("status", "=", "revoked")
    .where("license_suspended_at", "is", null)
    .execute();
  for (const { id } of rows) {
    await suspendEntitlement(deps, id);
  }
}

async function suspendEntitlement(deps: FulfillmentDeps, entitlementId: string): Promise<void> {
  const { db, licenses, log } = deps;
  try {
    await db.transaction().execute(async (trx) => {
      const ent = await trx
        .selectFrom("entitlements")
        .select(["id", "status", "keygen_license_id", "license_suspended_at", "account_id", "order_id", "product_id"])
        .where("id", "=", entitlementId)
        .forUpdate()
        .executeTakeFirst();
      if (ent?.status !== "revoked" || ent.license_suspended_at !== null) return;
      // A crash between license creation and our update can leave a license we never recorded.
      let licenseId = ent.keygen_license_id;
      if (licenseId === null) {
        const product = await trx
          .selectFrom("products")
          .select("keygen_policy_id")
          .where("id", "=", ent.product_id)
          .executeTakeFirstOrThrow();
        licenseId = await licenses.findLicenseByEntitlement({ entitlementId: ent.id, policyId: product.keygen_policy_id });
      }
      if (licenseId) {
        await licenses.suspendLicense(licenseId);
      }
      await trx
        .updateTable("entitlements")
        .set({ keygen_license_id: licenseId, license_suspended_at: new Date(), updated_at: new Date() })
        .where("id", "=", ent.id)
        .execute();
      if (licenseId) {
        await recordAudit(trx, {
          kind: "entitlement.license_suspended",
          accountId: ent.account_id,
          orderId: ent.order_id,
          entitlementId: ent.id,
          details: { licenseId },
        });
        log.info({ event: "license.suspended", entitlementId: ent.id, licenseId }, "license suspended");
      }
    });
  } catch (error) {
    log.error({ event: "license.suspend_failed", entitlementId, err: error }, "license suspension failed");
    throw new RetryLater("license_suspend_failed");
  }
}
