import { describe, expect, it } from "vitest";
import { contentDisposition, S3DownloadStorage } from "../../src/modules/downloads/storage.js";

describe("S3 download storage", () => {
  const storage = new S3DownloadStorage({
    endpoint: "http://127.0.0.1:9000",
    region: "us-east-1",
    bucket: "fake-downloads",
    accessKeyId: "fake-access-key-id",
    secretAccessKey: "fake-secret-access-key-not-real",
  });

  it("presigns a path-style GET with the TTL and an attachment disposition, without the secret", async () => {
    const url = new URL(
      await storage.presignGet({ key: "p/1.0.0/windows-x64/P-1.0.0.zip", filename: "P-1.0.0.zip", expiresInSeconds: 300, signedAt: new Date(Date.UTC(2026, 0, 2, 3, 4, 5)) }),
    );
    expect(url.origin).toBe("http://127.0.0.1:9000");
    expect(url.pathname).toBe("/fake-downloads/p/1.0.0/windows-x64/P-1.0.0.zip");
    expect(url.searchParams.get("X-Amz-Expires")).toBe("300");
    expect(url.searchParams.get("X-Amz-Date")).toBe("20260102T030405Z");
    expect(url.searchParams.get("X-Amz-Credential")).toMatch(/^fake-access-key-id\/20260102\/us-east-1\/s3\/aws4_request$/);
    expect(url.searchParams.get("response-content-disposition")).toBe('attachment; filename="P-1.0.0.zip"');
    expect(url.toString()).not.toContain("fake-secret-access-key-not-real");
  });

  it("keeps the disposition header well-formed for unusual names", () => {
    expect(contentDisposition('a"b\r\nc d.zip')).toBe('attachment; filename="a_b__c_d.zip"');
    expect(contentDisposition("")).toBe('attachment; filename="download"');
  });
});
