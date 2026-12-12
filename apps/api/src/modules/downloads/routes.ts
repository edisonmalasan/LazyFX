import { createRoute, z, type OpenAPIHono } from "@hono/zod-openapi";
import type { MiddlewareHandler } from "hono";
import { PROBLEM_CONTENT_TYPE, ProblemSchema } from "../../http/problem.js";
import { problemResponses } from "../../http/responses.js";
import type { AppDeps, AppEnv } from "../../types.js";
import { issueDownload, PLATFORMS } from "./downloads.js";
import type { DownloadStorage } from "./storage.js";

const problem = (description: string) => ({ description, content: { [PROBLEM_CONTENT_TYPE]: { schema: ProblemSchema } } });

const IdParams = z.object({
  id: z.uuid().openapi({ param: { name: "id", in: "path" }, description: "Ownership (entitlement) ID." }),
});

const PlatformSchema = z.enum(PLATFORMS).openapi({ description: "Installer platform.", example: "windows-x64" });

const DownloadRequestSchema = z.object({ platform: PlatformSchema }).strict().openapi("DownloadRequest");

const DownloadSchema = z
  .object({
    url: z.url().openapi({ description: "Signed GET URL for the installer. Single file, no credentials needed, valid until `expiresAt`." }),
    expiresAt: z.iso.datetime().openapi({ description: "When the URL stops working (at most 5 minutes after issue)." }),
    sha256: z.string().regex(/^[0-9a-f]{64}$/).openapi({ description: "SHA-256 (hex) of the file. Check it after download." }),
    version: z.string().openapi({ example: "1.0.0" }),
    platform: PlatformSchema,
  })
  .openapi("Download");

export interface DownloadRouteDeps {
  deps: AppDeps;
  storage: DownloadStorage;
  /** Per-IP limit before the token check. */
  ipLimit: MiddlewareHandler<AppEnv>;
  auth: MiddlewareHandler<AppEnv>;
  /** Per-account limit for download links. */
  downloadLimit: MiddlewareHandler<AppEnv>;
}

export function registerDownloadRoutes(app: OpenAPIHono<AppEnv>, r: DownloadRouteDeps): void {
  const { deps } = r;

  const route = createRoute({
    method: "post",
    path: "/v1/entitlements/{id}/downloads",
    tags: ["Downloads"],
    summary: "Get a download link",
    description:
      "Returns a short-lived signed link to the latest published release of an owned product for one platform, " +
      "with its SHA-256. The link expires after `DOWNLOAD_URL_TTL_SECONDS` (300 at most).",
    security: [{ bearerAuth: [] }],
    middleware: [r.ipLimit, r.auth, r.downloadLimit] as const,
    request: { params: IdParams, body: { required: true, content: { "application/json": { schema: DownloadRequestSchema } } } },
    responses: {
      200: { description: "Signed download link.", content: { "application/json": { schema: DownloadSchema } } },
      ...problemResponses.unauthorized,
      403: problem("The ownership was revoked."),
      404: problem("No owned product with that ID (also for another account's ID), or no published release for the platform."),
      ...problemResponses.tooLarge,
      422: problem("The ID or request body failed validation (for example an unknown platform)."),
      ...problemResponses.rateLimited,
      ...problemResponses.serverError,
    },
  });

  app.openapi(route, async (c) => {
    const { id } = c.req.valid("param");
    const { platform } = c.req.valid("json");
    const issued = await issueDownload(
      { db: deps.db, storage: r.storage, log: c.var.log, ttlSeconds: deps.config.DOWNLOAD_URL_TTL_SECONDS, clock: deps.clock },
      c.var.account.id,
      id,
      platform,
    );
    return c.json(
      { url: issued.url, expiresAt: issued.expiresAt.toISOString(), sha256: issued.sha256, version: issued.version, platform: issued.platform },
      200,
    );
  });
}
