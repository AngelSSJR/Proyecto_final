import type { NextFunction, Request, Response } from "express";

import { getValidatedBody } from "../../middlewares/validate.js";

import type {
  LoginInput,
  RegisterInput,
} from "./auth.schemas.js";

import {
  loginUser,
  registerUser,
} from "./auth.service.js";

export async function registerController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = getValidatedBody<RegisterInput>(req);
    const result = await registerUser(data);

    res.status(201).json({
      message: "Usuario registrado correctamente",
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = getValidatedBody<LoginInput>(req);
    const result = await loginUser(data);

    res.status(200).json({
      message: "Inicio de sesión exitoso",
      ...result,
    });
  } catch (error) {
    next(error);
  }
}
