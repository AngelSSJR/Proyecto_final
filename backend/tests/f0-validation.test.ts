import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { errorHandler } from "../src/middlewares/errorHandler.js";
import { requestId } from "../src/middlewares/requestId.js";
import {
  getValidatedBody,
  getValidatedParams,
  getValidatedQuery,
  validate,
} from "../src/middlewares/validate.js";

interface ItemBody {
  name: string;
}

interface ItemParams {
  id: number;
}

interface ItemQuery {
  page: number;
}

const validationApp = express();

validationApp.use(requestId);
validationApp.use(express.json());
validationApp.post(
  "/items/:id",
  validate({
    body: z.object({
      name: z.string().trim().min(1),
    }),
    params: z.object({
      id: z.coerce.number().int().positive(),
    }),
    query: z.object({
      page: z.coerce.number().int().positive().default(1),
    }),
    message: "Datos inválidos",
  }),
  (req, res) => {
    res.status(200).json({
      body: getValidatedBody<ItemBody>(req),
      params: getValidatedParams<ItemParams>(req),
      query: getValidatedQuery<ItemQuery>(req),
    });
  }
);
validationApp.use(errorHandler);

describe("F0 validación reutilizable", () => {
  it("valida, transforma y expone body, params y query", async () => {
    const response = await request(validationApp)
      .post("/items/7?page=2")
      .send({ name: "  espada  ", extra: "ignorado" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      body: { name: "espada" },
      params: { id: 7 },
      query: { page: 2 },
    });
    expect(response.body.body.extra).toBeUndefined();
  });

  it("devuelve errores por campo para body inválido", async () => {
    const response = await request(validationApp)
      .post("/items/7")
      .send({ name: "   " });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Datos inválidos");
    expect(response.body.code).toBe("VALIDATION_ERROR");
    expect(response.body.errors.name).toBeDefined();
    expect(Array.isArray(response.body.errors.name)).toBe(true);
  });

  it("devuelve errores por campo para params inválidos", async () => {
    const response = await request(validationApp)
      .post("/items/abc")
      .send({ name: "espada" });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
    expect(response.body.errors.id).toBeDefined();
  });

  it("devuelve errores por campo para query inválida", async () => {
    const response = await request(validationApp)
      .post("/items/7?page=0")
      .send({ name: "espada" });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
    expect(response.body.errors.page).toBeDefined();
  });
});
