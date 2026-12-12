import { createRoute, z, type OpenAPIHono } from "@hono/zod-openapi";
import type { MiddlewareHandler } from "hono";
import { PROBLEM_CONTENT_TYPE, ProblemSchema } from "../../http/problem.js";
import { problemResponses } from "../../http/responses.js";
import type { LicenseService } from "../licensing/keygen.js";
import type { AppDeps, AppEnv } from "../../types.js";
import { activate, deactivate, issueMachineFile, listOwned, type DeviceDeps, type DeviceSummary } from "./devices.js";

const problem = (description: string) => ({ description, content: { [PROBLEM_CONTENT_TYPE]: { schema: ProblemSchema } } });

const FingerprintSchema = z
  .string()
  .regex(/^[A-Za-z0-9._:-]{16,128}$/)
  .openapi({
    description: "Stable machine fingerprint computed by the desktop app (16 to 128 of A-Z a-z 0-9 . _ : -). Stored only as a keyed hash.",
    example: "0f3c9a7e5b1d4c2a8e6f0b9d7c5a3e1f",
  });

const DeviceSchema = z
  .object({
    activatedAt: z.iso.datetime(),
    platform: z.string().openapi({ example: "windows-x64" }),
    name: z.string().openapi({ example: "Studio PC" }),
  })
  .openapi("Device");

const OwnedProductSchema = z
  .object({
    id: z.uuid().openapi({ description: "Ownership (entitlement) ID used by the device routes." }),
    status: z.enum(["active", "pending_license"]).openapi({ description: "`pending_license` while the license is being provisioned." }),
    product: z.object({ slug: z.string(), name: z.string() }),
    createdAt: z.iso.datetime(),
    device: DeviceSchema.nullable().openapi({ description: "The active device, or null if none. Fingerprints are never returned." }),
  })
  .openapi("OwnedProduct");

const OwnedProductListSchema = z.object({ data: z.array(OwnedProductSchema) }).openapi("OwnedProductList");

const IdParams = z.object({
  id: z.uuid().openapi({ param: { name: "id", in: "path" }, description: "Ownership (entitlement) ID." }),
});

