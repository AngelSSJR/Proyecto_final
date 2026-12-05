type LogLevel = "info" | "warn" | "error";

type LogContext = Record<string, unknown>;

function write(
  level: LogLevel,
  event: string,
  context: LogContext = {}
): void {
  const entry = {
    level,
    event,
    timestamp: new Date().toISOString(),
    ...context,
  };

  const line = JSON.stringify(entry);

  if (level === "error") {
    console.error(line);
    return;
  }

  if (level === "warn") {
    console.warn(line);
    return;
  }

  console.log(line);
}

export const logger = {
  info(event: string, context?: LogContext): void {
    write("info", event, context);
  },

  warn(event: string, context?: LogContext): void {
    write("warn", event, context);
  },

  error(event: string, context?: LogContext): void {
    write("error", event, context);
  },
};
