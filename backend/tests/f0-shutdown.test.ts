import { describe, expect, it, vi } from "vitest";

import {
  createShutdownHandler,
  type ShutdownHandlerOptions,
} from "../src/server/shutdown.js";

function createHarness(
  overrides: Partial<ShutdownHandlerOptions> = {}
) {
  let closeCallback: ((error?: Error) => void) | undefined;

  const closeServer = vi.fn(
    (callback: (error?: Error) => void) => {
      closeCallback = callback;
    }
  );
  const disconnect = vi.fn(async () => {});
  const exit = vi.fn<(code: number) => void>();
  const log = {
    info: vi.fn(),
    error: vi.fn(),
  };

  const shutdown = createShutdownHandler({
    closeServer,
    disconnect,
    exit,
    log,
    timeoutMs: 1_000,
    ...overrides,
  });

  return {
    shutdown,
    closeServer,
    disconnect,
    exit,
    log,
    close(error?: Error) {
      closeCallback?.(error);
    },
  };
}

describe("F0 política de cierre", () => {
  it("sale con código 1 ante un error fatal aunque el cierre HTTP sea correcto", async () => {
    const harness = createHarness();

    harness.shutdown("uncaughtException", 1);
    harness.close();

    await vi.waitFor(() => {
      expect(harness.exit).toHaveBeenCalledWith(1);
    });

    expect(harness.closeServer).toHaveBeenCalledTimes(1);
    expect(harness.disconnect).toHaveBeenCalledTimes(1);
  });

  it("sale con código 0 ante SIGTERM cuando el cierre es correcto", async () => {
    const harness = createHarness();

    harness.shutdown("SIGTERM", 0);
    harness.close();

    await vi.waitFor(() => {
      expect(harness.exit).toHaveBeenCalledWith(0);
    });
  });

  it("no inicia cierres simultáneos y escala a error fatal durante SIGTERM", async () => {
    const harness = createHarness();

    harness.shutdown("SIGTERM", 0);
    harness.shutdown("uncaughtException", 1);
    harness.shutdown("SIGTERM", 0);

    expect(harness.closeServer).toHaveBeenCalledTimes(1);

    harness.close();

    await vi.waitFor(() => {
      expect(harness.exit).toHaveBeenCalledWith(1);
    });

    expect(harness.exit).toHaveBeenCalledTimes(1);
  });

  it("sale con código 1 si falla el cierre del servidor", async () => {
    const harness = createHarness();

    harness.shutdown("SIGTERM", 0);
    harness.close(new Error("close failed"));

    await vi.waitFor(() => {
      expect(harness.exit).toHaveBeenCalledWith(1);
    });

    expect(harness.log.error).toHaveBeenCalledWith(
      "server_close_error",
      { errorName: "Error" }
    );
  });

  it("sale con código 1 si falla la desconexión de Prisma", async () => {
    const harness = createHarness({
      disconnect: vi.fn(async () => {
        throw new Error("database down");
      }),
    });

    harness.shutdown("SIGTERM", 0);
    harness.close();

    await vi.waitFor(() => {
      expect(harness.exit).toHaveBeenCalledWith(1);
    });

    expect(harness.log.error).toHaveBeenCalledWith(
      "prisma_disconnect_error",
      { errorName: "Error" }
    );
  });

  it("fuerza la salida con código 1 si el cierre excede el timeout", async () => {
    vi.useFakeTimers();

    try {
      const harness = createHarness({ timeoutMs: 10 });

      harness.shutdown("uncaughtException", 1);
      await vi.advanceTimersByTimeAsync(10);

      expect(harness.exit).toHaveBeenCalledWith(1);

      harness.close();
      await Promise.resolve();

      expect(harness.exit).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