const ActivationRequestSchema = z
  .object({
    fingerprint: FingerprintSchema,
    platform: z
      .string()
      .regex(/^[a-z0-9][a-z0-9._-]{0,31}$/)
      .openapi({ description: "Platform label, lowercase (for example `windows-x64`, `macos-arm64`).", example: "windows-x64" }),
    name: z
      .string()
      .regex(/^[\p{L}\p{N}][\p{L}\p{N} ._'()-]{0,63}$/u)
      .openapi({ description: "Device name shown to the customer (letters, digits, space and . _ ' ( ) -; up to 64).", example: "Studio PC" }),
  })
  .strict()
  .openapi("ActivationRequest");

const MachineFileRequestSchema = z.object({ fingerprint: FingerprintSchema }).strict().openapi("MachineFileRequest");

const MachineFileSchema = z
  .object({
    certificate: z.string().openapi({
      description:
        "Keygen machine file (`-----BEGIN MACHINE FILE-----`, Ed25519 signed, includes the license). The verifier must check the signature, expiry, fingerprint and the product or policy of the included license.",
    }),
    expiresAt: z.iso.datetime(),
  })
  .openapi("MachineFile");

const notOwned = { 404: problem("No owned product with that ID (also for another account's ID). Nothing was changed.") };
const invalid = { 422: problem("The ID or request body failed validation.") };
const unavailable = { 503: problem("The license service is unavailable. Nothing was changed; retry.") };

export interface DeviceRouteDeps {
  deps: AppDeps;
  licenses: LicenseService;
  /** Per-IP limit before the token check. */
  ipLimit: MiddlewareHandler<AppEnv>;
  auth: MiddlewareHandler<AppEnv>;
  /** Per-account limit for reads. */
  accountLimit: MiddlewareHandler<AppEnv>;
  /** Per-account limit for activation, deactivation and offline files. */
  deviceLimit: MiddlewareHandler<AppEnv>;
}

const device = (d: DeviceSummary) => ({ activatedAt: d.activatedAt.toISOString(), platform: d.platform, name: d.name });

export function registerDeviceRoutes(app: OpenAPIHono<AppEnv>, r: DeviceRouteDeps): void {
  const { deps } = r;
  const deviceDeps = (log: DeviceDeps["log"]): DeviceDeps => ({ db: deps.db, licenses: r.licenses, log, config: deps.config, clock: deps.clock });
  const security = [{ bearerAuth: [] }];

  const listRoute = createRoute({
    method: "get",
    path: "/v1/entitlements",
    tags: ["Devices"],
    summary: "List owned products",
    description: "The caller's own products (not revoked) with their active device, if any.",
    security,
    middleware: [r.ipLimit, r.auth, r.accountLimit] as const,
    responses: {
      200: { description: "Owned products.", content: { "application/json": { schema: OwnedProductListSchema } } },
      ...problemResponses.unauthorized,
      ...problemResponses.rateLimited,
      ...problemResponses.serverError,
    },
  });

  app.openapi(listRoute, async (c) => {
    const owned = await listOwned(deps.db, c.var.account.id);
    return c.json(
      {
        data: owned.map((o) => ({
          id: o.id,
          status: o.status,
          product: o.product,
          createdAt: o.createdAt.toISOString(),
          device: o.device ? device(o.device) : null,
        })),
      },
      200,
    );
  });

  const activateRoute = createRoute({
    method: "post",
    path: "/v1/entitlements/{id}/activation",
    tags: ["Devices"],
    summary: "Activate on this device",
    description:
      "Binds the license to one device. Repeating the call with the active device's fingerprint returns it (200). " +
      "A different fingerprint while a device is active returns 409; deactivate first to transfer.",
    security,
    middleware: [r.ipLimit, r.auth, r.deviceLimit] as const,
    request: { params: IdParams, body: { required: true, content: { "application/json": { schema: ActivationRequestSchema } } } },
    responses: {
      200: { description: "This device was already the active device.", content: { "application/json": { schema: DeviceSchema } } },
      201: { description: "Device activated.", content: { "application/json": { schema: DeviceSchema } } },
      ...problemResponses.unauthorized,
      403: problem("The ownership was revoked."),
      ...notOwned,
      409: problem("Another device is active, or the license is not provisioned yet."),
      ...problemResponses.tooLarge,
      ...invalid,
      ...problemResponses.rateLimited,
      ...problemResponses.serverError,
      ...unavailable,
    },
  });

  app.openapi(activateRoute, async (c) => {
    const { id } = c.req.valid("param");
    const body = c.req.valid("json");
    const result = await activate(deviceDeps(c.var.log), c.var.account.id, id, body);
    return result.created ? c.json(device(result.device), 201) : c.json(device(result.device), 200);
  });

  const deactivateRoute = createRoute({
    method: "delete",
    path: "/v1/entitlements/{id}/activation",
    tags: ["Devices"],
    summary: "Deactivate the active device (transfer)",
    description:
      "Removes the active device so another can be activated. Counts as a transfer: at most `TRANSFER_LIMIT_COUNT` per " +
      "rolling `TRANSFER_LIMIT_WINDOW_DAYS` days per owned product (2 per 30 days by default). At the limit the API returns 429 " +
      "with Retry-After (seconds until a transfer frees up) and removes nothing. Offline files already issued stay valid until they expire.",
    security,
    middleware: [r.ipLimit, r.auth, r.deviceLimit] as const,
    request: { params: IdParams },
    responses: {
      204: { description: "Device deactivated." },
      ...problemResponses.unauthorized,
      403: problem("The ownership was revoked. Nothing was changed."),
      ...notOwned,
      409: problem("No device is active."),
      ...invalid,
      429: {
        ...problem("Transfer limit or rate limit reached. Nothing was changed."),
        headers: { "Retry-After": { description: "Seconds until the call can succeed.", schema: { type: "integer" as const } } },
      },
      ...problemResponses.serverError,
      ...unavailable,
    },
  });

  app.openapi(deactivateRoute, async (c) => {
    const { id } = c.req.valid("param");
    await deactivate(deviceDeps(c.var.log), c.var.account.id, id);
    return c.body(null, 204);
  });

  const machineFileRoute = createRoute({
    method: "post",
    path: "/v1/entitlements/{id}/machine-file",
    tags: ["Devices"],
    summary: "Get an offline file for the active device",
    description:
      "Returns a signed machine file for the active device, valid for `OFFLINE_FILE_TTL_DAYS` days (30 by default). " +
      "The fingerprint must be the active device's.",
    security,
    middleware: [r.ipLimit, r.auth, r.deviceLimit] as const,
    request: { params: IdParams, body: { required: true, content: { "application/json": { schema: MachineFileRequestSchema } } } },
    responses: {
      200: { description: "Signed machine file.", content: { "application/json": { schema: MachineFileSchema } } },
      ...problemResponses.unauthorized,
      403: problem("The ownership was revoked, or the fingerprint is not the active device's."),
      ...notOwned,
      409: problem("No device is active, or the license is not provisioned yet."),
      ...problemResponses.tooLarge,
      ...invalid,
      ...problemResponses.rateLimited,
      ...problemResponses.serverError,
      ...unavailable,
    },
  });

  app.openapi(machineFileRoute, async (c) => {
    const { id } = c.req.valid("param");
    const { fingerprint } = c.req.valid("json");
    const file = await issueMachineFile(deviceDeps(c.var.log), c.var.account.id, id, fingerprint);
    return c.json({ certificate: file.certificate, expiresAt: file.expiresAt.toISOString() }, 200);
  });
}
