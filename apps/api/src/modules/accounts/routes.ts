import { createRoute, z, type OpenAPIHono } from "@hono/zod-openapi";
import type { MiddlewareHandler } from "hono";
import { problemResponses } from "../../http/responses.js";
import type { AppEnv } from "../../types.js";

const MeSchema = z
  .object({
    id: z.uuid().openapi({ description: "LazyFX account ID." }),
    createdAt: z.iso.datetime().openapi({ description: "When the account was first seen." }),
  })
  .openapi("Me");

export function registerAccountRoutes(
  app: OpenAPIHono<AppEnv>,
  auth: MiddlewareHandler<AppEnv>,
  limit: MiddlewareHandler<AppEnv>,
): void {
  const route = createRoute({
    method: "get",
    path: "/v1/me",
    tags: ["Accounts"],
    summary: "Current account",
    description: "Returns the caller's account, creating it on the first authenticated call.",
    security: [{ bearerAuth: [] }],
    middleware: [auth, limit] as const,
    responses: {
      200: { description: "The caller's account.", content: { "application/json": { schema: MeSchema } } },
      ...problemResponses.unauthorized,
      ...problemResponses.rateLimited,
      ...problemResponses.serverError,
    },
  });

  app.openapi(route, (c) => {
    const account = c.var.account;
    return c.json({ id: account.id, createdAt: account.createdAt.toISOString() }, 200);
  });
}
