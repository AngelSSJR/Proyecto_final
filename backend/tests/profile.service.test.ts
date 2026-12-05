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

import { NotFoundError } from "../src/errors/AppError.js";
import {
  getProfile,
  getSettings,
  updateSettings,
} from "../src/modules/profile/profile.service.js";

const NOW = new Date("2026-12-05T12:00:00.000Z");

beforeEach(() => {
  vi.resetAllMocks();
});

describe("getProfile", () => {
  it("devuelve el perfil con select explícito sin passwordHash", async () => {
    const user = {
      id: 7,
      username: "jugador",
      email: "jugador@test.com",
      coins: 120,
      createdAt: NOW,
      updatedAt: NOW,
    };

    prismaMock.user.findUnique.mockResolvedValue(user);

    await expect(getProfile(7)).resolves.toEqual(user);

    const call = prismaMock.user.findUnique.mock.calls[0]?.[0];

    expect(call).toBeDefined();
    expect(call!.where).toEqual({ id: 7 });
    expect(call!.select).not.toHaveProperty("passwordHash");
  });

  it("rechaza un usuario inexistente", async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    await expect(getProfile(7)).rejects.toMatchObject({
      name: "NotFoundError",
      statusCode: 404,
      code: "USER_NOT_FOUND",
    });
  });
});

describe("getSettings", () => {
  it("devuelve settings existentes sin crear una fila nueva", async () => {
    const settings = {
      controlScheme: "WASD_JKLN",
      musicVolume: 80,
      sfxVolume: 100,
      masterVolume: 100,
      updatedAt: NOW,
    };

    prismaMock.user.findUnique.mockResolvedValue({ settings });

    await expect(getSettings(7)).resolves.toEqual(settings);
    expect(prismaMock.playerSettings.upsert).not.toHaveBeenCalled();
  });

  it("crea settings con defaults cuando el usuario existe pero no tiene fila", async () => {
    const settings = {
      controlScheme: "WASD_JKLN",
      musicVolume: 80,
      sfxVolume: 100,
      masterVolume: 100,
      updatedAt: NOW,
    };

    prismaMock.user.findUnique.mockResolvedValue({ settings: null });
    prismaMock.playerSettings.upsert.mockResolvedValue(settings);

    await expect(getSettings(7)).resolves.toEqual(settings);

    expect(prismaMock.playerSettings.upsert).toHaveBeenCalledWith({
      where: { userId: 7 },
      create: { userId: 7 },
      update: {},
      select: expect.any(Object),
    });
  });

  it("rechaza un usuario inexistente sin ejecutar upsert", async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    await expect(getSettings(7)).rejects.toBeInstanceOf(
      NotFoundError
    );
    expect(prismaMock.playerSettings.upsert).not.toHaveBeenCalled();
  });
});

describe("updateSettings", () => {
  it("actualiza settings existentes con los campos enviados", async () => {
    const settings = {
      controlScheme: "ARROWS_ASDF",
      musicVolume: 0,
      sfxVolume: 100,
      masterVolume: 50,
      updatedAt: NOW,
    };

    prismaMock.user.findUnique.mockResolvedValue({ id: 7 });
    prismaMock.playerSettings.upsert.mockResolvedValue(settings);

    await expect(
      updateSettings(7, {
        controlScheme: "ARROWS_ASDF",
        musicVolume: 0,
        sfxVolume: 100,
        masterVolume: 50,
      })
    ).resolves.toEqual(settings);

    expect(prismaMock.playerSettings.upsert).toHaveBeenCalledWith({
      where: { userId: 7 },
      create: {
        userId: 7,
        controlScheme: "ARROWS_ASDF",
        musicVolume: 0,
        sfxVolume: 100,
        masterVolume: 50,
      },
      update: {
        controlScheme: "ARROWS_ASDF",
        musicVolume: 0,
        sfxVolume: 100,
        masterVolume: 50,
      },
      select: expect.any(Object),
    });
  });

  it("no incluye campos no enviados en la escritura", async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: 7 });
    prismaMock.playerSettings.upsert.mockResolvedValue({
      controlScheme: "WASD_JKLN",
      musicVolume: 35,
      sfxVolume: 100,
      masterVolume: 100,
      updatedAt: NOW,
    });

    await updateSettings(7, { musicVolume: 35 });

    expect(prismaMock.playerSettings.upsert).toHaveBeenCalledWith({
      where: { userId: 7 },
      create: { userId: 7, musicVolume: 35 },
      update: { musicVolume: 35 },
      select: expect.any(Object),
    });
  });

  it("rechaza un usuario inexistente sin ejecutar upsert", async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    await expect(
      updateSettings(7, { musicVolume: 35 })
    ).rejects.toBeInstanceOf(NotFoundError);

    expect(prismaMock.playerSettings.upsert).not.toHaveBeenCalled();
  });
});
