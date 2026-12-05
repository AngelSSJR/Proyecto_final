import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const backendRoot = fileURLToPath(new URL("..", import.meta.url));
const prismaCli = fileURLToPath(
  new URL("../node_modules/prisma/build/index.js", import.meta.url)
);

const result = spawnSync(
  process.execPath,
  [
    prismaCli,
    "generate",
    "--config",
    "prisma7.config.ts",
  ],
  {
    cwd: backendRoot,
    stdio: "inherit",
    env: {
      ...process.env,
      PRISMA_SKIP_DOTENV: "1",
      DATABASE_URL:
        "postgresql://prisma:prisma@localhost:5432/prisma?schema=public",
    },
  }
);

if (result.error) {
  console.error(
    `No se pudo ejecutar el Prisma local: ${result.error.message}`
  );
  process.exit(1);
}

process.exit(result.status ?? 1);
