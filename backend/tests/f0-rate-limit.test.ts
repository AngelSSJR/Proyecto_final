import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";

import { errorHandler } from "../src/middlewares/errorHandler.js";
import {
  createLoginLimiter,
  createRegisterLimiter,
} from "../src/middlewares/rateLimiters.js";
import { requestId } from "../src/middlewares/requestId.js";

function createLimitedApp(
  limiter: ReturnType<typeof createLoginLimiter>,
  statusCode: number
) {
  const app = express();

  app.use(requestId);
  app.use(limiter);
  app.post("/limited", (_req, res) => {
    res.status(statusCode).json({ message: "respuesta de prueba" });
  });
  app.use(errorHandler);

  return app;
}

describe("F0 rate limiting", () => {
  it("devuelve 429 JSON en login al superar el límite", async () => {
    const limiter = createLoginLimiter({
      windowMs: 60_000,
      limit: 2,
      skipSuccessfulRequests: false,
    });
    const limitedApp = createLimitedApp(limiter, 401);

    const first = await request(limitedApp).post("/limited");
    const second = await request(limitedApp).post("/limited");
    const third = await request(limitedApp).post("/limited");

    expect(first.status).toBe(401);
    expect(second.status).toBe(401);
    expect(third.status).toBe(429);
    expect(third.body.code).toBe("RATE_LIMITED");
    expect(third.body.requestId).toBeDefined();
    expect(third.headers["retry-after"]).toBeDefined();
  });

  it("devuelve 429 JSON en registro al superar el límite", async () => {
    const limiter = createRegisterLimiter({
      windowMs: 60_000,
      limit: 2,
    });
    const limitedApp = createLimitedApp(limiter, 400);

    await request(limitedApp).post("/limited");
    await request(limitedApp).post("/limited");
    const third = await request(limitedApp).post("/limited");

    expect(third.status).toBe(429);
    expect(third.body.code).toBe("RATE_LIMITED");
    expect(third.body.message).toContain("registro");
  });
});
