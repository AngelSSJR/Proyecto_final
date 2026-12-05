import type { Request, RequestHandler } from "express";
import type { ZodType } from "zod";

import { AppError, ValidationError } from "../errors/AppError.js";
import { formatZodErrors } from "../errors/zod.js";

export interface ValidationOptions {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
  message?: string;
}

const SOURCES = ["body", "params", "query"] as const;

export const validate = (
  schemas: ValidationOptions
): RequestHandler => {
  return (req, res, next) => {
    const validated: NonNullable<Request["validated"]> = {
      ...req.validated,
    };

    for (const source of SOURCES) {
      const schema = schemas[source];

      if (!schema) {
        continue;
      }

      const result = schema.safeParse(req[source]);

      if (!result.success) {
        next(
          new ValidationError(
            formatZodErrors(result.error),
            schemas.message ?? "Datos de la solicitud inválidos"
          )
        );
        return;
      }

      validated[source] = result.data;
    }

    req.validated = validated;

    if (validated.body !== undefined) {
      req.body = validated.body;
    }

    next();
  };
};

function getValidatedSource<T>(
  req: Request,
  source: (typeof SOURCES)[number]
): T {
  const value = req.validated?.[source];

  if (value === undefined) {
    throw new AppError(
      "Los datos validados de la solicitud no están disponibles",
      500,
      "VALIDATION_CONTEXT_MISSING",
      { expose: false }
    );
  }

  return value as T;
}

export function getValidatedBody<T>(req: Request): T {
  return getValidatedSource<T>(req, "body");
}

export function getValidatedParams<T>(req: Request): T {
  return getValidatedSource<T>(req, "params");
}

export function getValidatedQuery<T>(req: Request): T {
  return getValidatedSource<T>(req, "query");
}
