import { Router } from "express";
import { loginLimiter } from "../../middlewares/loginLimiter.js";
import {
  loginController,
  registerController,
} from "./auth.controller.js";

const router = Router();

router.post("/register", registerController);
router.post("/login", loginLimiter, loginController);

export default router;
