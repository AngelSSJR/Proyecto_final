import { Router } from "express";

import { authenticateToken } from "../../middlewares/auth.middleware.js";
import { validate } from "../../middlewares/validate.js";
import { emptyQuerySchema } from "../../schemas/common.schemas.js";

import { getCatalogController } from "./catalog.controller.js";

const router = Router();

router.use(authenticateToken);

router.get(
  "/",
  validate({
    query: emptyQuerySchema,
    message: "Parámetros de consulta no permitidos",
  }),
  getCatalogController
);

export default router;
