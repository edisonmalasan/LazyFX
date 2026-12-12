import { createRoute, z, type OpenAPIHono } from "@hono/zod-openapi";
import { sql } from "kysely";
import { ApiError } from "../../http/problem.js";
import { problemResponses } from "../../http/responses.js";
import type { AppDeps, AppEnv } from "../../types.js";
import type { MiddlewareHandler } from "hono";

const HealthSchema = z.object({ status: z.literal("ok") }).openapi("Health");

export function registerHealthRoutes(app: OpenAPIHono<AppEnv>, deps: AppDeps, limit: MiddlewareHandler<AppEnv>): void {
  const route = createRoute({
    method: "get",
    path: "/v1/health",
    tags: ["System"],
    summary: "Service health",
    description: "Returns ok when the service and its database answer. Reveals no internals.",
    middleware: [limit] as const,
    responses: {
      200: { description: "Healthy.", content: { "application/json": { schema: HealthSchema } } },
      ...problemResponses.rateLimited,
      ...problemResponses.serverError,
      ...problemResponses.unavailable,
    },
  });

  app.openapi(route, async (c) => {
    try {
      await sql`select 1`.execute(deps.db);
    } catch (error) {
      c.var.log.error({ event: "health.db_unavailable", err: error }, "database check failed");
      throw new ApiError(503);
    }
    return c.json({ status: "ok" as const }, 200);
  });
}
