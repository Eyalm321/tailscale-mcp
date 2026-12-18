import { describe, expect, test } from "bun:test";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createHttpShutdown } from "../../mcp/transports/http.js";
import type { AppLogger } from "../../observability/logger.js";

function testLogger(): AppLogger & { closed: boolean; errors: string[] } {
  const logger = {
    closed: false,
    errors: [] as string[],
    debug: () => {},
    info: () => {},
    warn: () => {},
    error: (message: string) => {
      logger.errors.push(message);
    },
    close: async () => {
      logger.closed = true;
    },
  };
  return logger as unknown as AppLogger & { closed: boolean; errors: string[] };
}

async function listen(server: Server): Promise<string> {
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  const { port } = server.address() as AddressInfo;
  return `http://127.0.0.1:${port}`;
}

describe("HTTP transport shutdown", () => {
  test("stops listening, flushes the logger and exits 0", async () => {
    const server = createServer((_req, res) => res.end("ok"));
    const url = await listen(server);
    // A finished keep-alive request leaves an idle connection behind.
    expect(await (await fetch(url)).text()).toBe("ok");

    const logger = testLogger();
    const codes: number[] = [];
    const shutdown = createHttpShutdown({
      server,
      logger,
      exit: (code) => codes.push(code),
    });

    await shutdown("SIGTERM");

    expect(server.listening).toBe(false);
    expect(logger.closed).toBe(true);
    expect(codes).toEqual([0]);
  });

  test("a second signal exits 1 at once", async () => {
    // The handler never answers, so the first shutdown cannot finish.
    const server = createServer(() => {});
    const url = await listen(server);
    const request = new AbortController();
    const pending = fetch(url, { signal: request.signal }).catch(
      () => undefined,
    );
    await new Promise((resolve) => setTimeout(resolve, 50));

    const logger = testLogger();
    const codes: number[] = [];
    const shutdown = createHttpShutdown({
      server,
      logger,
      timeoutMs: 10_000,
      exit: (code) => codes.push(code),
    });

    void shutdown("SIGTERM");
    await shutdown("SIGINT");

    expect(codes).toEqual([1]);
    expect(logger.errors).toContain("Second signal during shutdown; exiting");
    request.abort();
    await pending;
    server.closeAllConnections?.();
    await new Promise((resolve) => setTimeout(resolve, 50));
    // The first shutdown finishing later does not exit a second time.
    expect(codes).toEqual([1]);
  });

  test("the timeout also covers a logger flush that hangs", async () => {
    const server = createServer((_req, res) => res.end("ok"));
    await listen(server);
    const logger = testLogger();
    logger.close = () => new Promise<void>(() => {});
    const codes: number[] = [];
    const shutdown = createHttpShutdown({
      server,
      logger,
      timeoutMs: 100,
      exit: (code) => codes.push(code),
    });

    void shutdown("SIGTERM");
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(codes).toEqual([1]);
    expect(logger.errors).toContain("Shutdown timed out; exiting");
  });

  test("exits 1 when in-flight requests outlast the timeout", async () => {
    // The handler never answers, so server.close() cannot finish.
    const server = createServer(() => {});
    const url = await listen(server);
    const request = new AbortController();
    const pending = fetch(url, { signal: request.signal }).catch(
      () => undefined,
    );
    await new Promise((resolve) => setTimeout(resolve, 50));

    const logger = testLogger();
    const codes: number[] = [];
    const shutdown = createHttpShutdown({
      server,
      logger,
      timeoutMs: 100,
      exit: (code) => codes.push(code),
    });

    void shutdown("SIGTERM");
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(codes).toEqual([1]);
    expect(logger.errors).toContain("Shutdown timed out; exiting");
    request.abort();
    await pending;
    server.closeAllConnections?.();
  });
});
