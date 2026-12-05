import './auth.css';
import { audioManager } from '../../audio/audioManager';
import { ApiConnectionError, ApiError } from '../../api/apiClient';
import { login, register } from '../../api/authApi';
import { setAuthSession } from '../../auth/authSession';
import type { AuthUser } from '../../types/auth';

/** Campos válidos del formulario de inicio de sesión. */
interface LoginFormData {
  email: string;
  password: string;
}
/** Campos válidos del formulario de registro. */
interface RegisterFormData {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
}

/** Resultado de validación de un campo. */
interface FieldValidation {
  valid: boolean;
  message: string;
}

/** Selecciona el primer elemento que coincida con el selector dentro del root. */
function qs<K extends HTMLElement = HTMLElement>(
  root: Element,
  selector: string
): K | null {
  return root.querySelector<K>(selector);
}

/** Muestra u oculta un mensaje de error bajo un campo. */
function setFieldError(
  input: HTMLInputElement,
  message: string
): void {
  const field = input.closest<HTMLElement>('.auth__field');
  const error = field?.querySelector<HTMLElement>('.auth__error');
  if (!error) return;

  if (message) {
    input.setAttribute('aria-invalid', 'true');
    error.textContent = message;
  } else {
    input.removeAttribute('aria-invalid');
    error.textContent = '';
  }
}

/** Valida un campo de correo electrónico. */
function validateEmail(value: string): FieldValidation {
  const trimmed = value.trim();
  if (!trimmed) {
    return { valid: false, message: 'El correo electrónico es obligatorio.' };
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(trimmed)) {
    return { valid: false, message: 'Introduce un correo electrónico válido.' };
  }
  return { valid: true, message: '' };
}

/** Valida un campo de contraseña. */
function validatePassword(value: string): FieldValidation {
  if (!value) {
    return { valid: false, message: 'La contraseña es obligatoria.' };
  }
  return { valid: true, message: '' };
}

/** Valida la longitud y el límite UTF-8 que aplica el registro del backend. */
function validateRegistrationPassword(value: string): FieldValidation {
  if (value.length < 8) {
    return { valid: false, message: 'La contraseña debe tener al menos 8 caracteres.' };
  }
  if (new TextEncoder().encode(value).length > 72) {
    return { valid: false, message: 'La contraseña no puede superar 72 bytes UTF-8.' };
  }
  return { valid: true, message: '' };
}

/** Valida un campo de nombre de usuario. */
function validateUsername(value: string): FieldValidation {
  const trimmed = value.trim();
  if (!trimmed) {
    return { valid: false, message: 'El nombre de usuario es obligatorio.' };
  }
  if (trimmed.length < 3) {
    return { valid: false, message: 'El nombre de usuario debe tener al menos 3 caracteres.' };
  }
  if (trimmed.length > 20) {
    return { valid: false, message: 'El nombre de usuario no puede superar 20 caracteres.' };
  }
  if (!/^[a-zA-Z0-9_]+$/.test(trimmed)) {
    return { valid: false, message: 'El usuario solo puede contener letras, números y guion bajo.' };
  }
  return { valid: true, message: '' };
}

/** Valida que dos contraseñas coincidan. */
function validateConfirmPassword(
  password: string,
  confirm: string
): FieldValidation {
  if (!confirm) {
    return { valid: false, message: 'Confirma tu contraseña.' };
  }
  if (password !== confirm) {
    return { valid: false, message: 'Las contraseñas no coinciden.' };
  }
  return { valid: true, message: '' };
}

