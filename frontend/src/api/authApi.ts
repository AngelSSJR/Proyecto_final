import { apiRequest } from './apiClient';
import type {
  AuthMeResponse,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
} from '../types/auth';

export function register(request: RegisterRequest, signal?: AbortSignal): Promise<RegisterResponse> {
  return apiRequest<RegisterResponse>('/api/auth/register', {
    method: 'POST',
    body: request,
    signal,
  });
}

export function login(request: LoginRequest, signal?: AbortSignal): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: request,
    signal,
  });
}

export function getCurrentUser(token: string): Promise<AuthMeResponse> {
  return apiRequest<AuthMeResponse>('/api/auth/me', { token });
}
