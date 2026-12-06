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

import {
  getUserCharacters,
  getUserProgress,
} from "../src/modules/profile/profile-read.service.js";

const NOW = new Date("2026-12-05T12:00:00.000Z");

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
});

describe("getUserCharacters", () => {
  it("consulta solo el usuario autenticado y aplana el inventario", async () => {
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

    await expect(getUserCharacters(7)).resolves.toEqual([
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
        unlockedAt: NOW,
      },
    ]);

    const call = prismaMock.user.findUnique.mock.calls[0]?.[0];

    expect(call!.where).toEqual({ id: 7 });
    expect(call!.select.characters.orderBy).toEqual({
      characterId: "asc",
    });
    expect(call!.select.characters.select).not.toHaveProperty("userId");
    expectNoWrites();
  });

  it("devuelve colección vacía si el usuario existe sin personajes", async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      characters: [],
    });

    await expect(getUserCharacters(7)).resolves.toEqual([]);
    expectNoWrites();
  });

  it("rechaza un usuario inexistente sin escribir", async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    await expect(getUserCharacters(7)).rejects.toMatchObject({
      name: "NotFoundError",
      statusCode: 404,
      code: "USER_NOT_FOUND",
    });
    expectNoWrites();
  });
});

describe("getUserProgress", () => {
  it("consulta solo el usuario autenticado y aplana el progreso", async () => {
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

    await expect(getUserProgress(7)).resolves.toEqual([
      {
        stageId: 10,
        worldId: 1,
        stageNumber: 2,
        isBoss: false,
        completed: true,
        victoriesCount: 3,
        bestTimeSeconds: 42,
        firstCompletedAt: NOW,
      },
    ]);

    const call = prismaMock.user.findUnique.mock.calls[0]?.[0];

    expect(call!.where).toEqual({ id: 7 });
    expect(call!.select.stageProgress.orderBy).toEqual([
      { stage: { world: { orderIndex: "asc" } } },
      { stage: { stageNumber: "asc" } },
      { stageId: "asc" },
    ]);
    expect(call!.select.stageProgress.select).not.toHaveProperty("userId");
    expectNoWrites();
  });

  it("devuelve colección vacía si el usuario existe sin progreso", async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      stageProgress: [],
    });

    await expect(getUserProgress(7)).resolves.toEqual([]);
    expectNoWrites();
  });

  it("rechaza un usuario inexistente sin escribir", async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    await expect(getUserProgress(7)).rejects.toMatchObject({
      name: "NotFoundError",
      statusCode: 404,
      code: "USER_NOT_FOUND",
    });
    expectNoWrites();
  });
});
