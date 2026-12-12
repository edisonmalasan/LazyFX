import type { MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";
import { problemResponse } from "./problem.js";
import type { AppEnv } from "../types.js";

/**
 * Caps request bodies before any handler or validator reads them. Content-Length is checked
 * first; streamed bodies are counted chunk by chunk and cut off at the cap.
 * `overrides` maps an exact request path to a different cap (e.g. 256 KB for a webhook route).
 */
export function bodyLimits(defaultMax: number, overrides: Readonly<Record<string, number>> = {}): MiddlewareHandler<AppEnv> {
  const onError: Parameters<typeof bodyLimit>[0]["onError"] = (c) => problemResponse(c, 413);
  const standard = bodyLimit({ maxSize: defaultMax, onError });
  const custom = new Map(Object.entries(overrides).map(([path, max]) => [path, bodyLimit({ maxSize: max, onError })]));
  return async (c, next) => {
    const limiter = custom.get(c.req.path) ?? standard;
    return limiter(c, next);
  };
}
