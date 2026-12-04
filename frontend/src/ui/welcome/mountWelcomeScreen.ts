import './welcome.css';
import { WelcomeParticles } from './welcomeParticles';

/** Evento existente que abre el flujo HTML de autenticación. */
export const WELCOME_START_EVENT = 'battleworlds:welcome-start';

const mountedWelcomeScreens = new WeakMap<HTMLElement, () => void>();

export function requestAuthenticationScreen(): void {
  document.dispatchEvent(new CustomEvent(WELCOME_START_EVENT));
}

export function mountWelcomeScreen(root: HTMLElement): () => void {
  mountedWelcomeScreens.get(root)?.();

  const screen = document.createElement('section');
  screen.className = 'welcome';
  screen.setAttribute('aria-label', 'Pantalla de bienvenida');
  screen.innerHTML = `
    <div class="welcome__backdrop" aria-hidden="true">
      <div class="welcome__mist welcome__mist--back"></div>
      <div class="welcome__mist welcome__mist--front"></div>
      <div class="welcome__light welcome__light--red"></div>
      <div class="welcome__light welcome__light--gold"></div>
    </div>

    <div class="welcome__artwork">
      <button class="welcome__start" type="button" aria-label="Presionar para comenzar" aria-keyshortcuts="Enter Space"></button>
    </div>
  `;

  root.replaceChildren(screen);

  const startButton = screen.querySelector<HTMLButtonElement>('.welcome__start');
  if (!startButton) {
    throw new Error('No se encontró el botón de inicio de la bienvenida');
  }

  const particles = new WelcomeParticles(screen);
  const lifetime = new AbortController();
  let disposed = false;
  const onStart = (): void => requestAuthenticationScreen();
  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    lifetime.abort();
    particles.destroy();
    mountedWelcomeScreens.delete(root);
  };
  mountedWelcomeScreens.set(root, dispose);

  startButton.addEventListener('click', onStart, { signal: lifetime.signal });
  startButton.focus({ preventScroll: true });
  return dispose;
}
