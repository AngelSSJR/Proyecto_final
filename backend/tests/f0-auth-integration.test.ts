import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  user: {
    findFirst: vi.fn(),
    create: vi.fn(),
    findUnique: vi.fn(),
  },
}));

vi.mock("../src/config/database.js", () => ({
  prisma: prismaMock,
}));

import app from "../src/app.js";
import { env } from "../src/config/env.js";
import { loginUser } from "../src/modules/auth/auth.service.js";

beforeEach(() => {
  vi.resetAllMocks();
});

describe("F0 integración JWT", () => {
  it("acepta en authenticateToken un token emitido por loginUser", async () => {
    const passwordHash = await bcrypt.hash("Password123", 4);

    prismaMock.user.findUnique.mockResolvedValue({
      id: 27,
      username: "jugador_integracion",
      email: "integracion@test.com",
      passwordHash,
      coins: 50,
    });

    const { token } = await loginUser({
      email: "integracion@test.com",
      password: "Password123",
    });

    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });

    if (typeof decoded === "string") {
      throw new Error("El token emitido no contiene un payload");
    }

    if (
      typeof decoded.exp !== "number" ||
      typeof decoded.iat !== "number"
    ) {
      throw new Error("El token emitido no contiene exp/iat válidos");
    }

    expect(decoded.userId).toBe(27);
    expect(decoded.iss).toBe(env.JWT_ISSUER);
    expect(decoded.aud).toBe(env.JWT_AUDIENCE);
    expect(decoded.exp).toBeGreaterThan(decoded.iat);

    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.userId).toBe(27);
  });
});
