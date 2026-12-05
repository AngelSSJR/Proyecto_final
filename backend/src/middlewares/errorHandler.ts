import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

import {
  AppError,
  PayloadTooLargeError,
  ValidationError,
} from "../errors/AppError.js";
import { formatZodErrors } from "../errors/zod.js";
import { logger } from "../utils/logger.js";

interface ErrorResponse {
  message: string;
  code: string;
  errors?: Record<string, string[]>;
  requestId: string;
}

function isPayloadTooLargeError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  const candidate = error as {
    status?: unknown;
    statusCode?: unknown;
    type?: unknown;
  };

  return (
    candidate.type === "entity.too.large" ||
    candidate.status === 413 ||
    candidate.statusCode === 413
  );
}

function isUnsupportedMediaTypeError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  const candidate = error as {
    status?: unknown;
    statusCode?: unknown;
    type?: unknown;
  };

  return (
    candidate.type === "charset.unsupported" ||
    candidate.type === "encoding.unsupported" ||
    candidate.status === 415 ||
    candidate.statusCode === 415
  );
}

function isMalformedJsonError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  const candidate = error as {
    type?: unknown;
    status?: unknown;
    body?: unknown;
  };

  return (
    candidate.type === "entity.parse.failed" ||
    (error instanceof SyntaxError &&
      candidate.status === 400 &&
      "body" in candidate)
  );
}

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  if (error instanceof ZodError) {
    return new ValidationError(formatZodErrors(error));
  }

  if (isPayloadTooLargeError(error)) {
    return new PayloadTooLargeError();
  }

  if (isUnsupportedMediaTypeError(error)) {
    return new AppError(
      "El tipo de contenido de la solicitud no es compatible",
      415,
      "UNSUPPORTED_MEDIA_TYPE",
      { expose: true }
    );
  }

  if (isMalformedJsonError(error)) {
    return new AppError(
      "El cuerpo de la solicitud no contiene JSON válido",
      400,
      "INVALID_JSON",
      { expose: true }
    );
  }

  return new AppError(
    "Error interno del servidor",
    500,
    "INTERNAL_ERROR",
    { expose: false, cause: error }
  );
}

function toPublicMessage(appError: AppError): string {
  if (appError.statusCode >= 500) {
    return "Error interno del servidor";
  }

  if (appError.code === "INVALID_CREDENTIALS") {
    return "Correo electrónico o contraseña incorrectos";
  }

  return appError.message;
}

export const errorHandler: ErrorRequestHandler = (
  error,
  req,
  res,
  next
) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const appError = toAppError(error);
  const requestId = req.requestId ?? "unknown";

  if (appError.statusCode >= 500) {
    logger.error("request_error", {
      requestId,
      method: req.method,
      path: req.path,
      status: appError.statusCode,
      code: appError.code,
      errorName:
        error instanceof Error ? error.name : typeof error,
    });
  }

  const body: ErrorResponse = {
    message: toPublicMessage(appError),
    code: appError.code,
    requestId,
  };

  if (appError.errors) {
    body.errors = appError.errors;
  }

  res.status(appError.statusCode).json(body);
};
