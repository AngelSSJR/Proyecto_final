import type { Request, Response } from "express";

import {
  loginSchema,
  registerSchema,
} from "./auth.schemas.js";

import {
  loginUser,
  registerUser,
} from "./auth.service.js";

export async function registerController(
  req: Request,
  res: Response
): Promise<void> {
  const validation = registerSchema.safeParse(req.body);

  if (!validation.success) {
    res.status(400).json({
      message: "Datos de registro inválidos",
      errors: validation.error.flatten().fieldErrors,
    });
    return;
  }

  try {
    const result = await registerUser(validation.data);

    res.status(201).json({
      message: "Usuario registrado correctamente",
      ...result,
    });
  } catch (error) {
    if (error instanceof Error) {
      if (
        error.message === "El correo electrónico ya está registrado" ||
        error.message === "El nombre de usuario ya está en uso"
      ) {
        res.status(409).json({ message: error.message });
        return;
      }
    }

    console.error("Error en el registro:", error);

    res.status(500).json({
      message: "Error interno al registrar el usuario",
    });
  }
}

export async function loginController(
  req: Request,
  res: Response
): Promise<void> {
  const validation = loginSchema.safeParse(req.body);

  if (!validation.success) {
    res.status(400).json({
      message: "Datos de inicio de sesión inválidos",
      errors: validation.error.flatten().fieldErrors,
    });
    return;
  }

  try {
    const result = await loginUser(validation.data);

    res.status(200).json({
      message: "Inicio de sesión exitoso",
      ...result,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "Credenciales incorrectas"
    ) {
      res.status(401).json({
        message: "Correo electrónico o contraseña incorrectos",
      });
      return;
    }

    console.error("Error en el inicio de sesión:", error);

    res.status(500).json({
      message: "Error interno al iniciar sesión",
    });
  }
}
