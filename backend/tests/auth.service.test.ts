import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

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

import { Prisma } from "../generated/prisma/client.js";
import { env } from "../src/config/env.js";

import {
  DuplicateUserError,
  registerUser,
  loginUser,
} from "../src/modules/auth/auth.service.js";

beforeEach(() => {
  vi.resetAllMocks();
});

describe("registerUser", () => {
  const registerData = {
    username: "jugador_test",
    email: "jugador@test.com",
    password: "Password123",
  };

  it("debe registrar un usuario y cifrar su contraseña", async () => {
    prismaMock.user.findFirst.mockResolvedValue(null);

    prismaMock.user.create.mockImplementation(async (args) => ({
      id: 1,
      username: args.data.username,
      email: args.data.email,
      coins: 0,
      createdAt: new Date(),
    }));

    const result = await registerUser(registerData);

    expect(result.user.username).toBe("jugador_test");

    const createCall = prismaMock.user.create.mock.calls[0]?.[0];

    expect(createCall).toBeDefined();

    const passwordHash = createCall!.data.passwordHash;

    expect(createCall!.data.settings).toEqual({
      create: {},
    });

    expect(passwordHash).not.toBe(registerData.password);

    expect(
      await bcrypt.compare(registerData.password, passwordHash)
    ).toBe(true);

    expect(
      jwt.verify(result.token, env.JWT_SECRET)
    ).toMatchObject({ userId: 1 });
  });

  it("debe rechazar un correo electrónico duplicado", async () => {
    prismaMock.user.findFirst.mockResolvedValue({
      email: registerData.email,
      username: "otro_usuario",
    });

    await expect(registerUser(registerData)).rejects.toThrow(
      DuplicateUserError
    );

    expect(prismaMock.user.create).not.toHaveBeenCalled();
  });

  it("debe rechazar un nombre de usuario duplicado", async () => {
    prismaMock.user.findFirst.mockResolvedValue({
      email: "otro@test.com",
      username: registerData.username,
    });

    await expect(registerUser(registerData)).rejects.toThrow(
      DuplicateUserError
    );

    expect(prismaMock.user.create).not.toHaveBeenCalled();
  });

  it("debe convertir un error P2002 de Prisma en DuplicateUserError", async () => {
    prismaMock.user.findFirst.mockResolvedValue(null);

    const prismaError = new Prisma.PrismaClientKnownRequestError(
      "Unique constraint failed",
      {
        code: "P2002",
        clientVersion: "7.10.1",
        meta: {
          target: ["email"],
        },
      }
    );

    prismaMock.user.create.mockRejectedValue(prismaError);

    await expect(registerUser(registerData)).rejects.toThrow(
      "El correo electrónico ya está registrado"
    );
  });
});

describe("loginUser", () => {
  it("debe iniciar sesión con credenciales correctas", async () => {
    const passwordHash = await bcrypt.hash("Password123", 4);

    prismaMock.user.findUnique.mockResolvedValue({
      id: 1,
      username: "jugador_test",
      email: "jugador@test.com",
      passwordHash,
      coins: 100,
    });

    const result = await loginUser({
      email: "jugador@test.com",
      password: "Password123",
    });

    expect(result.user.username).toBe("jugador_test");
    expect(result.user.coins).toBe(100);

    expect(
      jwt.verify(result.token, env.JWT_SECRET)
    ).toMatchObject({ userId: 1 });
  });

  it("debe rechazar una contraseña incorrecta", async () => {
    const passwordHash = await bcrypt.hash("Password123", 4);

    prismaMock.user.findUnique.mockResolvedValue({
      id: 1,
      username: "jugador_test",
      email: "jugador@test.com",
      passwordHash,
      coins: 100,
    });

    await expect(
      loginUser({
        email: "jugador@test.com",
        password: "Incorrecta123",
      })
    ).rejects.toThrow("Credenciales incorrectas");
  });

  it("debe rechazar un usuario inexistente", async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    await expect(
      loginUser({
        email: "inexistente@test.com",
        password: "Password123",
      })
    ).rejects.toThrow("Credenciales incorrectas");
  });
});
