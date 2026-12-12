import type { Context } from "hono";
import { z } from "@hono/zod-openapi";

export const PROBLEM_CONTENT_TYPE = "application/problem+json";

/** RFC 9457 problem details as served by this API. */
export const ProblemSchema = z
  .object({
    type: z.string().openapi({ example: "about:blank" }),
    title: z.string().openapi({ example: "Unauthorized" }),
    status: z.number().int().openapi({ example: 401 }),
    detail: z.string().optional(),
    requestId: z.string().optional().openapi({ description: "Matches the X-Request-Id response header." }),
    errors: z
      .array(z.object({ path: z.string(), message: z.string() }))
      .optional()
      .openapi({ description: "Field errors for 422 responses." }),
  })
  .openapi("Problem");

export type Problem = z.infer<typeof ProblemSchema>;

const TITLES: Record<number, string> = {
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  405: "Method Not Allowed",
  409: "Conflict",
  413: "Content Too Large",
  415: "Unsupported Media Type",
  422: "Unprocessable Content",
  429: "Too Many Requests",
  500: "Internal Server Error",
  503: "Service Unavailable",
};

export function titleFor(status: number): string {
  return TITLES[status] ?? (status >= 500 ? "Internal Server Error" : "Bad Request");
}

export interface ProblemInit {
  detail?: string;
  errors?: Problem["errors"];
  headers?: Record<string, string>;
}

/** Error that renders as a problem response. `detail` must be safe for clients. */
export class ApiError extends Error {
  override readonly name = "ApiError";
  constructor(
    readonly status: number,
    readonly init: ProblemInit = {},
  ) {
    super(titleFor(status));
  }
}

export function problemResponse(c: Context, status: number, init: ProblemInit = {}): Response {
  const requestId = c.get("requestId") as string | undefined;
  const body: Problem = {
    type: "about:blank",
    title: titleFor(status),
    status,
    ...(init.detail ? { detail: init.detail } : {}),
    ...(requestId ? { requestId } : {}),
    ...(init.errors ? { errors: init.errors } : {}),
  };
  // Headers already set by earlier middleware are merged in by Hono when this response is applied.
  const headers = new Headers({ "Content-Type": PROBLEM_CONTENT_TYPE });
  for (const [name, value] of Object.entries(init.headers ?? {})) {
    headers.set(name, value);
  }
  return new Response(JSON.stringify(body), { status, headers });
}
