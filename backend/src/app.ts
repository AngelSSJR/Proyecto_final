import express from "express";
import cors from "cors";

import authRoutes from "./modules/auth/auth.routes.js";
import { authenticateToken } from "./middlewares/auth.middleware.js";

const app = express();

app.use(cors());
app.use(express.json());

// Comprobación del servidor
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "OK",
    message: "BATTLE WORLDS API funcionando correctamente",
  });
});

// Rutas de autenticación
app.use("/api/auth", authRoutes);

// Ruta privada
app.get("/api/auth/me", authenticateToken, (req, res) => {
  res.status(200).json({
    message: "Autenticación verificada correctamente",
    userId: req.user?.userId,
  });
});

export default app;
