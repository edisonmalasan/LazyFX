import { describe, expect, it } from "vitest";
import { ConfigError, loadConfig } from "../../src/config.js";

const valid = {
  DATABASE_URL: "postgres://fake:fake-password-value@127.0.0.1:5432/lazyfx",
  AUTH_ISSUER: "https://auth.test.invalid",
  AUTH_AUDIENCE: "lazyfx-api",
  AUTH_JWKS_URL: "https://auth.test.invalid/jwks",
  PAYMENT_WEBHOOK_SECRET: "fake-webhook-secret-0000",
  PAYMENT_CHECKOUT_BASE_URL: "https://checkout.test.invalid/buy",
  KEYGEN_URL: "https://keygen.test.invalid",
  KEYGEN_ACCOUNT_ID: "fake-account",
  KEYGEN_PRODUCT_TOKEN: "fake-product-token-0000",
  FINGERPRINT_PEPPER: "fake-fingerprint-pepper-0000000000000",
  S3_ENDPOINT: "https://storage.test.invalid",
  S3_BUCKET: "fake-downloads",
  S3_ACCESS_KEY_ID: "fake-access-key-id",
  S3_SECRET_ACCESS_KEY: "fake-secret-access-key",
};

describe("config", () => {
  it("applies defaults", () => {
    const config = loadConfig({ ...valid, CORS_ORIGINS: "https://a.test.invalid, https://b.test.invalid" });
    expect(config.PORT).toBe(8787);
    expect(config.BODY_LIMIT_BYTES).toBe(32 * 1024);
    expect(config.CORS_ORIGINS).toEqual(["https://a.test.invalid", "https://b.test.invalid"]);
  });

  it("applies device defaults and bounds", () => {
    const config = loadConfig(valid);
    expect(config.TRANSFER_LIMIT_COUNT).toBe(2);
    expect(config.TRANSFER_LIMIT_WINDOW_DAYS).toBe(30);
    expect(config.OFFLINE_FILE_TTL_DAYS).toBe(30);
    expect(config.RATE_LIMIT_DEVICE_MAX).toBe(10);
    expect(() => loadConfig({ ...valid, FINGERPRINT_PEPPER: "too-short" })).toThrow("FINGERPRINT_PEPPER is invalid");
    expect(() => loadConfig({ ...valid, OFFLINE_FILE_TTL_DAYS: "366" })).toThrow("OFFLINE_FILE_TTL_DAYS is invalid");
    expect(() => loadConfig({ ...valid, TRANSFER_LIMIT_COUNT: "0" })).toThrow("TRANSFER_LIMIT_COUNT is invalid");
  });

  it("names every missing variable", () => {
    expect(() => loadConfig({})).toThrow(ConfigError);
    try {
      loadConfig({});
    } catch (error) {
      const message = (error as Error).message;
      for (const name of [
        "DATABASE_URL",
        "AUTH_ISSUER",
        "AUTH_AUDIENCE",
        "AUTH_JWKS_URL",
        "PAYMENT_WEBHOOK_SECRET",
        "PAYMENT_CHECKOUT_BASE_URL",
        "KEYGEN_URL",
        "KEYGEN_ACCOUNT_ID",
        "KEYGEN_PRODUCT_TOKEN",
        "FINGERPRINT_PEPPER",
        "S3_ENDPOINT",
        "S3_BUCKET",
        "S3_ACCESS_KEY_ID",
        "S3_SECRET_ACCESS_KEY",
      ]) {
        expect(message).toContain(`${name} is required`);
      }
    }
  });

  it("defaults NODE_ENV to production and then requires https issuer and JWKS URLs", () => {
    const insecure = { ...valid, AUTH_ISSUER: "http://auth.test.invalid", AUTH_JWKS_URL: "http://auth.test.invalid/jwks" };
    expect(loadConfig(valid).NODE_ENV).toBe("production");
    expect(() => loadConfig(insecure)).toThrow(ConfigError);
    try {
      loadConfig(insecure);
    } catch (error) {
      expect((error as Error).message).toContain("AUTH_ISSUER is invalid (must be an https:// URL");
      expect((error as Error).message).toContain("AUTH_JWKS_URL is invalid (must be an https:// URL");
    }
    expect(() => loadConfig({ ...insecure, NODE_ENV: "production" })).toThrow(ConfigError);
    expect(loadConfig({ ...insecure, NODE_ENV: "development" }).AUTH_JWKS_URL).toBe("http://auth.test.invalid/jwks");
    expect(loadConfig({ ...insecure, NODE_ENV: "test" }).AUTH_ISSUER).toBe("http://auth.test.invalid");
  });

  it("requires https checkout and Keygen URLs outside development and test", () => {
    const insecure = { ...valid, PAYMENT_CHECKOUT_BASE_URL: "http://checkout.test.invalid/buy", KEYGEN_URL: "http://keygen.test.invalid" };
    try {
      loadConfig(insecure);
      expect.unreachable();
    } catch (error) {
      expect((error as Error).message).toContain("PAYMENT_CHECKOUT_BASE_URL is invalid (must be an https:// URL");
      expect((error as Error).message).toContain("KEYGEN_URL is invalid (must be an https:// URL");
    }
    expect(loadConfig({ ...insecure, NODE_ENV: "development" }).KEYGEN_URL).toBe("http://keygen.test.invalid");
  });

  it("caps the download link lifetime at 300 seconds", () => {
    expect(loadConfig(valid).DOWNLOAD_URL_TTL_SECONDS).toBe(300);
    expect(loadConfig({ ...valid, DOWNLOAD_URL_TTL_SECONDS: "120" }).DOWNLOAD_URL_TTL_SECONDS).toBe(120);
    expect(() => loadConfig({ ...valid, DOWNLOAD_URL_TTL_SECONDS: "301" })).toThrow("DOWNLOAD_URL_TTL_SECONDS is invalid");
    expect(() => loadConfig({ ...valid, DOWNLOAD_URL_TTL_SECONDS: "0" })).toThrow("DOWNLOAD_URL_TTL_SECONDS is invalid");
    expect(loadConfig(valid).S3_REGION).toBe("auto");
  });

  it("requires an https storage endpoint outside development and test", () => {
    const insecure = { ...valid, S3_ENDPOINT: "http://127.0.0.1:9000" };
    expect(() => loadConfig(insecure)).toThrow("S3_ENDPOINT is invalid (must be an https:// URL");
    expect(loadConfig({ ...insecure, NODE_ENV: "development" }).S3_ENDPOINT).toBe("http://127.0.0.1:9000");
  });

  it("never echoes invalid values", () => {
    const secretish = "not-a-url-but-a-secret-value-123";
    try {
      loadConfig({ ...valid, DATABASE_URL: secretish, AUTH_JWKS_URL: secretish, CORS_ORIGINS: `${secretish},*`, PORT: secretish });
      expect.unreachable();
    } catch (error) {
      const message = (error as Error).message;
      expect(message).toContain("DATABASE_URL is invalid");
      expect(message).toContain("AUTH_JWKS_URL is invalid");
      expect(message).toContain("CORS_ORIGINS is invalid");
      expect(message).toContain("PORT is invalid");
      expect(message).not.toContain(secretish);
    }
  });
});
