import { config as loadEnv } from "dotenv";
import { z } from "zod";

if (process.env.NODE_ENV !== "test") {
  loadEnv();
}

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;
const DEVELOPMENT_CORS_ORIGIN =
  "http://localhost:5173,http://127.0.0.1:5173";

const bodyLimitSchema = z
  .string()
  .min(1)
  .regex(
    /^\d+(?:\.\d+)?(?:b|kb|mb|gb)$/i,
    "BODY_LIMIT debe ser un tamaño válido, por ejemplo 100kb"
  );

const corsOriginSchema = z
  .string()
  .min(1, "CORS_ORIGIN no puede estar vacío")
  .refine(
    (value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean).length > 0,
    "CORS_ORIGIN debe incluir al menos un origen"
  )
  .refine(
    (value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean)
        .every((origin) => origin !== "*"),
    "CORS_ORIGIN no puede contener comodines (*)"
  );

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  PORT: z.coerce.number().int().positive().default(3001),

  DATABASE_URL: z.string().url(),

  JWT_SECRET: z.string().min(32),

  JWT_EXPIRES_IN: z
    .enum(["15m", "1h", "1d", "7d"])
    .default("1d"),

  JWT_ISSUER: z.string().min(1).default("battle-worlds"),

  JWT_AUDIENCE: z
    .string()
    .min(1)
    .default("battle-worlds-client"),

  CORS_ORIGIN: corsOriginSchema.optional(),

  BODY_LIMIT: bodyLimitSchema.default("100kb"),

  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),

  GLOBAL_RATE_LIMIT: z.coerce
    .number()
    .int()
    .positive()
    .default(300),

  GLOBAL_RATE_WINDOW_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(FIFTEEN_MINUTES_MS),

  LOGIN_RATE_LIMIT: z.coerce
    .number()
    .int()
    .positive()
    .default(5),

  LOGIN_RATE_WINDOW_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(FIFTEEN_MINUTES_MS),

  REGISTER_RATE_LIMIT: z.coerce
    .number()
    .int()
    .positive()
    .default(10),

  REGISTER_RATE_WINDOW_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(ONE_HOUR_MS),
})
  .superRefine((data, ctx) => {
    if (
      data.NODE_ENV === "production" &&
      data.CORS_ORIGIN === undefined
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["CORS_ORIGIN"],
        message: "CORS_ORIGIN es obligatorio en producción",
      });
    }
  })
  .transform((data) => ({
    ...data,
    CORS_ORIGIN: data.CORS_ORIGIN ?? DEVELOPMENT_CORS_ORIGIN,
  }));

export type Env = z.infer<typeof envSchema>;

export function parseEnv(
  source: NodeJS.ProcessEnv = process.env
): Env {
  return envSchema.parse(source);
}

export const env = parseEnv();

export const corsOrigins = env.CORS_ORIGIN.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
