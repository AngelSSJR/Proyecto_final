import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/database.js";
import { NotFoundError } from "../../errors/AppError.js";

const userCharactersSelect = {
  characters: {
    select: {
      characterId: true,
      hpLevel: true,
      attackLevel: true,
      defenseLevel: true,
      unlockedAt: true,
      character: {
        select: {
          name: true,
          spriteKey: true,
          baseHp: true,
          baseAttack: true,
          baseDefense: true,
          maxUpgradeLevel: true,
        },
      },
    },
    orderBy: { characterId: "asc" },
  },
} satisfies Prisma.UserSelect;

const userProgressSelect = {
  stageProgress: {
    select: {
      stageId: true,
      completed: true,
      victoriesCount: true,
      bestTimeSeconds: true,
      firstCompletedAt: true,
      stage: {
        select: {
          worldId: true,
          stageNumber: true,
          isBoss: true,
        },
      },
    },
    orderBy: [
      { stage: { world: { orderIndex: "asc" } } },
      { stage: { stageNumber: "asc" } },
      { stageId: "asc" },
    ],
  },
} satisfies Prisma.UserSelect;

function userNotFound(): NotFoundError {
  return new NotFoundError(
    "Usuario no encontrado",
    "USER_NOT_FOUND"
  );
}

export async function getUserCharacters(userId: number) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: userCharactersSelect,
  });

  if (!user) {
    throw userNotFound();
  }

  return user.characters.map((item) => ({
    characterId: item.characterId,
    name: item.character.name,
    spriteKey: item.character.spriteKey,
    baseHp: item.character.baseHp,
    baseAttack: item.character.baseAttack,
    baseDefense: item.character.baseDefense,
    maxUpgradeLevel: item.character.maxUpgradeLevel,
    hpLevel: item.hpLevel,
    attackLevel: item.attackLevel,
    defenseLevel: item.defenseLevel,
    unlockedAt: item.unlockedAt,
  }));
}

export async function getUserProgress(userId: number) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: userProgressSelect,
  });

  if (!user) {
    throw userNotFound();
  }

  return user.stageProgress.map((item) => ({
    stageId: item.stageId,
    worldId: item.stage.worldId,
    stageNumber: item.stage.stageNumber,
    isBoss: item.stage.isBoss,
    completed: item.completed,
    victoriesCount: item.victoriesCount,
    bestTimeSeconds: item.bestTimeSeconds,
    firstCompletedAt: item.firstCompletedAt,
  }));
}
