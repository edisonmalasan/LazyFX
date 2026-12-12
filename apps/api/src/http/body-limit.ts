import type { MiddlewareHandler } from "hono";
import { problemResponse } from "./problem.js";
import type { AppEnv } from "../types.js";

const DIGITS = /^\d+$/;

/**
 * Caps request bodies before any handler or validator reads them.
 * - A Content-Length that is not a plain decimal number is rejected with 400.
 * - A declared length over the cap is rejected with 413 without reading the body.
 * - The body is always counted while it streams in (whatever the headers say) and cut off at the cap.
 * `overrides` maps an exact request path to a different cap (e.g. 256 KB for a webhook route).
 */
export function bodyLimits(defaultMax: number, overrides: Readonly<Record<string, number>> = {}): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const max = overrides[c.req.path] ?? defaultMax;
    const declared = c.req.header("Content-Length");
    if (declared !== undefined) {
      if (!DIGITS.test(declared.trim())) {
        return problemResponse(c, 400, { detail: "Invalid Content-Length." });
      }
      if (Number(declared) > max) {
        return problemResponse(c, 413);
      }
    }
    const body = c.req.raw.body;
    if (!body) {
      return next();
    }
    const reader = (body as ReadableStream<Uint8Array>).getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      let result: Awaited<ReturnType<typeof reader.read>>;
      try {
        result = await reader.read();
      } catch {
        // The client aborted or the stream broke mid-body. A client problem, not a server error.
        c.var.log.info({ event: "http.body_aborted" }, "request body ended early");
        return problemResponse(c, 400, { detail: "Request body could not be read." });
      }
      const { done, value } = result;
      if (done) break;
      size += value.byteLength;
      if (size > max) {
        await reader.cancel().catch(() => undefined);
        return problemResponse(c, 413);
      }
      chunks.push(value);
    }
    const buffer = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      buffer.set(chunk, offset);
      offset += chunk.byteLength;
    }
    c.req.raw = new Request(c.req.raw, { body: buffer });
    return next();
  };
}
