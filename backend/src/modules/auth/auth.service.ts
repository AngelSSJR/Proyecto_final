import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/database.js";
import { env } from "../../config/env.js";
import {
  DuplicateUserError,
  InvalidCredentialsError,
} from "../../errors/AppError.js";

import type {
  LoginInput,
  RegisterInput,
} from "./auth.schemas.js";

export { DuplicateUserError };

const SALT_ROUNDS = 12;

function handleDuplicateUserError(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    const target = error.meta?.target;

    if (
      Array.isArray(target) &&
      target.some((field) =>
        ["email", "username"].includes(String(field))
      )
    ) {
      const field = target.some((value) => String(value).includes("email"))
        ? "email"
        : "username";

      throw new DuplicateUserError(field);
    }
  }

  throw error;
}

function generateToken(userId: number): string {
  return jwt.sign(
    { userId },
    env.JWT_SECRET,
    {
      algorithm: "HS256",
      expiresIn: env.JWT_EXPIRES_IN,
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    }
  );
}

export async function registerUser(data: RegisterInput) {
  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [
        { email: data.email },
        { username: data.username },
      ],
    },
    select: {
      email: true,
      username: true,
    },
  });

  if (existingUser) {
    throw new DuplicateUserError(
      existingUser.email === data.email ? "email" : "username"
    );
  }

  const passwordHash = await bcrypt.hash(
    data.password,
    SALT_ROUNDS
  );

  try {
    const user = await prisma.user.create({
      data: {
        username: data.username,
        email: data.email,
        passwordHash,
        settings: {
          create: {},
        },
      },
      select: {
        id: true,
        username: true,
        email: true,
        coins: true,
        createdAt: true,
      },
    });

    return {
      user,
      token: generateToken(user.id),
    };
  } catch (error) {
    handleDuplicateUserError(error);
  }
}

export async function loginUser(data: LoginInput) {
  const user = await prisma.user.findUnique({
    where: {
      email: data.email,
    },
  });

  if (!user) {
    throw new InvalidCredentialsError();
  }

  const passwordMatches = await bcrypt.compare(
    data.password,
    user.passwordHash
  );

  if (!passwordMatches) {
    throw new InvalidCredentialsError();
  }

  return {
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      coins: user.coins,
    },
    token: generateToken(user.id),
  };
}
