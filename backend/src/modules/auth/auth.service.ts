import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import { prisma } from "../../config/database.js";
import { env } from "../../config/env.js";

import type {
  LoginInput,
  RegisterInput,
} from "./auth.schemas.js";

const SALT_ROUNDS = 12;

function generateToken(userId: number): string {
  return jwt.sign(
    { userId },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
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
    throw new Error(
      existingUser.email === data.email
        ? "El correo electrónico ya está registrado"
        : "El nombre de usuario ya está en uso"
    );
  }

  const passwordHash = await bcrypt.hash(
    data.password,
    SALT_ROUNDS
  );

  const user = await prisma.user.create({
    data: {
      username: data.username,
      email: data.email,
      passwordHash,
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
}

export async function loginUser(data: LoginInput) {
  const user = await prisma.user.findUnique({
    where: {
      email: data.email,
    },
  });

  if (!user) {
    throw new Error("Credenciales incorrectas");
  }

  const passwordMatches = await bcrypt.compare(
    data.password,
    user.passwordHash
  );

  if (!passwordMatches) {
    throw new Error("Credenciales incorrectas");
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
