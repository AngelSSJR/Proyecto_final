import './auth.css';
import { WELCOME_START_EVENT } from '../welcome/mountWelcomeScreen';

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
  const trimmed = value.trim();
  if (!trimmed) {
    return { valid: false, message: 'La contraseña es obligatoria.' };
  }
  if (trimmed.length < 6) {
    return { valid: false, message: 'La contraseña debe tener al menos 6 caracteres.' };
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
  return { valid: true, message: '' };
}

/** Valida que dos contraseñas coincidan. */
function validateConfirmPassword(
  password: string,
  confirm: string
): FieldValidation {
  if (!confirm.trim()) {
    return { valid: false, message: 'Confirma tu contraseña.' };
  }
  if (password !== confirm) {
    return { valid: false, message: 'Las contraseñas no coinciden.' };
  }
  return { valid: true, message: '' };
}

/** Monta la pantalla de autenticación (login + registro) en el root dado. */
export function mountAuthScreen(root: HTMLElement): void {
  const existing = root.querySelector<HTMLElement>('.auth');
  if (existing) {
    existing.remove();
  }

  const screen = document.createElement('section');
  screen.className = 'auth';
  screen.setAttribute('aria-label', 'Pantalla de autenticación');

  screen.innerHTML = `
    <div class="auth__overlay" aria-hidden="true"></div>
    <button class="auth__close" type="button" aria-label="Cerrar">×</button>
    <div class="auth__card">
      <div class="auth__tabs">
        <button class="auth__tab auth__tab--active" type="button">INICIAR SESIÓN</button>
        <button class="auth__tab" type="button">CREAR CUENTA</button>
      </div>

      <form class="auth__form auth__form--login" novalidate autocomplete="on">
        <div class="auth__field">
          <label class="auth__label">Correo electrónico</label>
          <input type="email" class="auth__input" name="email"
            placeholder="correo@ejemplo.com" required autocomplete="email">
          <span class="auth__error"></span>
        </div>
        <div class="auth__field">
          <label class="auth__label">Contraseña</label>
          <input type="password" class="auth__input" name="password"
            placeholder="••••••••" required autocomplete="current-password">
          <span class="auth__error"></span>
        </div>
        <button class="auth__submit" type="submit">INICIAR SESIÓN</button>
        <p class="auth__switch">¿No tienes cuenta?
          <button type="button" class="auth__switch-link" data-form="register">Crear cuenta</button>
        </p>
      </form>

      <form class="auth__form auth__form--register auth__form--hidden" novalidate autocomplete="on">
        <div class="auth__field">
          <label class="auth__label">Nombre de usuario</label>
          <input type="text" class="auth__input" name="username"
            placeholder="usuario" required autocomplete="username">
          <span class="auth__error"></span>
        </div>
        <div class="auth__field">
          <label class="auth__label">Correo electrónico</label>
          <input type="email" class="auth__input" name="email"
            placeholder="correo@ejemplo.com" required autocomplete="email">
          <span class="auth__error"></span>
        </div>
        <div class="auth__field">
          <label class="auth__label">Contraseña</label>
          <input type="password" class="auth__input" name="password"
            placeholder="••••••••" required autocomplete="new-password">
          <span class="auth__error"></span>
        </div>
        <div class="auth__field">
          <label class="auth__label">Confirmar contraseña</label>
          <input type="password" class="auth__input" name="confirmPassword"
            placeholder="••••••••" required autocomplete="new-password">
          <span class="auth__error"></span>
        </div>
        <button class="auth__submit" type="submit">CREAR CUENTA</button>
        <p class="auth__switch">¿Ya tienes cuenta?
          <button type="button" class="auth__switch-link" data-form="login">Iniciar sesión</button>
        </p>
      </form>

      <p class="auth__sr" aria-live="polite"></p>
    </div>
  `;

  root.replaceChildren(screen);

  /* Referencias del DOM ya montado. */
  const loginForm = qs<HTMLFormElement>(screen, '.auth__form--login');
  const registerForm = qs<HTMLFormElement>(screen, '.auth__form--register');
  const loginTab = qs<HTMLButtonElement>(screen, '.auth__tab--active');
  const registerTab = qs<HTMLButtonElement>(screen, '.auth__tab:not(.auth__tab--active)');
  const closeButton = qs<HTMLButtonElement>(screen, '.auth__close');
  const switchLinks = screen.querySelectorAll<HTMLButtonElement>('.auth__switch-link');
  const status = qs<HTMLParagraphElement>(screen, '.auth__sr');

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

  /** Cambia el formulario visible y actualiza los tabs. */
  function switchForm(next: 'login' | 'register'): void {
    if (next === activeForm) return;
    activeForm = next;

    if (next === 'login') {
      $loginForm.classList.remove('auth__form--hidden');
      $registerForm.classList.add('auth__form--hidden');
      $loginTab.classList.add('auth__tab--active');
      $registerTab.classList.remove('auth__tab--active');
      $loginTab.setAttribute('aria-selected', 'true');
      $registerTab.setAttribute('aria-selected', 'false');
      $status.textContent = 'Formulario de inicio de sesión activado.';
    } else {
      $registerForm.classList.remove('auth__form--hidden');
      $loginForm.classList.add('auth__form--hidden');
      $registerTab.classList.add('auth__tab--active');
      $loginTab.classList.remove('auth__tab--active');
      $registerTab.setAttribute('aria-selected', 'true');
      $loginTab.setAttribute('aria-selected', 'false');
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

  /** Valida y envía el formulario de login (sin peticiones HTTP). */
  function handleLoginSubmit(event: Event): void {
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
      return;
    }

    $status.textContent = 'Inicio de sesión simulado (sin conexión al backend).';
  }

  /** Valida y envía el formulario de registro (sin peticiones HTTP). */
  function handleRegisterSubmit(event: Event): void {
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

    const passResult = validatePassword(data.password);
    const passInput = $registerForm.elements.namedItem('password') as HTMLInputElement;
    setFieldError(passInput, passResult.valid ? '' : passResult.message);
    hasError = hasError || !passResult.valid;

    const confirmResult = validateConfirmPassword(data.password, data.confirmPassword);
    const confirmInput = $registerForm.elements.namedItem('confirmPassword') as HTMLInputElement;
    setFieldError(confirmInput, confirmResult.valid ? '' : confirmResult.message);
    hasError = hasError || !confirmResult.valid;

    if (hasError) {
      $status.textContent = 'Corrige los errores marcados antes de continuar.';
      return;
    }

    $status.textContent = 'Registro simulado (sin conexión al backend).';
  }

  /* Listeners de formularios. */
  $loginForm.addEventListener('submit', handleLoginSubmit);
  $registerForm.addEventListener('submit', handleRegisterSubmit);

  /* Listeners de cambio de formulario. */
  $registerTab.addEventListener('click', () => switchForm('register'));
  $loginTab.addEventListener('click', () => switchForm('login'));
  switchLinks.forEach((link) => {
    link.addEventListener('click', () => {
      const target = link.dataset.form as 'login' | 'register' | undefined;
      if (target) {
        switchForm(target);
      }
    });
  });

  /* Cerrar pantalla de autenticación. */
  closeButton.addEventListener('click', () => {
    screen.remove();
    $status.textContent = '';
  });
}

/** Conecta WELCOME_START_EVENT para abrir la pantalla de autenticación.
   Se debe invocar una sola vez desde el punto de entrada (main.ts). */
export function connectWelcomeToAuth(root: HTMLElement): void {
  document.addEventListener(WELCOME_START_EVENT, () => {
    mountAuthScreen(root);
  }, { once: false });
}
