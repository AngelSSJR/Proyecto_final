import type { AuthUser } from '../types/auth';

export interface AuthSession {
  readonly user: Readonly<AuthUser>;
  readonly token: string;
}

export type AuthSessionChangeListener = (session: AuthSession | null) => void;

let activeSession: AuthSession | null = null;
const listeners = new Set<AuthSessionChangeListener>();

function notifySessionChange(): void {
  for (const listener of listeners) {
    try {
      listener(activeSession
        ? { user: { ...activeSession.user }, token: activeSession.token }
        : null);
    } catch (error) {
      console.error('Error al notificar el cambio de sesión:', error);
    }
  }
}

/** Guarda en memoria el usuario y el JWT recibidos del backend. */
export function setAuthSession(user: AuthUser, token: string): void {
  activeSession = {
    user: { ...user },
    token,
  };
  notifySessionChange();
}

/** Indica si hay una sesión autenticada en memoria. */
export function hasActiveSession(): boolean {
  return activeSession !== null;
}

/** Devuelve el usuario actual o null si no hay sesión. */
export function getCurrentUser(): AuthUser | null {
  return activeSession ? { ...activeSession.user } : null;
}

/** Devuelve el JWT actual o null si no hay sesión. */
export function getAuthToken(): string | null {
  return activeSession?.token ?? null;
}

/** Limpia la sesión en memoria y notifica a los suscriptores. */
export function clearAuthSession(): void {
  activeSession = null;
  notifySessionChange();
}

/** Suscribe un listener tipado; devuelve una función para cancelar la suscripción. */
export function subscribeToAuthSessionChanges(
  listener: AuthSessionChangeListener
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
