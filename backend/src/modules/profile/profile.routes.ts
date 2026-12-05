import { Router } from "express";

import { authenticateToken } from "../../middlewares/auth.middleware.js";
import { validate } from "../../middlewares/validate.js";

import {
  getProfileController,
  getSettingsController,
  updateSettingsController,
} from "./profile.controller.js";
import { updateSettingsSchema } from "./profile.schemas.js";

const router = Router();

router.use(authenticateToken);

router.get("/", getProfileController);
router.get("/settings", getSettingsController);
router.patch(
  "/settings",
  validate({
    body: updateSettingsSchema,
    message: "Datos de configuración inválidos",
  }),
  updateSettingsController
);

export default router;
