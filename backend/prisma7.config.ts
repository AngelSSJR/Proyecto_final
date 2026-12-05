import { config as loadEnv } from "dotenv";
import { defineConfig, env } from "prisma/config";

if (process.env.PRISMA_SKIP_DOTENV !== "1") {
  loadEnv();
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
