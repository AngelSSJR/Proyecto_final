import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";

import { env } from "../config/env.js";
import { UnauthorizedError } from "../errors/AppError.js";

declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: number;
      };
    }
  }
}

function isValidUserId(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value > 0
  );
}

export const authenticateToken: RequestHandler = (
  req,
  _res,
  next
) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    next(
      new UnauthorizedError(
        "Token de autenticación requerido",
        "AUTH_TOKEN_REQUIRED"
      )
    );
    return;
  }

  const token = authHeader.slice("Bearer ".length).trim();

  if (!token) {
    next(new UnauthorizedError("Token inválido"));
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });

    if (
      typeof decoded === "string" ||
      typeof decoded.exp !== "number" ||
      !isValidUserId(decoded.userId)
    ) {
      next(new UnauthorizedError("Token inválido"));
      return;
    }

    req.user = {
      userId: decoded.userId,
    };

    next();
  } catch {
    next(
      new UnauthorizedError("Token inválido o expirado")
    );
  }
};
