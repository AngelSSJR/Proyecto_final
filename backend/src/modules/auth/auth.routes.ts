import { Router } from "express";

import {
  loginLimiter,
  registerLimiter,
} from "../../middlewares/rateLimiters.js";
import { validate } from "../../middlewares/validate.js";
import {
  loginController,
  registerController,
} from "./auth.controller.js";
import {
  loginSchema,
  registerSchema,
} from "./auth.schemas.js";

const router = Router();

router.post(
  "/register",
  registerLimiter,
  validate({
    body: registerSchema,
    message: "Datos de registro inválidos",
  }),
  registerController
);

router.post(
  "/login",
  loginLimiter,
  validate({
    body: loginSchema,
    message: "Datos de inicio de sesión inválidos",
  }),
  loginController
);

export default router;
