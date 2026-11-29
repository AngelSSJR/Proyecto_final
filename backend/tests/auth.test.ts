import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../src/config/database.js", () => ({
  prisma: {},
}));

vi.mock("../src/modules/auth/auth.service.js", () => {
  class DuplicateUserError extends Error {
    constructor(field: "email" | "username") {
      super(
        field === "email"
          ? "El correo electrónico ya está registrado"
          : "El nombre de usuario ya está en uso"
      );
      this.name = "DuplicateUserError";
    }
  }

  return {
    DuplicateUserError,
    registerUser: vi.fn(),
    loginUser: vi.fn(),
  };
});

import app from "../src/app.js";
import {
  DuplicateUserError,
  loginUser,
  registerUser,
} from "../src/modules/auth/auth.service.js";

const mockedRegisterUser = vi.mocked(registerUser);
const mockedLoginUser = vi.mocked(loginUser);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/auth/register", () => {
  it("debe registrar un usuario correctamente", async () => {
    mockedRegisterUser.mockResolvedValue({
      user: {
        id: 1,
        username: "jugador_test",
        email: "jugador@test.com",
        coins: 0,
        createdAt: new Date("2026-11-29T12:00:00.000Z"),
      },
      token: "token-de-prueba",
    });

    const response = await request(app)
      .post("/api/auth/register")
      .send({
        username: "jugador_test",
        email: "jugador@test.com",
        password: "Password123",
      });

    expect(response.status).toBe(201);
    expect(response.body.message).toBe(
      "Usuario registrado correctamente"
    );
    expect(response.body.user.username).toBe("jugador_test");
    expect(response.body.token).toBe("token-de-prueba");
  });

  it("debe rechazar datos de registro inválidos", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        username: "ab",
        email: "correo-invalido",
        password: "123",
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Datos de registro inválidos"
    );
    expect(mockedRegisterUser).not.toHaveBeenCalled();
  });

  it("debe rechazar un usuario o correo duplicado", async () => {
    mockedRegisterUser.mockRejectedValue(
      new DuplicateUserError("email")
    );

    const response = await request(app)
      .post("/api/auth/register")
      .send({
        username: "jugador_nuevo",
        email: "jugador@test.com",
        password: "Password123",
      });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      "El correo electrónico ya está registrado"
    );
  });
});

describe("POST /api/auth/login", () => {
  it("debe iniciar sesión correctamente", async () => {
    mockedLoginUser.mockResolvedValue({
      user: {
        id: 1,
        username: "jugador_test",
        email: "jugador@test.com",
        coins: 100,
      },
      token: "token-de-prueba",
    });

    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "jugador@test.com",
        password: "Password123",
      });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe(
      "Inicio de sesión exitoso"
    );
    expect(response.body.user.username).toBe("jugador_test");
    expect(response.body.token).toBe("token-de-prueba");
  });

  it("debe rechazar datos de inicio de sesión inválidos", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "correo-invalido",
        password: "",
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Datos de inicio de sesión inválidos"
    );
    expect(mockedLoginUser).not.toHaveBeenCalled();
  });

  it("debe rechazar credenciales incorrectas", async () => {
    mockedLoginUser.mockRejectedValue(
      new Error("Credenciales incorrectas")
    );

    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "jugador@test.com",
        password: "incorrecta",
      });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe(
      "Correo electrónico o contraseña incorrectos"
    );
  });
});
