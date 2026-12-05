/** Usuario devuelto por el inicio de sesión. */
export interface AuthUser {
  id: number;
  username: string;
  email: string;
  coins: number;
}

/** Usuario devuelto durante el registro, serializado como JSON. */
export interface RegisteredAuthUser extends AuthUser {
  createdAt: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterResponse {
  message: string;
  user: RegisteredAuthUser;
  token: string;
}

export interface LoginResponse {
  message: string;
  user: AuthUser;
  token: string;
}

export interface AuthMeResponse {
  message: string;
  userId: number;
}

export type AuthValidationField = 'username' | 'email' | 'password';

/** Forma de los errores enviados por Zod en respuestas 400. */
export interface AuthApiErrorResponse {
  message: string;
  errors?: Partial<Record<AuthValidationField, string[]>>;
}
