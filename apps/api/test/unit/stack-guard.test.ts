import { describe, expect, it } from "vitest";
import { localStackProblems } from "../../scripts/stack/lib.js";

const local = {
  NODE_ENV: "development",
  KEYGEN_URL: "http://127.0.0.1:3800",
  S3_ENDPOINT: "http://localhost:9000",
  DATABASE_URL: "postgres://lazyfx:fake-password-value@127.0.0.1:54320/lazyfx",
};

describe("stack scripts local-only guard", () => {
  it("accepts a local stack", () => {
    expect(localStackProblems(local)).toEqual([]);
  });

  it("refuses remote KEYGEN_URL, S3_ENDPOINT or DATABASE_URL hosts and names only the variable", () => {
    const secretish = "fake-password-value-remote";
    const problems = localStackProblems({
      ...local,
      KEYGEN_URL: "https://keygen.example.invalid",
      S3_ENDPOINT: "https://account.r2.example.invalid",
      DATABASE_URL: `postgres://u:${secretish}@db.example.invalid:5432/lazyfx`,
    });
    expect(problems).toEqual([
      "KEYGEN_URL must point at 127.0.0.1 or localhost",
      "S3_ENDPOINT must point at 127.0.0.1 or localhost",
      "DATABASE_URL must point at 127.0.0.1 or localhost",
    ]);
    expect(problems.join(" ")).not.toContain(secretish);
  });

  it("refuses missing or malformed URLs and look-alike hosts", () => {
    expect(localStackProblems({ ...local, KEYGEN_URL: undefined })).toEqual(["KEYGEN_URL must point at 127.0.0.1 or localhost"]);
    expect(localStackProblems({ ...local, S3_ENDPOINT: "not a url" })).toEqual(["S3_ENDPOINT must point at 127.0.0.1 or localhost"]);
    expect(localStackProblems({ ...local, KEYGEN_URL: "http://127.0.0.1.example.invalid" })).toHaveLength(1);
    expect(localStackProblems({ ...local, S3_ENDPOINT: "http://localhost.example.invalid:9000" })).toHaveLength(1);
  });

  it("refuses NODE_ENV=production even with local URLs", () => {
    expect(localStackProblems({ ...local, NODE_ENV: "production" })).toEqual([
      "NODE_ENV is production; the stack scripts run against the local stack only",
    ]);
  });
});
