import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    upsert: vi.fn(),
    delete: vi.fn(),
  },
  userCharacter: {
    create: vi.fn(),
    update: vi.fn(),
    upsert: vi.fn(),
    delete: vi.fn(),
  },
  userStageProgress: {
    create: vi.fn(),
    update: vi.fn(),
    upsert: vi.fn(),
    delete: vi.fn(),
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

function expectNoWrites(): void {
  for (const model of [
    prismaMock.user,
    prismaMock.userCharacter,
    prismaMock.userStageProgress,
  ]) {
    expect(model.create).not.toHaveBeenCalled();
    expect(model.update).not.toHaveBeenCalled();
    expect(model.upsert).not.toHaveBeenCalled();
    expect(model.delete).not.toHaveBeenCalled();
  }
}

beforeEach(() => {
  vi.resetAllMocks();
  prismaMock.user.findUnique.mockResolvedValue({
    characters: [],
    stageProgress: [],
  });
});

describe("endpoints privados de lectura de perfil", () => {
  it.each([
    "/api/profile/characters",
    "/api/profile/progress",
  ])("rechaza %s sin token", async (path) => {
    const response = await request(app).get(path);

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      message: "Token de autenticación requerido",
      code: "AUTH_TOKEN_REQUIRED",
    });
    expect(prismaMock.user.findUnique).not.toHaveBeenCalled();
  });

  it.each([
    "/api/profile/characters",
    "/api/profile/progress",
  ])("rechaza %s con token inválido", async (path) => {
    const response = await request(app)
      .get(path)
      .set("Authorization", "Bearer token-invalido");

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      message: "Token inválido o expirado",
      code: "UNAUTHORIZED",
    });
    expect(prismaMock.user.findUnique).not.toHaveBeenCalled();
  });

  it.each([
    "/api/profile/characters",
    "/api/profile/progress",
  ])("rechaza query params en %s", async (path) => {
    const response = await request(app)
      .get(`${path}?userId=8`)
      .set("Authorization", authHeader(7));

    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
    expect(response.body.message).toBe(
      "Parámetros de consulta no permitidos"
    );
    expect(response.body.errors._root).toBeDefined();
    expect(prismaMock.user.findUnique).not.toHaveBeenCalled();
    expectNoWrites();
  });
});

describe("GET /api/profile/characters", () => {
  it("devuelve colección vacía", async () => {
    const response = await request(app)
      .get("/api/profile/characters")
      .set("Authorization", authHeader(7));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      characters: [],
    });
    expect(prismaMock.user.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 7 },
      })
    );
    expectNoWrites();
  });

  it("devuelve el contrato exacto con registros", async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      characters: [
        {
          characterId: 5,
          hpLevel: 1,
          attackLevel: 2,
          defenseLevel: 3,
          unlockedAt: NOW,
          character: {
            name: "Personaje Test",
            spriteKey: "character-test",
            baseHp: 100,
            baseAttack: 10,
            baseDefense: 5,
            maxUpgradeLevel: 5,
          },
        },
      ],
    });

    const response = await request(app)
      .get("/api/profile/characters")
      .set("Authorization", authHeader(7));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      characters: [
        {
          characterId: 5,
          name: "Personaje Test",
          spriteKey: "character-test",
          baseHp: 100,
          baseAttack: 10,
          baseDefense: 5,
          maxUpgradeLevel: 5,
          hpLevel: 1,
          attackLevel: 2,
          defenseLevel: 3,
          unlockedAt: NOW.toISOString(),
        },
      ],
    });
    expect(response.body.characters[0]).not.toHaveProperty("userId");
    expect(response.body.characters[0]).not.toHaveProperty("passwordHash");
    expectNoWrites();
  });

  it("aísla el inventario por usuario", async () => {
    prismaMock.user.findUnique
      .mockResolvedValueOnce({
        characters: [
          {
            characterId: 5,
            hpLevel: 0,
            attackLevel: 0,
            defenseLevel: 0,
            unlockedAt: NOW,
            character: {
              name: "Personaje Siete",
              spriteKey: "character-seven",
              baseHp: 100,
              baseAttack: 10,
              baseDefense: 5,
              maxUpgradeLevel: 5,
            },
          },
        ],
      })
      .mockResolvedValueOnce({
        characters: [
          {
            characterId: 6,
            hpLevel: 0,
            attackLevel: 0,
            defenseLevel: 0,
            unlockedAt: NOW,
            character: {
              name: "Personaje Ocho",
              spriteKey: "character-eight",
              baseHp: 100,
              baseAttack: 10,
              baseDefense: 5,
              maxUpgradeLevel: 5,
            },
          },
        ],
      });

    const first = await request(app)
      .get("/api/profile/characters")
      .set("Authorization", authHeader(7));
    const second = await request(app)
      .get("/api/profile/characters")
      .set("Authorization", authHeader(8));

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(first.body.characters[0].characterId).toBe(5);
    expect(second.body.characters[0].characterId).toBe(6);
    expect(prismaMock.user.findUnique.mock.calls[0]?.[0]?.where).toEqual({
      id: 7,
    });
    expect(prismaMock.user.findUnique.mock.calls[1]?.[0]?.where).toEqual({
      id: 8,
    });
    expectNoWrites();
  });

  it("devuelve 404 si el usuario del token no existe", async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    const response = await request(app)
      .get("/api/profile/characters")
      .set("Authorization", authHeader(7));

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      message: "Usuario no encontrado",
      code: "USER_NOT_FOUND",
    });
    expectNoWrites();
  });
});

