import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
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

import { getCatalog } from "../src/modules/catalog/catalog.service.js";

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
});

describe("getCatalog", () => {
  it("devuelve colecciones vacías sin error", async () => {
    prismaMock.world.findMany.mockResolvedValue([]);
    prismaMock.stage.findMany.mockResolvedValue([]);
    prismaMock.character.findMany.mockResolvedValue([]);

    await expect(getCatalog()).resolves.toEqual({
      worlds: [],
      stages: [],
      characters: [],
    });

    expectNoWrites();
  });

  it("devuelve registros con selects explícitos y orden oficial", async () => {
    const worlds = [
      {
        id: 1,
        orderIndex: 1,
        name: "Mundo Test",
        description: "Descripción Test",
        themeKey: "theme-test",
      },
    ];
    const stages = [
      {
        id: 10,
        worldId: 1,
        stageNumber: 1,
        isBoss: false,
        enemyName: "Enemigo Test",
        enemySpriteKey: "enemy-test",
      },
    ];
    const characters = [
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
    ];

    prismaMock.world.findMany.mockResolvedValue(worlds);
    prismaMock.stage.findMany.mockResolvedValue(stages);
    prismaMock.character.findMany.mockResolvedValue(characters);

    await expect(getCatalog()).resolves.toEqual({
      worlds,
      stages,
      characters,
    });

    expect(prismaMock.world.findMany).toHaveBeenCalledWith({
      select: {
        id: true,
        orderIndex: true,
        name: true,
        description: true,
        themeKey: true,
      },
      orderBy: [{ orderIndex: "asc" }, { id: "asc" }],
    });

    expect(prismaMock.stage.findMany).toHaveBeenCalledWith({
      select: {
        id: true,
        worldId: true,
        stageNumber: true,
        isBoss: true,
        enemyName: true,
        enemySpriteKey: true,
      },
      orderBy: [
        { world: { orderIndex: "asc" } },
        { stageNumber: "asc" },
        { id: "asc" },
      ],
    });

    expect(prismaMock.character.findMany).toHaveBeenCalledWith({
      select: {
        id: true,
        name: true,
        spriteKey: true,
        baseHp: true,
        baseAttack: true,
        baseDefense: true,
        maxUpgradeLevel: true,
        unlockType: true,
        unlockCost: true,
        requiredStageId: true,
      },
      orderBy: [{ id: "asc" }],
    });

    expectNoWrites();
  });

  it("no consulta datos de usuario ni escribe en la base", async () => {
    prismaMock.world.findMany.mockResolvedValue([]);
    prismaMock.stage.findMany.mockResolvedValue([]);
    prismaMock.character.findMany.mockResolvedValue([]);

    await getCatalog();

    expect(prismaMock.world.findMany).toHaveBeenCalledTimes(1);
    expect(prismaMock.stage.findMany).toHaveBeenCalledTimes(1);
    expect(prismaMock.character.findMany).toHaveBeenCalledTimes(1);
    expectNoWrites();
  });
});