/** Monta la pantalla de autenticación y devuelve su ciclo de limpieza. */
export function mountAuthScreen(root: HTMLElement, onClose: () => void): () => void {
  const existing = root.querySelector<HTMLElement>('.auth');
  if (existing) {
    existing.remove();
  }

  const screen = document.createElement('section');
  screen.className = 'auth';
  screen.setAttribute('aria-label', 'Pantalla de autenticación');

  screen.innerHTML = `
    <div class="auth__overlay" aria-hidden="true"></div>
    <button class="auth__close" type="button" aria-label="Volver a la bienvenida" title="Volver a la bienvenida">×</button>
    <div class="auth__frame">
      <header class="auth__identity" aria-label="Identidad de BATTLE WORLDS">
        <p class="auth__eyebrow">LAS CRÓNICAS DEL MULTIVERSO</p>
        <h1 class="auth__wordmark">BATTLE <span>WORLDS</span></h1>
        <p class="auth__wordmark-note">Tratamiento tipográfico provisional · logo oficial pendiente</p>
        <span class="auth__rule" aria-hidden="true"></span>
        <p class="auth__chapter">Elige tu destino. Entra en la arena.</p>
      </header>
      <div class="auth__card">
      <div class="auth__tabs" role="tablist" aria-label="Tipo de acceso">
        <button id="auth-login-tab" class="auth__tab auth__tab--active" type="button" role="tab" aria-selected="true" aria-controls="auth-login-panel" tabindex="0">INICIAR SESIÓN</button>
        <button id="auth-register-tab" class="auth__tab" type="button" role="tab" aria-selected="false" aria-controls="auth-register-panel" tabindex="-1">CREAR CUENTA</button>
      </div>

      <form id="auth-login-panel" class="auth__form auth__form--login" role="tabpanel" aria-labelledby="auth-login-tab" novalidate autocomplete="on">
        <div class="auth__field">
          <label class="auth__label" for="auth-login-email">Correo electrónico</label>
          <input id="auth-login-email" type="email" class="auth__input" name="email"
            placeholder="correo@ejemplo.com" required autocomplete="email" aria-describedby="auth-login-email-error">
          <span id="auth-login-email-error" class="auth__error" aria-live="polite" aria-atomic="true"></span>
        </div>
        <div class="auth__field">
          <label class="auth__label" for="auth-login-password">Contraseña</label>
          <input id="auth-login-password" type="password" class="auth__input" name="password"
            placeholder="••••••••" required autocomplete="current-password" aria-describedby="auth-login-password-error">
          <button class="auth__password-toggle" type="button" data-password-target="auth-login-password" aria-controls="auth-login-password" aria-pressed="false">Mostrar contraseña</button>
          <span id="auth-login-password-error" class="auth__error" aria-live="polite" aria-atomic="true"></span>
        </div>
        <button class="auth__submit" type="submit">INICIAR SESIÓN</button>
        <p class="auth__switch">¿No tienes cuenta?
          <button type="button" class="auth__switch-link" data-form="register">Crear cuenta</button>
        </p>
      </form>

      <form id="auth-register-panel" class="auth__form auth__form--register auth__form--hidden" role="tabpanel" aria-labelledby="auth-register-tab" hidden novalidate autocomplete="on">
        <div class="auth__field">
          <label class="auth__label" for="auth-register-username">Nombre de usuario</label>
          <input id="auth-register-username" type="text" class="auth__input" name="username"
            placeholder="usuario" required autocomplete="username" aria-describedby="auth-register-username-error">
          <span id="auth-register-username-error" class="auth__error" aria-live="polite" aria-atomic="true"></span>
        </div>
        <div class="auth__field">
          <label class="auth__label" for="auth-register-email">Correo electrónico</label>
          <input id="auth-register-email" type="email" class="auth__input" name="email"
            placeholder="correo@ejemplo.com" required autocomplete="email" aria-describedby="auth-register-email-error">
          <span id="auth-register-email-error" class="auth__error" aria-live="polite" aria-atomic="true"></span>
        </div>
        <div class="auth__field">
          <label class="auth__label" for="auth-register-password">Contraseña</label>
          <input id="auth-register-password" type="password" class="auth__input" name="password"
            placeholder="••••••••" required autocomplete="new-password" aria-describedby="auth-register-password-error">
          <button class="auth__password-toggle" type="button" data-password-target="auth-register-password" aria-controls="auth-register-password" aria-pressed="false">Mostrar contraseña</button>
          <span id="auth-register-password-error" class="auth__error" aria-live="polite" aria-atomic="true"></span>
        </div>
        <div class="auth__field">
          <label class="auth__label" for="auth-register-confirm-password">Confirmar contraseña</label>
          <input id="auth-register-confirm-password" type="password" class="auth__input" name="confirmPassword"
            placeholder="••••••••" required autocomplete="new-password" aria-describedby="auth-register-confirm-password-error">
          <button class="auth__password-toggle" type="button" data-password-target="auth-register-confirm-password" aria-controls="auth-register-confirm-password" aria-pressed="false">Mostrar contraseña</button>
          <span id="auth-register-confirm-password-error" class="auth__error" aria-live="polite" aria-atomic="true"></span>
        </div>
        <button class="auth__submit" type="submit">CREAR CUENTA</button>
        <p class="auth__switch">¿Ya tienes cuenta?
          <button type="button" class="auth__switch-link" data-form="login">Iniciar sesión</button>
        </p>
      </form>

      <p class="auth__status" role="status" aria-live="polite" aria-atomic="true"></p>
      </div>
    </div>
  `;

  root.replaceChildren(screen);
  const lifetime = new AbortController();
  let isMounted = true;
  let activeRequest: AbortController | null = null;

  /* Referencias del DOM ya montado. */
  const loginForm = qs<HTMLFormElement>(screen, '.auth__form--login');
  const registerForm = qs<HTMLFormElement>(screen, '.auth__form--register');
  const loginTab = qs<HTMLButtonElement>(screen, '.auth__tab--active');
  const registerTab = qs<HTMLButtonElement>(screen, '.auth__tab:not(.auth__tab--active)');
  const closeButton = qs<HTMLButtonElement>(screen, '.auth__close');
  const switchLinks = screen.querySelectorAll<HTMLButtonElement>('.auth__switch-link');
  const status = qs<HTMLParagraphElement>(screen, '.auth__status');

  if (!loginForm || !registerForm || !loginTab || !registerTab || !closeButton || !status) {
    throw new Error('No se pudo inicializar la pantalla de autenticación');
  }

  /* Referencias no-null para usar dentro de closures. */
  const $loginForm = loginForm!;
  const $registerForm = registerForm!;
  const $loginTab = loginTab!;
  const $registerTab = registerTab!;
  const $status = status!;

  let activeForm: 'login' | 'register' = 'login';
  let requestPending = false;

  function hidePasswords(): void {
    screen.querySelectorAll<HTMLButtonElement>('[data-password-target]').forEach((toggle) => {
      const input = screen.querySelector<HTMLInputElement>(`#${toggle.dataset.passwordTarget}`);
      if (!input) return;
      input.type = 'password';
      toggle.textContent = 'Mostrar contraseña';
      toggle.setAttribute('aria-label', 'Mostrar contraseña');
      toggle.setAttribute('aria-pressed', 'false');
    });
  }

  /** Cambia el formulario visible y actualiza los tabs. */
  function switchForm(next: 'login' | 'register'): void {
    if (next === activeForm) return;
    hidePasswords();
    activeForm = next;

    if (next === 'login') {
      $loginForm.classList.remove('auth__form--hidden');
      $registerForm.classList.add('auth__form--hidden');
      $loginForm.hidden = false;
      $registerForm.hidden = true;
      $loginTab.classList.add('auth__tab--active');
      $registerTab.classList.remove('auth__tab--active');
      $loginTab.setAttribute('aria-selected', 'true');
      $registerTab.setAttribute('aria-selected', 'false');
      $loginTab.tabIndex = 0;
      $registerTab.tabIndex = -1;
      $status.textContent = 'Formulario de inicio de sesión activado.';
    } else {
      $registerForm.classList.remove('auth__form--hidden');
      $loginForm.classList.add('auth__form--hidden');
      $registerForm.hidden = false;
      $loginForm.hidden = true;
      $registerTab.classList.add('auth__tab--active');
      $loginTab.classList.remove('auth__tab--active');
      $registerTab.setAttribute('aria-selected', 'true');
      $loginTab.setAttribute('aria-selected', 'false');
      $registerTab.tabIndex = 0;
      $loginTab.tabIndex = -1;
      $status.textContent = 'Formulario de registro activado.';
    }

    clearAllErrors();
  }

  /** Limpia errores de todos los campos de ambos formularios. */
  function clearAllErrors(): void {
    screen.querySelectorAll<HTMLInputElement>('.auth__input').forEach((input) => {
      setFieldError(input, '');
    });
  }

  function validateEditedField(input: HTMLInputElement): void {
    const form = input.form;
    const name = input.name;
    if (!form || !input.getAttribute('aria-invalid')) return;

    if (form === $loginForm) {
      if (name === 'email') {
        const result = validateEmail(input.value);
        setFieldError(input, result.valid ? '' : result.message);
      } else if (name === 'password' && input.value) {
        setFieldError(input, '');
      }
    } else {
      if (name === 'username') {
        const result = validateUsername(input.value);
        setFieldError(input, result.valid ? '' : result.message);
      } else if (name === 'email') {
        const result = validateEmail(input.value);
        setFieldError(input, result.valid ? '' : result.message);
      } else if (name === 'password') {
        const result = validateRegistrationPassword(input.value);
        setFieldError(input, result.valid ? '' : result.message);
        const confirm = form.elements.namedItem('confirmPassword') as HTMLInputElement;
        if (confirm.getAttribute('aria-invalid')) {
          const confirmResult = validateConfirmPassword(input.value, confirm.value);
          setFieldError(confirm, confirmResult.valid ? '' : confirmResult.message);
        }
      } else if (name === 'confirmPassword') {
        const password = form.elements.namedItem('password') as HTMLInputElement;
        const result = validateConfirmPassword(password.value, input.value);
        setFieldError(input, result.valid ? '' : result.message);
      }
    }

    if (!screen.querySelector('[aria-invalid="true"]')) $status.textContent = '';
  }

  /** Obtiene los datos del formulario de login. */
  function getLoginData(): LoginFormData {
    return {
      email: ($loginForm.elements.namedItem('email') as HTMLInputElement).value,
      password: ($loginForm.elements.namedItem('password') as HTMLInputElement).value,
    };
  }

  /** Obtiene los datos del formulario de registro. */
  function getRegisterData(): RegisterFormData {
    return {
      username: ($registerForm.elements.namedItem('username') as HTMLInputElement).value,
      email: ($registerForm.elements.namedItem('email') as HTMLInputElement).value,
      password: ($registerForm.elements.namedItem('password') as HTMLInputElement).value,
      confirmPassword: ($registerForm.elements.namedItem('confirmPassword') as HTMLInputElement).value,
    };
  }

  /** Presenta errores HTTP o de conectividad sin avanzar al menú. */
  function showRequestError(form: HTMLFormElement, error: unknown): void {
    audioManager.playUiCue('error');
    if (error instanceof ApiError) {
      const fieldErrors = error.body.errors;
      if (fieldErrors) {
        for (const field of ['username', 'email', 'password'] as const) {
          const messages = fieldErrors[field];
          const input = form.elements.namedItem(field);
          if (messages?.length && input instanceof HTMLInputElement) {
            setFieldError(input, messages.join(' '));
          }
        }
      }
      $status.textContent = error.message;
      return;
    }

    if (error instanceof ApiConnectionError) {
      $status.textContent = error.message;
      return;
    }

    $status.textContent = 'Ocurrió un error inesperado. Inténtalo nuevamente.';
  }

  /** Ejecuta una solicitud de autenticación con estado de carga y sesión central. */
  async function submitAuthRequest(
    form: HTMLFormElement,
    request: (signal: AbortSignal) => Promise<{ user: AuthUser; token: string }>,
    loadingMessage: string,
    successMessage: string
  ): Promise<void> {
    if (requestPending) return;
    const button = form.querySelector<HTMLButtonElement>('.auth__submit');
    if (!button) return;

    requestPending = true;
    const originalLabel = button.textContent ?? '';
    const buttons = Array.from(screen.querySelectorAll<HTMLButtonElement>('button'));
    const previousDisabledStates = buttons.map((item) => item.disabled);
    buttons.forEach((item) => {
      item.disabled = true;
    });
    button.disabled = true;
    activeRequest = new AbortController();
    button.textContent = loadingMessage;
    form.setAttribute('aria-busy', 'true');
    $status.textContent = loadingMessage;

    try {
      const result = await request(activeRequest.signal);
      if (!isMounted) return;
      $status.textContent = successMessage;
      audioManager.playUiCue('confirm');
      setAuthSession(result.user, result.token);
    } catch (error) {
      if (isMounted) showRequestError(form, error);
    } finally {
      activeRequest = null;
      buttons.forEach((item, index) => {
        if (isMounted) item.disabled = previousDisabledStates[index] ?? false;
      });
      if (isMounted) {
        button.textContent = originalLabel;
        form.removeAttribute('aria-busy');
      }
      requestPending = false;
    }
  }

  /** Valida y envía el formulario de login al backend. */
  async function handleLoginSubmit(event: Event): Promise<void> {
    event.preventDefault();
    clearAllErrors();

    const data = getLoginData();
    let hasError = false;

    const emailResult = validateEmail(data.email);
    const emailInput = $loginForm.elements.namedItem('email') as HTMLInputElement;
    setFieldError(emailInput, emailResult.valid ? '' : emailResult.message);
    hasError = hasError || !emailResult.valid;

    const passResult = validatePassword(data.password);
    const passInput = $loginForm.elements.namedItem('password') as HTMLInputElement;
    setFieldError(passInput, passResult.valid ? '' : passResult.message);
    hasError = hasError || !passResult.valid;

    if (hasError) {
      $status.textContent = 'Corrige los errores marcados antes de continuar.';
      audioManager.playUiCue('error');
      return;
    }

    await submitAuthRequest(
      $loginForm,
      (signal) => login({ email: data.email.trim().toLowerCase(), password: data.password }, signal),
      'Iniciando sesión…',
      'Inicio de sesión exitoso.'
    );
  }

  /** Valida y envía el formulario de registro al backend. */
  async function handleRegisterSubmit(event: Event): Promise<void> {
    event.preventDefault();
    clearAllErrors();

    const data = getRegisterData();
    let hasError = false;

    const userResult = validateUsername(data.username);
    const userInput = $registerForm.elements.namedItem('username') as HTMLInputElement;
    setFieldError(userInput, userResult.valid ? '' : userResult.message);
    hasError = hasError || !userResult.valid;

    const emailResult = validateEmail(data.email);
    const emailInput = $registerForm.elements.namedItem('email') as HTMLInputElement;
    setFieldError(emailInput, emailResult.valid ? '' : emailResult.message);
    hasError = hasError || !emailResult.valid;

    const passResult = validateRegistrationPassword(data.password);
    const passInput = $registerForm.elements.namedItem('password') as HTMLInputElement;
    setFieldError(passInput, passResult.valid ? '' : passResult.message);
    hasError = hasError || !passResult.valid;

    const confirmResult = validateConfirmPassword(data.password, data.confirmPassword);
    const confirmInput = $registerForm.elements.namedItem('confirmPassword') as HTMLInputElement;
    setFieldError(confirmInput, confirmResult.valid ? '' : confirmResult.message);
    hasError = hasError || !confirmResult.valid;

    if (hasError) {
      $status.textContent = 'Corrige los errores marcados antes de continuar.';
      audioManager.playUiCue('error');
      return;
    }

    await submitAuthRequest(
      $registerForm,
      (signal) => register({
        username: data.username.trim(),
        email: data.email.trim().toLowerCase(),
        password: data.password,
      }, signal),
      'Creando cuenta…',
      'Cuenta creada correctamente.'
    );
  }

  /* Listeners de formularios. */
  $loginForm.addEventListener('submit', handleLoginSubmit, { signal: lifetime.signal });
  $registerForm.addEventListener('submit', handleRegisterSubmit, { signal: lifetime.signal });

  /* Listeners de cambio de formulario. */
  $registerTab.addEventListener('click', () => switchForm('register'), { signal: lifetime.signal });
  $loginTab.addEventListener('click', () => switchForm('login'), { signal: lifetime.signal });
  const authTabs = [$loginTab, $registerTab];
  authTabs.forEach((tab, index) => {
    tab.addEventListener('keydown', (event: KeyboardEvent) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const nextIndex = (index + (event.key === 'ArrowRight' ? 1 : -1) + authTabs.length) % authTabs.length;
      authTabs[nextIndex]?.focus();
      switchForm(nextIndex === 0 ? 'login' : 'register');
    }, { signal: lifetime.signal });
  });
  screen.querySelectorAll<HTMLInputElement>('.auth__input').forEach((input) => {
    input.addEventListener('input', () => validateEditedField(input), { signal: lifetime.signal });
  });
  switchLinks.forEach((link) => {
    link.addEventListener('click', () => {
      const target = link.dataset.form as 'login' | 'register' | undefined;
      if (target) {
        switchForm(target);
      }
    }, { signal: lifetime.signal });
  });

  screen.querySelectorAll<HTMLButtonElement>('[data-password-target]').forEach((toggle) => {
    toggle.addEventListener('click', () => {
      const input = screen.querySelector<HTMLInputElement>(`#${toggle.dataset.passwordTarget}`);
      if (!input) return;
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      toggle.textContent = reveal ? 'Ocultar contraseña' : 'Mostrar contraseña';
      toggle.setAttribute('aria-label', reveal ? 'Ocultar contraseña' : 'Mostrar contraseña');
      toggle.setAttribute('aria-pressed', String(reveal));
    }, { signal: lifetime.signal });
  });

  /* Cerrar pantalla de autenticación. */
  closeButton.addEventListener('click', onClose, { signal: lifetime.signal, once: true });

  return () => {
    if (!isMounted) return;
    isMounted = false;
    activeRequest?.abort();
    activeRequest = null;
    lifetime.abort();
  };
}
