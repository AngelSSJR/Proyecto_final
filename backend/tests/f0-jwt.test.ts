import jwt, { type SignOptions } from "jsonwebtoken";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/config/database.js", () => ({
  prisma: {},
}));

vi.mock("../src/modules/auth/auth.service.js", async () => {
  const { DuplicateUserError } = await import(
    "../src/errors/AppError.js"
  );

  return {
    DuplicateUserError,
    registerUser: vi.fn(),
    loginUser: vi.fn(),
  };
});

import app from "../src/app.js";
import { env } from "../src/config/env.js";

function signToken(
  payload: string | Buffer | object,
  overrides: SignOptions = {}
): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "1h",
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    ...overrides,
  });
}

describe("F0 endurecimiento JWT", () => {
  it("acepta un token válido con issuer y audience correctos", async () => {
    const token = signToken({ userId: 42 });

    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.userId).toBe(42);
  });

  it("rechaza tokens expirados", async () => {
    const token = signToken({ userId: 42 }, { expiresIn: -1 });

    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body.message).toBe(
      "Token inválido o expirado"
    );
  });

  it("rechaza tokens firmados con otro algoritmo", async () => {
    const token = signToken(
      { userId: 42 },
      { algorithm: "HS512" }
    );

    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
  });

  it("rechaza tokens con issuer incorrecto", async () => {
    const token = signToken(
      { userId: 42 },
      { issuer: "issuer-distinto" }
    );

    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
  });

  it("rechaza tokens con audience incorrecta", async () => {
    const token = signToken(
      { userId: 42 },
      { audience: "audience-distinta" }
    );

    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
  });

  it("rechaza un userId que no es un entero positivo", async () => {
    const stringId = signToken({ userId: "42" });
    const zeroId = signToken({ userId: 0 });
    const missingId = signToken({});

    const stringResponse = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${stringId}`);

    const zeroResponse = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${zeroId}`);

    const missingResponse = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${missingId}`);

    expect(stringResponse.status).toBe(401);
    expect(stringResponse.body.message).toBe("Token inválido");
    expect(zeroResponse.status).toBe(401);
    expect(missingResponse.status).toBe(401);
  });
});
