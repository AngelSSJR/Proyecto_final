import { describe, expect, it } from "vitest";

import { parseEnv } from "../src/config/env.js";

const BASE_ENV = {
  DATABASE_URL: "postgresql://test:test@localhost:5432/test",
  JWT_SECRET: "test-secret-with-at-least-32-characters",
};

describe("F0 configuración de CORS", () => {
  it("exige CORS_ORIGIN explícito en producción", () => {
    expect(() =>
      parseEnv({
        ...BASE_ENV,
        NODE_ENV: "production",
      })
    ).toThrow(/CORS_ORIGIN/);
  });

  it("rechaza CORS_ORIGIN vacío en producción", () => {
    expect(() =>
      parseEnv({
        ...BASE_ENV,
        NODE_ENV: "production",
        CORS_ORIGIN: "",
      })
    ).toThrow(/CORS_ORIGIN/);
  });

  it("rechaza CORS_ORIGIN con solo espacios en producción", () => {
    expect(() =>
      parseEnv({
        ...BASE_ENV,
        NODE_ENV: "production",
        CORS_ORIGIN: "   ",
      })
    ).toThrow(/CORS_ORIGIN/);
  });

  it("acepta CORS_ORIGIN explícito en producción", () => {
    const parsed = parseEnv({
      ...BASE_ENV,
      NODE_ENV: "production",
      CORS_ORIGIN: "https://juego.example,https://admin.example",
    });

    expect(parsed.CORS_ORIGIN).toBe(
      "https://juego.example,https://admin.example"
    );
  });

  it("mantiene los orígenes locales por defecto fuera de producción", () => {
    const parsed = parseEnv({
      ...BASE_ENV,
      NODE_ENV: "development",
    });

    expect(parsed.CORS_ORIGIN).toBe(
      "http://localhost:5173,http://127.0.0.1:5173"
    );
  });
});