describe("GET /api/profile/progress", () => {
  it("devuelve colección vacía", async () => {
    const response = await request(app)
      .get("/api/profile/progress")
      .set("Authorization", authHeader(7));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      progress: [],
    });
    expect(prismaMock.user.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 7 },
      })
    );
    expectNoWrites();
  });

  it("devuelve el contrato exacto con registros", async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      stageProgress: [
        {
          stageId: 10,
          completed: true,
          victoriesCount: 3,
          bestTimeSeconds: 42,
          firstCompletedAt: NOW,
          stage: {
            worldId: 1,
            stageNumber: 2,
            isBoss: false,
          },
        },
      ],
    });

    const response = await request(app)
      .get("/api/profile/progress")
      .set("Authorization", authHeader(7));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      progress: [
        {
          stageId: 10,
          worldId: 1,
          stageNumber: 2,
          isBoss: false,
          completed: true,
          victoriesCount: 3,
          bestTimeSeconds: 42,
          firstCompletedAt: NOW.toISOString(),
        },
      ],
    });
    expect(response.body.progress[0]).not.toHaveProperty("userId");
    expect(response.body.progress[0]).not.toHaveProperty("worldCompleted");
    expectNoWrites();
  });

  it("aísla el progreso por usuario", async () => {
    prismaMock.user.findUnique
      .mockResolvedValueOnce({
        stageProgress: [
          {
            stageId: 10,
            completed: true,
            victoriesCount: 1,
            bestTimeSeconds: 60,
            firstCompletedAt: NOW,
            stage: {
              worldId: 1,
              stageNumber: 1,
              isBoss: false,
            },
          },
        ],
      })
      .mockResolvedValueOnce({
        stageProgress: [
          {
            stageId: 20,
            completed: false,
            victoriesCount: 0,
            bestTimeSeconds: null,
            firstCompletedAt: null,
            stage: {
              worldId: 2,
              stageNumber: 1,
              isBoss: true,
            },
          },
        ],
      });

    const first = await request(app)
      .get("/api/profile/progress")
      .set("Authorization", authHeader(7));
    const second = await request(app)
      .get("/api/profile/progress")
      .set("Authorization", authHeader(8));

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(first.body.progress[0].stageId).toBe(10);
    expect(second.body.progress[0].stageId).toBe(20);
    expect(prismaMock.user.findUnique.mock.calls[0]?.[0]?.where).toEqual({
      id: 7,
    });
    expect(prismaMock.user.findUnique.mock.calls[1]?.[0]?.where).toEqual({
      id: 8,
    });
    expectNoWrites();
  });

  it("devuelve 404 si el usuario del token no existe", async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    const response = await request(app)
      .get("/api/profile/progress")
      .set("Authorization", authHeader(7));

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      message: "Usuario no encontrado",
      code: "USER_NOT_FOUND",
    });
    expectNoWrites();
  });
});
