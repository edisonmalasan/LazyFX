import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/**
 * Signs short-lived download links. The API talks to storage through this interface so tests can
 * inject a fake. Presigning is a local computation: it makes no network call.
 */
export interface DownloadStorage {
  /** A GET URL for `key` that expires `expiresInSeconds` after `signedAt` and downloads as `filename`. */
  presignGet(input: { key: string; filename: string; expiresInSeconds: number; signedAt: Date }): Promise<string>;
}

export interface S3StorageOptions {
  endpoint: string;
  region: string;
  bucket: string;
  /** Read-only key in production; never logged. */
  accessKeyId: string;
  secretAccessKey: string;
}

/** S3-compatible storage (Cloudflare R2 in production, MinIO locally), path-style addressing. */
export class S3DownloadStorage implements DownloadStorage {
  readonly #client: S3Client;
  readonly #bucket: string;

  constructor(options: S3StorageOptions) {
    this.#bucket = options.bucket;
    this.#client = new S3Client({
      endpoint: options.endpoint,
      region: options.region,
      forcePathStyle: true,
      credentials: { accessKeyId: options.accessKeyId, secretAccessKey: options.secretAccessKey },
    });
  }

  presignGet(input: { key: string; filename: string; expiresInSeconds: number; signedAt: Date }): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.#bucket,
      Key: input.key,
      ResponseContentDisposition: contentDisposition(input.filename),
    });
    return getSignedUrl(this.#client, command, { expiresIn: input.expiresInSeconds, signingDate: input.signedAt });
  }
}

/** `attachment` with a plain ASCII filename; anything else is replaced so the header stays well-formed. */
export function contentDisposition(filename: string): string {
  const safe = filename.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 200) || "download";
  return `attachment; filename="${safe}"`;
}
