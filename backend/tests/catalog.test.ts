import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
  },
  world: {
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    upsert: vi.fn(),
    delete: vi.fn(),
  },
  stage: {
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    upsert: vi.fn(),
    delete: vi.fn(),
  },
  character: {
    findMany: vi.fn(),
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

function mockEmptyCatalog(): void {
  prismaMock.world.findMany.mockResolvedValue([]);
  prismaMock.stage.findMany.mockResolvedValue([]);
  prismaMock.character.findMany.mockResolvedValue([]);
}

function expectNoWrites(): void {
  for (const model of [
    prismaMock.world,
    prismaMock.stage,
    prismaMock.character,
  ]) {
    expect(model.create).not.toHaveBeenCalled();
    expect(model.update).not.toHaveBeenCalled();
    expect(model.upsert).not.toHaveBeenCalled();
    expect(model.delete).not.toHaveBeenCalled();
  }
}

beforeEach(() => {
  vi.resetAllMocks();
  mockEmptyCatalog();
});

describe("GET /api/catalog", () => {
  it("rechaza solicitudes sin token", async () => {
    const response = await request(app).get("/api/catalog");

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      message: "Token de autenticación requerido",
      code: "AUTH_TOKEN_REQUIRED",
    });
    expect(prismaMock.world.findMany).not.toHaveBeenCalled();
  });

  it("rechaza tokens inválidos", async () => {
    const response = await request(app)
      .get("/api/catalog")
      .set("Authorization", "Bearer token-invalido");

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      message: "Token inválido o expirado",
      code: "UNAUTHORIZED",
    });
    expect(prismaMock.world.findMany).not.toHaveBeenCalled();
  });

  it("devuelve colecciones vacías con 200", async () => {
    const response = await request(app)
      .get("/api/catalog")
      .set("Authorization", authHeader(7));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      worlds: [],
      stages: [],
      characters: [],
    });
    expectNoWrites();
  });

  it("devuelve el contrato exacto con registros", async () => {
    prismaMock.world.findMany.mockResolvedValue([
      {
        id: 1,
        orderIndex: 1,
        name: "Mundo Test",
        description: "Descripción Test",
        themeKey: "theme-test",
      },
    ]);
    prismaMock.stage.findMany.mockResolvedValue([
      {
        id: 10,
        worldId: 1,
        stageNumber: 1,
        isBoss: false,
        enemyName: "Enemigo Test",
        enemySpriteKey: "enemy-test",
      },
    ]);
    prismaMock.character.findMany.mockResolvedValue([
      {
        id: 5,
        name: "Personaje Test",
        spriteKey: "character-test",
        baseHp: 100,
        baseAttack: 10,
        baseDefense: 5,
        maxUpgradeLevel: 5,
        unlockType: "DEFAULT",
        unlockCost: 0,
        requiredStageId: null,
      },
    ]);

    const response = await request(app)
      .get("/api/catalog")
      .set("Authorization", authHeader(7));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      worlds: [
        {
          id: 1,
          orderIndex: 1,
          name: "Mundo Test",
          description: "Descripción Test",
          themeKey: "theme-test",
        },
      ],
      stages: [
        {
          id: 10,
          worldId: 1,
          stageNumber: 1,
          isBoss: false,
          enemyName: "Enemigo Test",
          enemySpriteKey: "enemy-test",
        },
      ],
      characters: [
        {
          id: 5,
          name: "Personaje Test",
          spriteKey: "character-test",
          baseHp: 100,
          baseAttack: 10,
          baseDefense: 5,
          maxUpgradeLevel: 5,
          unlockType: "DEFAULT",
          unlockCost: 0,
          requiredStageId: null,
        },
      ],
    });
    expect(response.body.stages[0]).not.toHaveProperty("enemyHp");
    expect(response.body.stages[0]).not.toHaveProperty("enemyAttack");
    expect(response.body.stages[0]).not.toHaveProperty("enemyDefense");
    expect(response.body.stages[0]).not.toHaveProperty("coinRewardFirstWin");
    expect(response.body.stages[0]).not.toHaveProperty("coinRewardRepeat");
    expect(response.body.characters[0]).not.toHaveProperty("passwordHash");
    expectNoWrites();
  });

  it("rechaza cualquier query param con 400", async () => {
    const response = await request(app)
      .get("/api/catalog?worldId=1")
      .set("Authorization", authHeader(7));

    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
    expect(response.body.message).toBe(
      "Parámetros de consulta no permitidos"
    );
    expect(response.body.errors._root).toBeDefined();
    expect(prismaMock.world.findMany).not.toHaveBeenCalled();
    expectNoWrites();
  });

  it("devuelve 200 aunque el usuario del token no exista", async () => {
    const response = await request(app)
      .get("/api/catalog")
      .set("Authorization", authHeader(999));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      worlds: [],
      stages: [],
      characters: [],
    });
    expect(prismaMock.user.findUnique).not.toHaveBeenCalled();
  });
});
