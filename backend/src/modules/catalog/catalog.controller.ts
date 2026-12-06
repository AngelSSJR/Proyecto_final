import type {
  NextFunction,
  Request,
  Response,
} from "express";

import { getCatalog } from "./catalog.service.js";

export async function getCatalogController(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const catalog = await getCatalog();

    res.status(200).json(catalog);
  } catch (error) {
    next(error);
  }
}
