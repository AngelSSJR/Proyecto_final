const TEST_ENV = {
  NODE_ENV: "test",
  PORT: "3001",
  DATABASE_URL:
    "postgresql://test:test@localhost:5432/battle_worlds_test?schema=public",
  JWT_SECRET: "test-secret-with-at-least-32-characters",
  JWT_EXPIRES_IN: "1h",
  JWT_ISSUER: "battle-worlds-test",
  JWT_AUDIENCE: "battle-worlds-test-client",
  CORS_ORIGIN: "http://localhost:5173,http://127.0.0.1:5173",
  BODY_LIMIT: "100kb",
  TRUST_PROXY: "0",
  GLOBAL_RATE_LIMIT: "300",
  GLOBAL_RATE_WINDOW_MS: "900000",
  LOGIN_RATE_LIMIT: "5",
  LOGIN_RATE_WINDOW_MS: "900000",
  REGISTER_RATE_LIMIT: "10",
  REGISTER_RATE_WINDOW_MS: "3600000",
} as const;

for (const [key, value] of Object.entries(TEST_ENV)) {
  process.env[key] = value;
}
