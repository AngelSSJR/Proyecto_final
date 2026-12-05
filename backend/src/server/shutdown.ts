export interface ShutdownLogger {
  info(event: string, context?: Record<string, unknown>): void;
  error(event: string, context?: Record<string, unknown>): void;
}

export interface ShutdownHandlerOptions {
  closeServer: (callback: (error?: Error) => void) => void;
  disconnect: () => Promise<void>;
  log: ShutdownLogger;
  exit?: (code: number) => void;
  timeoutMs?: number;
}

export type ShutdownHandler = (
  reason: string,
  requestedExitCode: number
) => void;

function toError(value: unknown): Error {
  return value instanceof Error
    ? value
    : new Error("Error desconocido durante el cierre");
}

export function createShutdownHandler(
  options: ShutdownHandlerOptions
): ShutdownHandler {
  const {
    closeServer,
    disconnect,
    log,
    exit = process.exit,
    timeoutMs = 10_000,
  } = options;

  let started = false;
  let finishing = false;
  let finished = false;
  let exitCode = 0;
  let forceExitTimer: ReturnType<typeof setTimeout> | undefined;

  return (reason, requestedExitCode) => {
    exitCode = Math.max(exitCode, requestedExitCode);

    if (started) {
      return;
    }

    started = true;

    log.info("server_shutdown_started", {
      signal: reason,
      exitCode,
    });

    forceExitTimer = setTimeout(() => {
      if (finished) {
        return;
      }

      finished = true;
      log.error("server_shutdown_timeout");
      exit(1);
    }, timeoutMs);

    forceExitTimer.unref?.();

    const finish = async (closeError?: Error): Promise<void> => {
      if (finishing || finished) {
        return;
      }

      finishing = true;

      if (closeError) {
        exitCode = Math.max(exitCode, 1);
        log.error("server_close_error", {
          errorName: closeError.name,
        });
      }

      try {
        await disconnect();
      } catch (error) {
        exitCode = Math.max(exitCode, 1);
        log.error("prisma_disconnect_error", {
          errorName: toError(error).name,
        });
      }

      if (finished) {
        return;
      }

      finished = true;

      if (forceExitTimer) {
        clearTimeout(forceExitTimer);
      }

      log.info("server_shutdown_complete", { exitCode });
      exit(exitCode);
    };

    try {
      closeServer((closeError) => {
        void finish(closeError);
      });
    } catch (error) {
      void finish(toError(error));
    }
  };
}
