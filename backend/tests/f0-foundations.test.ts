import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/config/database.js", () => ({
  prisma: {},
}));

vi.mock("../src/modules/auth/auth.service.js", async () => {
  const { DuplicateUserError } = await import(
    "../src/errors/AppError.js"
  );

  return {
    DuplicateUserError,
    registerUser: vi.fn(),
    loginUser: vi.fn(),
  };
});

import app from "../src/app.js";
import { corsOrigins } from "../src/config/env.js";
import { errorHandler } from "../src/middlewares/errorHandler.js";
import { requestId } from "../src/middlewares/requestId.js";

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe("F0 errores y fundaciones", () => {
  it("responde 404 JSON para rutas inexistentes", async () => {
    const response = await request(app).get("/api/no-existe");

    expect(response.status).toBe(404);
    expect(response.headers["content-type"]).toContain(
      "application/json"
    );
    expect(response.body.code).toBe("NOT_FOUND");
    expect(response.body.message).toContain("Ruta no encontrada");
    expect(response.body.requestId).toBe(
      response.headers["x-request-id"]
    );
    expect(response.body.stack).toBeUndefined();
  });

  it("responde 400 JSON para JSON malformado", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send('{"email":');

    expect(response.status).toBe(400);
    expect(response.headers["content-type"]).toContain(
      "application/json"
    );
    expect(response.body.code).toBe("INVALID_JSON");
    expect(response.body.requestId).toBeDefined();
    expect(response.body.stack).toBeUndefined();
  });

  it("responde 415 JSON para charset no soportado", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .set(
        "Content-Type",
        "application/json; charset=iso-8859-1"
      )
      .send('{"email":"jugador@test.com","password":"Password123"}');

    expect(response.status).toBe(415);
    expect(response.headers["content-type"]).toContain(
      "application/json"
    );
    expect(response.body.code).toBe("UNSUPPORTED_MEDIA_TYPE");
    expect(response.body.message).not.toContain("charset");
    expect(response.body.requestId).toBeDefined();
    expect(response.body.stack).toBeUndefined();
  });

  it("responde 415 JSON para content-encoding no soportado", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .set("Content-Encoding", "compress")
      .send('{"email":"jugador@test.com","password":"Password123"}');

    expect(response.status).toBe(415);
    expect(response.headers["content-type"]).toContain(
      "application/json"
    );
    expect(response.body.code).toBe("UNSUPPORTED_MEDIA_TYPE");
    expect(response.body.message).not.toContain("encoding");
    expect(response.body.requestId).toBeDefined();
    expect(response.body.stack).toBeUndefined();
  });

  it("responde 413 JSON para payload demasiado grande", async () => {
    const limitedApp = express();

    limitedApp.use(requestId);
    limitedApp.use(express.json({ limit: "1kb" }));
    limitedApp.post("/limited", (_req, res) => {
      res.status(200).json({ ok: true });
    });
    limitedApp.use(errorHandler);

    const response = await request(limitedApp)
      .post("/limited")
      .set("Content-Type", "application/json")
      .send({ payload: "x".repeat(4096) });

    expect(response.status).toBe(413);
    expect(response.headers["content-type"]).toContain(
      "application/json"
    );
    expect(response.body.code).toBe("PAYLOAD_TOO_LARGE");
    expect(response.body.requestId).toBeDefined();
  });

  it("no filtra detalles internos en errores inesperados", async () => {
    const failingApp = express();

    failingApp.use(requestId);
    failingApp.get("/fail", () => {
      throw new Error("DATABASE_URL=postgresql://secreto");
    });
    failingApp.use(errorHandler);

    const response = await request(failingApp).get("/fail");

    expect(response.status).toBe(500);
    expect(response.body.code).toBe("INTERNAL_ERROR");
    expect(response.body.message).toBe(
      "Error interno del servidor"
    );
    expect(JSON.stringify(response.body)).not.toContain(
      "postgresql"
    );
    expect(JSON.stringify(response.body)).not.toContain(
      "secreto"
    );
    expect(response.body.stack).toBeUndefined();
  });

  it("aplica cabeceras de seguridad y oculta X-Powered-By", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.headers["x-content-type-options"]).toBe(
      "nosniff"
    );
    expect(response.headers["x-powered-by"]).toBeUndefined();
  });

  it("genera y expone X-Request-Id, y respeta uno válido", async () => {
    const generated = await request(app).get("/api/health");

    expect(generated.headers["x-request-id"]).toMatch(UUID_V4);

    const provided = await request(app)
      .get("/api/health")
      .set("X-Request-Id", "cliente-request-123");

    expect(provided.headers["x-request-id"]).toBe(
      "cliente-request-123"
    );
  });

  it("permite el origen configurado en CORS y su preflight", async () => {
    const origin =
      corsOrigins[0] ?? "http://localhost:5173";

    const response = await request(app)
      .options("/api/auth/login")
      .set("Origin", origin)
      .set("Access-Control-Request-Method", "POST")
      .set(
        "Access-Control-Request-Headers",
        "content-type,authorization"
      );

    expect(response.status).toBe(204);
    expect(response.headers["access-control-allow-origin"]).toBe(
      origin
    );
    expect(
      response.headers["access-control-allow-methods"]
    ).toContain("POST");
    expect(
      response.headers["access-control-allow-headers"].toLowerCase()
    ).toContain("content-type");
  });

  it("no emite cabecera CORS para orígenes no permitidos", async () => {
    const response = await request(app)
      .options("/api/auth/login")
      .set("Origin", "https://origen-no-permitido.invalid")
      .set("Access-Control-Request-Method", "POST");

    expect(
      response.headers["access-control-allow-origin"]
    ).toBeUndefined();
  });
});
