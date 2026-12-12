import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

/** Local JWKS endpoint that always fails with `status`. No external network. */
export async function startFailingJwksServer(status: number): Promise<{ url: string; close: () => Promise<void> }> {
  const server: Server = createServer((_req, res) => {
    res.writeHead(status, { "Content-Type": "text/plain" });
    res.end("fake upstream failure");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}/jwks`,
    close: () => new Promise<void>((resolve) => server.close(() => { resolve(); })),
  };
}

/** A loopback port with nothing listening on it. */
export const UNREACHABLE_JWKS_URL = "http://127.0.0.1:1/jwks";
