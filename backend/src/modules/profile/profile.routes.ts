import { Router } from "express";

import { authenticateToken } from "../../middlewares/auth.middleware.js";
import { validate } from "../../middlewares/validate.js";
import { emptyQuerySchema } from "../../schemas/common.schemas.js";

import {
  getProfileController,
  getSettingsController,
  updateSettingsController,
} from "./profile.controller.js";
import {
  getUserCharactersController,
  getUserProgressController,
} from "./profile-read.controller.js";
import { updateSettingsSchema } from "./profile.schemas.js";

const router = Router();

router.use(authenticateToken);

router.get("/", getProfileController);
router.get("/settings", getSettingsController);
router.get(
  "/characters",
  validate({
    query: emptyQuerySchema,
    message: "Parámetros de consulta no permitidos",
  }),
  getUserCharactersController
);
router.get(
  "/progress",
  validate({
    query: emptyQuerySchema,
    message: "Parámetros de consulta no permitidos",
  }),
  getUserProgressController
);
router.patch(
  "/settings",
  validate({
    body: updateSettingsSchema,
    message: "Datos de configuración inválidos",
  }),
  updateSettingsController
);

export default router;
