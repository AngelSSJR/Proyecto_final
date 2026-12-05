import type {
  NextFunction,
  Request,
  Response,
} from "express";

import { UnauthorizedError } from "../../errors/AppError.js";
import { getValidatedBody } from "../../middlewares/validate.js";

import type { UpdateSettingsInput } from "./profile.schemas.js";
import {
  getProfile,
  getSettings,
  updateSettings,
} from "./profile.service.js";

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

export async function getProfileController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await getProfile(getUserId(req));

    res.status(200).json({ user });
  } catch (error) {
    next(error);
  }
}

export async function getSettingsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const settings = await getSettings(getUserId(req));

    res.status(200).json({ settings });
  } catch (error) {
    next(error);
  }
}

export async function updateSettingsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = getValidatedBody<UpdateSettingsInput>(req);
    const settings = await updateSettings(getUserId(req), data);

    res.status(200).json({ settings });
  } catch (error) {
    next(error);
  }
}
