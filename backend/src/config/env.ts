import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3001),

  DATABASE_URL: z.string().url(),

  JWT_SECRET: z.string().min(32),

  JWT_EXPIRES_IN: z
    .enum(["15m", "1h", "1d", "7d"])
    .default("1d"),
});

export const env = envSchema.parse(process.env);
