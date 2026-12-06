import express from "express";
import cors from "cors";
import helmet from "helmet";

import { corsOptions } from "./config/cors.js";
import { env } from "./config/env.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import { globalLimiter } from "./middlewares/rateLimiters.js";
import { notFound } from "./middlewares/notFound.js";
import { requestId } from "./middlewares/requestId.js";
import { requestLogger } from "./middlewares/requestLogger.js";
import { authenticateToken } from "./middlewares/auth.middleware.js";
import authRoutes from "./modules/auth/auth.routes.js";
import catalogRoutes from "./modules/catalog/catalog.routes.js";
import profileRoutes from "./modules/profile/profile.routes.js";

const app = express();

app.disable("x-powered-by");
app.set(
  "trust proxy",
  env.TRUST_PROXY > 0 ? env.TRUST_PROXY : false
);

app.use(requestId);
app.use(requestLogger);
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);
app.use(cors(corsOptions));
app.use(globalLimiter);
app.use(express.json({ limit: env.BODY_LIMIT }));

// Comprobación del servidor
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "OK",
    message: "BATTLE WORLDS API funcionando correctamente",
  });
});

// Rutas de autenticación
app.use("/api/auth", authRoutes);

// Rutas de catálogo
app.use("/api/catalog", catalogRoutes);

// Rutas de perfil
app.use("/api/profile", profileRoutes);

// Ruta privada
app.get("/api/auth/me", authenticateToken, (req, res) => {
  res.status(200).json({
    message: "Autenticación verificada correctamente",
    userId: req.user?.userId,
  });
});

app.use(notFound);
app.use(errorHandler);

export default app;
