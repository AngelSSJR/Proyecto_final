import {
  rateLimit,
  type Options,
  type RateLimitExceededEventHandler,
} from "express-rate-limit";

import { env } from "../config/env.js";
import { TooManyRequestsError } from "../errors/AppError.js";

function exceededHandler(
  message: string
): RateLimitExceededEventHandler {
  return (_req, res, next, options) => {
    res.setHeader(
      "Retry-After",
      String(Math.ceil(options.windowMs / 1000))
    );

    next(new TooManyRequestsError(message));
  };
}

export function createGlobalLimiter(
  overrides: Partial<Options> = {}
) {
  return rateLimit({
    windowMs: env.GLOBAL_RATE_WINDOW_MS,
    limit: env.GLOBAL_RATE_LIMIT,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: (req) =>
      req.method === "OPTIONS" ||
      req.path === "/api/health" ||
      req.path === "/api/health/",
    handler: exceededHandler(
      "Demasiadas solicitudes. Inténtalo de nuevo más tarde."
    ),
    ...overrides,
  });
}

export function createLoginLimiter(
  overrides: Partial<Options> = {}
) {
  return rateLimit({
    windowMs: env.LOGIN_RATE_WINDOW_MS,
    limit: env.LOGIN_RATE_LIMIT,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    handler: exceededHandler(
      "Demasiados intentos de inicio de sesión. Inténtalo de nuevo más tarde."
    ),
    ...overrides,
  });
}

export function createRegisterLimiter(
  overrides: Partial<Options> = {}
) {
  return rateLimit({
    windowMs: env.REGISTER_RATE_WINDOW_MS,
    limit: env.REGISTER_RATE_LIMIT,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: exceededHandler(
      "Demasiados intentos de registro. Inténtalo de nuevo más tarde."
    ),
    ...overrides,
  });
}

export function createRateLimiters() {
  return {
    global: createGlobalLimiter(),
    login: createLoginLimiter(),
    register: createRegisterLimiter(),
  };
}

export const globalLimiter = createGlobalLimiter();
export const loginLimiter = createLoginLimiter();
export const registerLimiter = createRegisterLimiter();
