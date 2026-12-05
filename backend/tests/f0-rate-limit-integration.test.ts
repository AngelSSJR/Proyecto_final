import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/config/database.js", () => ({
  prisma: {},
}));

vi.mock("../src/modules/auth/auth.service.js", async () => {
  const { DuplicateUserError } = await import(
    "../src/errors/AppError.js"
  );

  return {
    DuplicateUserError,
    loginUser: vi.fn(),
    registerUser: vi.fn(),
  };
});

import app from "../src/app.js";
import { env } from "../src/config/env.js";
import { InvalidCredentialsError } from "../src/errors/AppError.js";
import {
  globalLimiter,
  loginLimiter,
  registerLimiter,
} from "../src/middlewares/rateLimiters.js";
import {
  loginUser,
  registerUser,
} from "../src/modules/auth/auth.service.js";

const mockedLoginUser = vi.mocked(loginUser);
const mockedRegisterUser = vi.mocked(registerUser);

const CLIENT_KEYS = [
  "127.0.0.1",
  "::1",
  "::ffff:127.0.0.1",
];

beforeEach(() => {
  vi.resetAllMocks();

  for (const key of CLIENT_KEYS) {
    globalLimiter.resetKey(key);
    loginLimiter.resetKey(key);
    registerLimiter.resetKey(key);
  }
});

describe("F0 integración de rate limiting", () => {
  it("aplica el límite real de login y devuelve el contrato 429", async () => {
    mockedLoginUser.mockRejectedValue(
      new InvalidCredentialsError()
    );

    const credentials = {
      email: "jugador@test.com",
      password: "Password123",
    };

    for (let attempt = 0; attempt < env.LOGIN_RATE_LIMIT; attempt++) {
      const response = await request(app)
        .post("/api/auth/login")
        .send(credentials);

      expect(response.status).toBe(401);
    }

    const blocked = await request(app)
      .post("/api/auth/login")
      .send(credentials);

    expect(blocked.status).toBe(429);
    expect(blocked.headers["content-type"]).toContain(
      "application/json"
    );
    expect(blocked.body.code).toBe("RATE_LIMITED");
    expect(blocked.body.message).toContain("inicio de sesión");
    expect(blocked.body.requestId).toBeDefined();
    expect(blocked.headers["retry-after"]).toBeDefined();
  });

  it("aplica el límite real de registro y devuelve el contrato 429", async () => {
    mockedRegisterUser.mockResolvedValue({
      user: {
        id: 1,
        username: "jugador_limite",
        email: "limite@test.com",
        coins: 0,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
      token: "token-de-prueba",
    });

    const registration = {
      username: "jugador_limite",
      email: "limite@test.com",
      password: "Password123",
    };

    for (
      let attempt = 0;
      attempt < env.REGISTER_RATE_LIMIT;
      attempt++
    ) {
      const response = await request(app)
        .post("/api/auth/register")
        .send(registration);

      expect(response.status).toBe(201);
    }

    const blocked = await request(app)
      .post("/api/auth/register")
      .send(registration);

    expect(blocked.status).toBe(429);
    expect(blocked.headers["content-type"]).toContain(
      "application/json"
    );
    expect(blocked.body.code).toBe("RATE_LIMITED");
    expect(blocked.body.message).toContain("registro");
    expect(blocked.body.requestId).toBeDefined();
    expect(blocked.headers["retry-after"]).toBeDefined();
  });
});
