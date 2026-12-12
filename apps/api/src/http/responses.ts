import { PROBLEM_CONTENT_TYPE, ProblemSchema } from "./problem.js";

const problem = (description: string) => ({
  description,
  content: { [PROBLEM_CONTENT_TYPE]: { schema: ProblemSchema } },
});

/** Problem responses shared by routes, for the OpenAPI document. */
export const problemResponses = {
  unauthorized: { 401: problem("Missing, expired or invalid access token.") },
  tooLarge: { 413: problem("Request body larger than the route's cap.") },
  rateLimited: {
    429: {
      ...problem("Rate limit exceeded. Retry after the number of seconds in Retry-After."),
      headers: { "Retry-After": { description: "Seconds until the window resets.", schema: { type: "integer" as const } } },
    },
  },
  serverError: { 500: problem("Unexpected server error. The body never contains internal details.") },
  unavailable: { 503: problem("A dependency is unavailable.") },
};
