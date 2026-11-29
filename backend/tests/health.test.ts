import { describe, it, expect, vi } from "vitest";
import request from "supertest";

// Evitamos conectar con la base de datos durante las pruebas.
vi.mock("../src/config/database.js", () => ({
  prisma: {},
}));

import app from "../src/app.js";

describe("GET /api/health", () => {
  it("debe responder con estado 200 y confirmar que la API funciona", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      status: "OK",
      message: "BATTLE WORLDS API funcionando correctamente",
    });
  });
});
