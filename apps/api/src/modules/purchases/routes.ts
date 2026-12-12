import { createRoute, z, type OpenAPIHono } from "@hono/zod-openapi";
import type { MiddlewareHandler } from "hono";
import { ApiError, PROBLEM_CONTENT_TYPE, ProblemSchema } from "../../http/problem.js";
import { problemResponses } from "../../http/responses.js";
import type { LicenseService } from "../licensing/keygen.js";
import type { PaymentProvider } from "../payments/provider.js";
import type { AppDeps, AppEnv } from "../../types.js";
import { applyPaymentEvent, RetryLater } from "./fulfillment.js";

export const WEBHOOK_PATH = "/v1/webhooks/payments";

const problem = (description: string) => ({ description, content: { [PROBLEM_CONTENT_TYPE]: { schema: ProblemSchema } } });

const CheckoutRequestSchema = z
  .object({
    productSlug: z
      .string()
      .regex(/^[a-z0-9][a-z0-9-]{0,62}$/)
      .openapi({ description: "Slug of an active product.", example: "sample-plugin" }),
  })
  .strict()
  .openapi("CheckoutRequest");

const CheckoutSchema = z
  .object({
    intentId: z.uuid().openapi({ description: "Checkout intent ID. The checkout URL carries only this ID." }),
    checkoutUrl: z.url().openapi({ description: "Hosted checkout page of the payment provider." }),
    expiresAt: z.iso.datetime().openapi({ description: "When the intent stops being offered. A payment made later is still honored." }),
  })
  .openapi("Checkout");

const WebhookAckSchema = z.object({ received: z.literal(true) }).openapi("WebhookAck");

export interface PurchaseRouteDeps {
  deps: AppDeps;
  provider: PaymentProvider;
  licenses: LicenseService;
  /** Per-IP limit before the token check, as on /v1/me. */
  ipLimit: MiddlewareHandler<AppEnv>;
  auth: MiddlewareHandler<AppEnv>;
  checkoutLimit: MiddlewareHandler<AppEnv>;
  webhookLimit: MiddlewareHandler<AppEnv>;
}

export function registerPurchaseRoutes(app: OpenAPIHono<AppEnv>, r: PurchaseRouteDeps): void {
  const { deps, provider, licenses } = r;

  const checkoutRoute = createRoute({
    method: "post",
    path: "/v1/checkouts",
    tags: ["Purchases"],
    summary: "Start a checkout",
    description:
      "Records a checkout intent for the caller's account and returns the provider's checkout URL. " +
      "The URL carries only the intent ID; ownership is granted only by a verified payment webhook.",
    security: [{ bearerAuth: [] }],
    middleware: [r.ipLimit, r.auth, r.checkoutLimit] as const,
    request: { body: { required: true, content: { "application/json": { schema: CheckoutRequestSchema } } } },
    responses: {
      201: { description: "Checkout intent created.", content: { "application/json": { schema: CheckoutSchema } } },
      ...problemResponses.unauthorized,
      404: problem("No active product with that slug."),
      ...problemResponses.tooLarge,
      422: problem("The request body failed validation."),
      ...problemResponses.rateLimited,
      ...problemResponses.serverError,
    },
  });

  app.openapi(checkoutRoute, async (c) => {
    const { productSlug } = c.req.valid("json");
    const account = c.var.account;
    const product = await deps.db
      .selectFrom("products")
      .select(["id", "provider_variant_id"])
      .where("slug", "=", productSlug)
      .where("status", "=", "active")
      .executeTakeFirst();
    if (!product) {
      throw new ApiError(404, { detail: "No active product with that slug." });
    }
    const expiresAt = new Date(deps.clock().getTime() + deps.config.CHECKOUT_INTENT_TTL_HOURS * 3600_000);
    const intent = await deps.db
      .insertInto("checkout_intents")
      .values({ account_id: account.id, product_id: product.id, expires_at: expiresAt })
      .returning(["id", "expires_at"])
      .executeTakeFirstOrThrow();
    c.var.log.info({ event: "checkout.created", intentId: intent.id, productId: product.id }, "checkout intent created");
    const checkoutUrl = provider.buildCheckoutUrl({ id: intent.id }, { providerVariantId: product.provider_variant_id });
    return c.json({ intentId: intent.id, checkoutUrl, expiresAt: intent.expires_at.toISOString() }, 201);
  });

  const webhookRoute = createRoute({
    method: "post",
    path: WEBHOOK_PATH,
    tags: ["Purchases"],
    summary: "Payment provider webhook",
    description:
      "Called by the payment provider, not by clients. The raw body is capped at 256 KB and its " +
      "`X-Signature` (hex HMAC-SHA256 of the raw body) is checked before the body is parsed. " +
      "Handled: `order_created` with status `paid` (grants ownership and provisions a license) and " +
      "`order_refunded` (revokes ownership and suspends the license). Redelivered events are acknowledged " +
      "without repeating their effects. Other events, unpaid orders and, in production, test-mode events are acknowledged and ignored.",
    middleware: [r.webhookLimit] as const,
    parameters: [
      {
        name: "X-Signature",
        in: "header",
        required: true,
        description: "Lowercase hex HMAC-SHA256 of the raw request body, keyed with the webhook secret.",
        schema: { type: "string", pattern: "^[0-9a-f]{64}$" },
      },
    ],
    responses: {
      200: { description: "Event accepted, already processed, ignored, or held for review.", content: { "application/json": { schema: WebhookAckSchema } } },
      401: problem("Missing or invalid signature. Nothing was changed."),
      ...problemResponses.tooLarge,
      422: problem("Signed body is not a valid event. Nothing was changed."),
      ...problemResponses.rateLimited,
      ...problemResponses.serverError,
      503: problem("Temporary failure (for example the license service). The provider should retry."),
    },
  });

  app.openapi(webhookRoute, async (c) => {
    const log = c.var.log;
    // Raw bytes first: the signature covers the exact body, so nothing may parse or re-serialize it before the check.
    const raw = new Uint8Array(await c.req.arrayBuffer());
    if (!provider.verifySignature(raw, c.req.raw.headers)) {
      log.warn({ event: "webhook.rejected", provider: provider.name, reason: "bad_signature" }, "webhook rejected");
      throw new ApiError(401, { detail: "Invalid signature." });
    }
    const parsed = provider.parseEvent(raw);
    if (!parsed.ok) {
      log.warn({ event: "webhook.rejected", provider: provider.name, reason: "invalid_payload" }, "webhook rejected");
      throw new ApiError(422, { detail: "The event payload is not valid." });
    }
    if (parsed.event.testMode && deps.config.NODE_ENV === "production") {
      // Sandbox purchases never grant or revoke anything in production. Acknowledge so the provider stops retrying.
      log.warn({ event: "webhook.test_mode_ignored", provider: provider.name, eventName: parsed.event.eventName }, "test-mode event ignored");
      return c.json({ received: true as const }, 200);
    }
    try {
      await applyPaymentEvent({ db: deps.db, licenses, log, provider: provider.name }, parsed.event);
    } catch (error) {
      if (error instanceof RetryLater) {
        log.warn({ event: "webhook.retry_later", provider: provider.name, reason: error.reason }, "webhook deferred");
        throw new ApiError(503);
      }
      throw error;
    }
    return c.json({ received: true as const }, 200);
  });
}
