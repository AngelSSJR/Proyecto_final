import type {
  NextFunction,
  Request,
  Response,
} from "express";

import { UnauthorizedError } from "../../errors/AppError.js";

import {
  getUserCharacters,
  getUserProgress,
} from "./profile-read.service.js";

function getUserId(req: Request): number {
  const userId = req.user?.userId;

  if (userId === undefined) {
    throw new UnauthorizedError(
      "Token de autenticación requerido",
      "AUTH_TOKEN_REQUIRED"
    );
  }

  return userId;
}

export async function getUserCharactersController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const characters = await getUserCharacters(getUserId(req));

    res.status(200).json({ characters });
  } catch (error) {
    next(error);
  }
}

export async function getUserProgressController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const progress = await getUserProgress(getUserId(req));

    res.status(200).json({ progress });
  } catch (error) {
    next(error);
  }
}
