import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

vi.mock("../src/config/database.js", () => ({
  prisma: {},
}));

vi.mock("../src/modules/auth/auth.service.js", () => ({
  DuplicateUserError: class DuplicateUserError extends Error {},
  registerUser: vi.fn(),
  loginUser: vi.fn(),
}));

import app from "../src/app.js";
import { env } from "../src/config/env.js";

describe("GET /api/auth/me", () => {
  it("debe rechazar solicitudes sin token", async () => {
    const response = await request(app).get("/api/auth/me");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe(
      "Token de autenticación requerido"
    );
  });

  it("debe rechazar tokens inválidos", async () => {
    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer token-invalido");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe(
      "Token inválido o expirado"
    );
  });

  it("debe permitir el acceso con un token válido", async () => {
    const token = jwt.sign(
      { userId: 42 },
      env.JWT_SECRET,
      {
        algorithm: "HS256",
        expiresIn: "1h",
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
      }
    );

    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      message: "Autenticación verificada correctamente",
      userId: 42,
    });
  });
});
