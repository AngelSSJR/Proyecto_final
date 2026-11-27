import './welcome.css';
import { WelcomeParticles } from './welcomeParticles';

/** La pantalla de autenticación se conectará a este evento. */
export const WELCOME_START_EVENT = 'battleworlds:welcome-start';

export function requestAuthenticationScreen(): void {
  document.dispatchEvent(new CustomEvent(WELCOME_START_EVENT));
}

export function mountWelcomeScreen(root: HTMLElement): void {
  const screen = document.createElement('section');
  screen.className = 'welcome';
  screen.setAttribute('aria-label', 'Pantalla de bienvenida');

  /* Silueta de guerrero tecnológico dibujada en CSS (píxeles puros). */
  const warrior = `
    <div class="welcome__warrior" aria-hidden="true">
      <div class="welcome__warrior__glow"></div>
      <div class="welcome__warrior__leg welcome__warrior__leg--l"></div>
      <div class="welcome__warrior__leg welcome__warrior__leg--r"></div>
      <div class="welcome__warrior__torso"></div>
      <div class="welcome__warrior__core"></div>
      <div class="welcome__warrior__arm welcome__warrior__arm--l"></div>
      <div class="welcome__warrior__arm welcome__warrior__arm--r"></div>
      <div class="welcome__warrior__head"></div>
      <div class="welcome__warrior__visor"></div>
    </div>
  `;

  screen.innerHTML = `
    <div class="welcome__bar welcome__bar--top"></div>
    <div class="welcome__content">
      <h1 class="welcome__title">
        <span class="welcome__title-line welcome__title-line--battle">BATTLE</span>
        <span class="welcome__title-line welcome__title-line--worlds">WORLDS</span>
      </h1>
      <div class="welcome__rule" aria-hidden="true">
        <span class="welcome__rule-shine" aria-hidden="true"></span>
      </div>
      <div class="welcome__scene" data-slot="stage">
        <div class="welcome__bracket welcome__bracket--tl" aria-hidden="true"></div>
        <div class="welcome__bracket welcome__bracket--tr" aria-hidden="true"></div>
        <div class="welcome__bracket welcome__bracket--bl" aria-hidden="true"></div>
        <div class="welcome__bracket welcome__bracket--br" aria-hidden="true"></div>
        <div class="welcome__ambient welcome__ambient--l" aria-hidden="true"></div>
        <div class="welcome__ambient welcome__ambient--r" aria-hidden="true"></div>
        <div class="welcome__sky">
          <div class="welcome__scanline" aria-hidden="true"></div>
        </div>
        <div class="welcome__horizon"></div>
        <div class="welcome__ground"></div>
        <div class="welcome__hud" aria-hidden="true">
          <div class="welcome__panel welcome__panel--left">
            <span class="welcome__tag">PLAYER 1</span>
            <div class="welcome__meter"><span class="welcome__meter-fill"></span></div>
          </div>
          <div class="welcome__vs" aria-hidden="true">VS</div>
          <div class="welcome__panel welcome__panel--right">
            <span class="welcome__tag">PLAYER 2</span>
            <div class="welcome__meter"><span class="welcome__meter-fill"></span></div>
          </div>
        </div>
        <div class="welcome__figure welcome__figure--left welcome__warrior--red" data-slot="character-left">
          ${warrior}
        </div>
        <div class="welcome__mark" aria-hidden="true">
          <span class="welcome__mark-core" aria-hidden="true"></span>
        </div>
        <div class="welcome__figure welcome__figure--right welcome__warrior--gold" data-slot="character-right">
          ${warrior}
        </div>
        <p class="welcome__sr">Arena cibernética provisional con dos guerreros tecnológicos enfrentados. Espacios listos para sustituirse por los personajes definitivos.</p>
      </div>
      <button class="welcome__start" type="button">
        <span class="welcome__start-corner welcome__start-corner--l" aria-hidden="true"></span>
        <span class="welcome__start-label">PRESIONAR PARA COMENZAR</span>
        <span class="welcome__start-corner welcome__start-corner--r" aria-hidden="true"></span>
      </button>
    </div>
    <div class="welcome__bar welcome__bar--bottom"></div>
  `;

  /* 1. Montar primero la pantalla en el DOM para que getBoundingClientRect()
     del contenedor devuelva dimensiones reales al inicializar las partículas. */
  root.replaceChildren(screen);

  /* 2. Buscar el botón ya montado en el DOM. */
  const startButton = screen.querySelector<HTMLButtonElement>('.welcome__start');
  if (!startButton) {
    throw new Error('No se encontró el botón de inicio de la bienvenida');
  }

  /* 3. Inicializar partículas sobre .welcome (toda la pantalla), ahora en el DOM.
     La instancia se autodestruye al dispararse WELCOME_START_EVENT. */
  void new WelcomeParticles(screen, WELCOME_START_EVENT);

  startButton.addEventListener('click', requestAuthenticationScreen);
}
