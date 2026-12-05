import { Prisma } from "../../../generated/prisma/client.js";
import type { ControlScheme } from "../../../generated/prisma/enums.js";
import { prisma } from "../../config/database.js";
import { NotFoundError } from "../../errors/AppError.js";

import type { UpdateSettingsInput } from "./profile.schemas.js";

const profileSelect = {
  id: true,
  username: true,
  email: true,
  coins: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

const settingsSelect = {
  controlScheme: true,
  musicVolume: true,
  sfxVolume: true,
  masterVolume: true,
  updatedAt: true,
} satisfies Prisma.PlayerSettingsSelect;

interface SettingsWrite {
  controlScheme?: ControlScheme;
  musicVolume?: number;
  sfxVolume?: number;
  masterVolume?: number;
}

function userNotFound(): NotFoundError {
  return new NotFoundError(
    "Usuario no encontrado",
    "USER_NOT_FOUND"
  );
}

async function assertUserExists(userId: number): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });

  if (!user) {
    throw userNotFound();
  }
}

function toSettingsWrite(
  data: UpdateSettingsInput
): SettingsWrite {
  const result: SettingsWrite = {};

  if (data.controlScheme !== undefined) {
    result.controlScheme = data.controlScheme;
  }

  if (data.musicVolume !== undefined) {
    result.musicVolume = data.musicVolume;
  }

  if (data.sfxVolume !== undefined) {
    result.sfxVolume = data.sfxVolume;
  }

  if (data.masterVolume !== undefined) {
    result.masterVolume = data.masterVolume;
  }

  return result;
}

export async function getProfile(userId: number) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: profileSelect,
  });

  if (!user) {
    throw userNotFound();
  }

  return user;
}

export async function getSettings(userId: number) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      settings: {
        select: settingsSelect,
      },
    },
  });

  if (!user) {
    throw userNotFound();
  }

  if (user.settings) {
    return user.settings;
  }

  return prisma.playerSettings.upsert({
    where: { userId },
    create: { userId },
    update: {},
    select: settingsSelect,
  });
}

export async function updateSettings(
  userId: number,
  data: UpdateSettingsInput
) {
  await assertUserExists(userId);

  const settings = toSettingsWrite(data);

  return prisma.playerSettings.upsert({
    where: { userId },
    create: {
      userId,
      ...settings,
    },
    update: settings,
    select: settingsSelect,
  });
}
