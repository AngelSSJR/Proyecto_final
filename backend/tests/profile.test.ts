import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
  },
  playerSettings: {
    upsert: vi.fn(),
  },
}));

vi.mock("../src/config/database.js", () => ({
  prisma: prismaMock,
}));

import app from "../src/app.js";
import { env } from "../src/config/env.js";

const NOW = new Date("2026-12-05T12:00:00.000Z");

function tokenFor(userId: number): string {
  return jwt.sign({ userId }, env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "1h",
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });
}

function authHeader(userId: number): string {
  return `Bearer ${tokenFor(userId)}`;
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("GET /api/profile", () => {
  it("rechaza solicitudes sin token", async () => {
    const response = await request(app).get("/api/profile");

    expect(response.status).toBe(401);
    expect(response.body.code).toBe("AUTH_TOKEN_REQUIRED");
  });

  it("devuelve el perfil sin passwordHash", async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 7,
      username: "jugador",
      email: "jugador@test.com",
      coins: 120,
      createdAt: NOW,
      updatedAt: NOW,
    });

    const response = await request(app)
      .get("/api/profile")
      .set("Authorization", authHeader(7));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      user: {
        id: 7,
        username: "jugador",
        email: "jugador@test.com",
        coins: 120,
        createdAt: NOW.toISOString(),
        updatedAt: NOW.toISOString(),
      },
    });
    expect(response.body.user.passwordHash).toBeUndefined();

    const call = prismaMock.user.findUnique.mock.calls[0]?.[0];

    expect(call).toBeDefined();
    expect(call!.select).not.toHaveProperty("passwordHash");
  });

  it("devuelve 404 si el usuario del token no existe", async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    const response = await request(app)
      .get("/api/profile")
      .set("Authorization", authHeader(7));

    expect(response.status).toBe(404);
    expect(response.body.code).toBe("USER_NOT_FOUND");
    expect(response.body.message).toBe("Usuario no encontrado");
  });
});

describe("GET /api/profile/settings", () => {
  it("devuelve settings existentes", async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      settings: {
        controlScheme: "WASD_JKLN",
        musicVolume: 80,
        sfxVolume: 100,
        masterVolume: 100,
        updatedAt: NOW,
      },
    });

    const response = await request(app)
      .get("/api/profile/settings")
      .set("Authorization", authHeader(7));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      settings: {
        controlScheme: "WASD_JKLN",
        musicVolume: 80,
        sfxVolume: 100,
        masterVolume: 100,
        updatedAt: NOW.toISOString(),
      },
    });
    expect(prismaMock.playerSettings.upsert).not.toHaveBeenCalled();
  });

  it("crea settings con defaults si el usuario no tiene fila", async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      settings: null,
    });
    prismaMock.playerSettings.upsert.mockResolvedValue({
      controlScheme: "WASD_JKLN",
      musicVolume: 80,
      sfxVolume: 100,
      masterVolume: 100,
      updatedAt: NOW,
    });

    const response = await request(app)
      .get("/api/profile/settings")
      .set("Authorization", authHeader(7));

    expect(response.status).toBe(200);
    expect(response.body.settings.musicVolume).toBe(80);
    expect(prismaMock.playerSettings.upsert).toHaveBeenCalledWith({
      where: { userId: 7 },
      create: { userId: 7 },
      update: {},
      select: expect.any(Object),
    });
  });

  it("devuelve 404 si el usuario del token no existe", async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    const response = await request(app)
      .get("/api/profile/settings")
      .set("Authorization", authHeader(7));

    expect(response.status).toBe(404);
    expect(response.body.code).toBe("USER_NOT_FOUND");
    expect(prismaMock.playerSettings.upsert).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/profile/settings", () => {
  it("actualiza los campos enviados", async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: 7 });
    prismaMock.playerSettings.upsert.mockResolvedValue({
      controlScheme: "ARROWS_ASDF",
      musicVolume: 40,
      sfxVolume: 100,
      masterVolume: 100,
      updatedAt: NOW,
    });

    const response = await request(app)
      .patch("/api/profile/settings")
      .set("Authorization", authHeader(7))
      .send({
        controlScheme: "ARROWS_ASDF",
        musicVolume: 40,
      });

    expect(response.status).toBe(200);
    expect(response.body.settings).toMatchObject({
      controlScheme: "ARROWS_ASDF",
      musicVolume: 40,
      sfxVolume: 100,
      masterVolume: 100,
    });
    expect(prismaMock.playerSettings.upsert).toHaveBeenCalledWith({
      where: { userId: 7 },
      create: {
        userId: 7,
        controlScheme: "ARROWS_ASDF",
        musicVolume: 40,
      },
      update: {
        controlScheme: "ARROWS_ASDF",
        musicVolume: 40,
      },
      select: expect.any(Object),
    });
  });

  it("rechaza un body vacío", async () => {
    const response = await request(app)
      .patch("/api/profile/settings")
      .set("Authorization", authHeader(7))
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
    expect(response.body.errors._root).toBeDefined();
    expect(prismaMock.user.findUnique).not.toHaveBeenCalled();
    expect(prismaMock.playerSettings.upsert).not.toHaveBeenCalled();
  });

  it("rechaza campos desconocidos", async () => {
    const response = await request(app)
      .patch("/api/profile/settings")
      .set("Authorization", authHeader(7))
      .send({ ambience: 50 });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
    expect(response.body.errors._root).toEqual(
      expect.arrayContaining([expect.stringContaining("ambience")])
    );
    expect(prismaMock.playerSettings.upsert).not.toHaveBeenCalled();
  });

  it.each([
    { musicVolume: -1 },
    { musicVolume: 101 },
    { sfxVolume: 50.5 },
    { masterVolume: "50" },
  ])("rechaza volúmenes inválidos: %o", async (body) => {
    const response = await request(app)
      .patch("/api/profile/settings")
      .set("Authorization", authHeader(7))
      .send(body);

    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
    expect(prismaMock.playerSettings.upsert).not.toHaveBeenCalled();
  });

  it("rechaza un controlScheme inválido", async () => {
    const response = await request(app)
      .patch("/api/profile/settings")
      .set("Authorization", authHeader(7))
      .send({ controlScheme: "GAMEPAD" });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
    expect(response.body.errors.controlScheme).toBeDefined();
    expect(prismaMock.playerSettings.upsert).not.toHaveBeenCalled();
  });

  it("devuelve 404 si el usuario del token no existe", async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    const response = await request(app)
      .patch("/api/profile/settings")
      .set("Authorization", authHeader(7))
      .send({ musicVolume: 40 });

    expect(response.status).toBe(404);
    expect(response.body.code).toBe("USER_NOT_FOUND");
    expect(prismaMock.playerSettings.upsert).not.toHaveBeenCalled();
  });
});
