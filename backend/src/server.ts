import type { Server } from "node:http";

import app from "./app.js";
import { disconnectPrisma } from "./config/database.js";
import { env } from "./config/env.js";
import { createShutdownHandler } from "./server/shutdown.js";
import { logger } from "./utils/logger.js";

const server: Server = app.listen(env.PORT, () => {
  logger.info("server_started", {
    port: env.PORT,
    environment: env.NODE_ENV,
  });
});

const shutdown = createShutdownHandler({
  closeServer: (callback) => {
    server.close(callback);
  },
  disconnect: disconnectPrisma,
  log: logger,
});

server.on("error", (error: NodeJS.ErrnoException) => {
  logger.error("server_error", {
    errorName: error.name,
    errorCode: error.code,
  });

  process.exitCode = 1;
  shutdown("serverError", 1);
});

process.on("SIGINT", () => {
  shutdown("SIGINT", 0);
});

process.on("SIGTERM", () => {
  shutdown("SIGTERM", 0);
});

process.on("unhandledRejection", (reason) => {
  logger.error("unhandled_rejection", {
    errorName:
      reason instanceof Error ? reason.name : typeof reason,
  });

  process.exitCode = 1;
  shutdown("unhandledRejection", 1);
});

process.on("uncaughtException", (error) => {
  logger.error("uncaught_exception", {
    errorName: error.name,
  });

  process.exitCode = 1;
  shutdown("uncaughtException", 1);
});
