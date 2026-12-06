import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/database.js";

const worldSelect = {
  id: true,
  orderIndex: true,
  name: true,
  description: true,
  themeKey: true,
} satisfies Prisma.WorldSelect;

const stageSelect = {
  id: true,
  worldId: true,
  stageNumber: true,
  isBoss: true,
  enemyName: true,
  enemySpriteKey: true,
} satisfies Prisma.StageSelect;

const characterSelect = {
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
} satisfies Prisma.CharacterSelect;

export async function getCatalog() {
  const [worlds, stages, characters] = await Promise.all([
    prisma.world.findMany({
      select: worldSelect,
      orderBy: [{ orderIndex: "asc" }, { id: "asc" }],
    }),
    prisma.stage.findMany({
      select: stageSelect,
      orderBy: [
        { world: { orderIndex: "asc" } },
        { stageNumber: "asc" },
        { id: "asc" },
      ],
    }),
    prisma.character.findMany({
      select: characterSelect,
      orderBy: [{ id: "asc" }],
    }),
  ]);

  return { worlds, stages, characters };
}
