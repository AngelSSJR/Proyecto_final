import type { RequestHandler } from "express";

import { NotFoundError } from "../errors/AppError.js";

export const notFound: RequestHandler = (req, _res, next) => {
  next(
    new NotFoundError(
      `Ruta no encontrada: ${req.method} ${req.path}`
    )
  );
};
