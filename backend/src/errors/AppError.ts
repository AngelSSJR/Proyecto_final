export interface AppErrorOptions {
  errors?: Record<string, string[]>;
  expose?: boolean;
  cause?: unknown;
}

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly errors: Record<string, string[]> | undefined;
  readonly expose: boolean;

  constructor(
    message: string,
    statusCode = 500,
    code = "INTERNAL_ERROR",
    options: AppErrorOptions = {}
  ) {
    super(message);

    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.errors = options.errors;
    this.expose = options.expose ?? statusCode < 500;

    if (options.cause !== undefined) {
      this.cause = options.cause;
    }
  }
}

export class ValidationError extends AppError {
  constructor(
    errors: Record<string, string[]>,
    message = "Datos de la solicitud inválidos"
  ) {
    super(message, 400, "VALIDATION_ERROR", {
      errors,
      expose: true,
    });
  }
}

export class BadRequestError extends AppError {
  constructor(
    message = "Solicitud inválida",
    code = "BAD_REQUEST"
  ) {
    super(message, 400, code, { expose: true });
  }
}

export class UnauthorizedError extends AppError {
  constructor(
    message = "No autorizado",
    code = "UNAUTHORIZED"
  ) {
    super(message, 401, code, { expose: true });
  }
}

export class InvalidCredentialsError extends AppError {
  constructor() {
    super(
      "Credenciales incorrectas",
      401,
      "INVALID_CREDENTIALS",
      { expose: true }
    );
  }
}

export class ForbiddenError extends AppError {
  constructor(
    message = "Acceso denegado",
    code = "FORBIDDEN"
  ) {
    super(message, 403, code, { expose: true });
  }
}

export class NotFoundError extends AppError {
  constructor(
    message = "Recurso no encontrado",
    code = "NOT_FOUND"
  ) {
    super(message, 404, code, { expose: true });
  }
}

export class ConflictError extends AppError {
  constructor(
    message = "Conflicto con el recurso",
    code = "CONFLICT"
  ) {
    super(message, 409, code, { expose: true });
  }
}

export class DuplicateUserError extends AppError {
  readonly field: "email" | "username";

  constructor(field: "email" | "username") {
    super(
      field === "email"
        ? "El correo electrónico ya está registrado"
        : "El nombre de usuario ya está en uso",
      409,
      "DUPLICATE_USER",
      { expose: true }
    );

    this.field = field;
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(
    message = "El cuerpo de la solicitud es demasiado grande",
    code = "PAYLOAD_TOO_LARGE"
  ) {
    super(message, 413, code, { expose: true });
  }
}

export class TooManyRequestsError extends AppError {
  constructor(
    message = "Demasiadas solicitudes. Inténtalo de nuevo más tarde.",
    code = "RATE_LIMITED"
  ) {
    super(message, 429, code, { expose: true });
  }
}
