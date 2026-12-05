import './main-menu.css';
import '../../audio/audioControls.css';
import { audioManager, type AudioChannel } from '../../audio/audioManager';
import type { AuthUser } from '../../types/auth';
import { clearAuthSession, getCurrentUser } from '../../auth/authSession';

export type MenuDestination =
  | 'character-select'
  | 'character-catalog'
  | 'store'
  | 'achievements'
  | 'settings';

interface DestinationConfig {
  title: string;
  description: string;
}

const DESTINATIONS: Record<MenuDestination, DestinationConfig> = {
  'character-select': {
    title: 'SELECCIÓN DE PERSONAJES',
    description: 'La selección de personajes todavía está en desarrollo.',
  },
  'character-catalog': {
    title: 'PERSONAJES',
    description: 'El catálogo de personajes todavía está en desarrollo.',
  },
  store: {
    title: 'TIENDA',
    description: 'La tienda todavía está en desarrollo.',
  },
  achievements: {
    title: 'LOGROS',
    description: 'La pantalla de logros todavía está en desarrollo.',
  },
  settings: {
    title: 'CONFIGURACIÓN',
    description: 'La configuración todavía está en desarrollo.',
  },
};

const connectedRoots = new WeakMap<HTMLElement, () => void>();

function isMenuDestination(value: string | undefined): value is MenuDestination {
  return value !== undefined && Object.hasOwn(DESTINATIONS, value);
}

function applyUserProfile(root: HTMLElement, user: AuthUser): void {
  const username = root.querySelector<HTMLElement>('[data-profile-username]');
  const email = root.querySelector<HTMLElement>('[data-profile-email]');
  const coins = root.querySelector<HTMLElement>('[data-profile-coins]');

  if (username) username.textContent = user.username;
  if (email) email.textContent = user.email;
  if (coins) coins.textContent = new Intl.NumberFormat('es-CO').format(user.coins);
}

function createShell(
  className: string,
  ariaLabel: string,
  user: AuthUser
): HTMLElement {
  const screen = document.createElement('section');
  screen.className = className;
  screen.setAttribute('aria-label', ariaLabel);
  screen.innerHTML = `
    <div class="main-menu__backdrop" aria-hidden="true"></div>
    <header class="main-menu__topbar">
      <div class="main-menu__brand">
        <img src="/assets/branding/brand-battle-worlds-emblem-v01-1254x1254.png" alt="BATTLE WORLDS" width="1254" height="1254" decoding="async">
      </div>
      <div class="main-menu__profile" aria-label="Perfil del jugador">
        <div class="main-menu__profile-copy">
          <span class="main-menu__player-name" data-profile-username></span>
          <span class="main-menu__player-email" data-profile-email></span>
        </div>
        <span class="main-menu__profile-divider" aria-hidden="true"></span>
        <div class="main-menu__coins" aria-label="Monedas disponibles">
          <span class="main-menu__coin-icon" aria-hidden="true"></span>
          <span data-profile-coins></span>
          <span class="main-menu__coin-label">MONEDAS</span>
        </div>
      </div>
    </header>
    <div class="main-menu__content"></div>
  `;

  applyUserProfile(screen, user);
  return screen;
}

function mountDestinationView(
  root: HTMLElement,
  destination: MenuDestination,
  user: AuthUser
): void {
  const config = DESTINATIONS[destination];
  const audioSettings = audioManager.getSettings();
  const screen = createShell('main-menu main-menu--subview', `Vista: ${config.title}`, user);
  const content = screen.querySelector<HTMLElement>('.main-menu__content');

  if (!content) return;

  const settingsMarkup = destination === 'settings' ? `
    <section class="audio-settings" aria-labelledby="audio-settings-title">
      <div class="audio-settings__heading">
        <h2 id="audio-settings-title">AUDIO</h2>
        <p>Los controles se aplican durante esta sesión. Las preferencias persistentes y las pistas oficiales siguen pendientes.</p>
      </div>
      <div class="audio-settings__controls">
        <label class="audio-settings__row" for="audio-volume-master">
          <span>Volumen general</span>
          <input id="audio-volume-master" type="range" min="0" max="1" step="0.01" value="${audioSettings.master}" data-audio-volume="master" aria-label="Volumen general">
          <output for="audio-volume-master">${Math.round(audioSettings.master * 100)}%</output>
        </label>
        <label class="audio-settings__row" for="audio-volume-music">
          <span>Música</span>
          <input id="audio-volume-music" type="range" min="0" max="1" step="0.01" value="${audioSettings.music}" data-audio-volume="music" aria-label="Volumen de música">
          <output for="audio-volume-music">${Math.round(audioSettings.music * 100)}%</output>
        </label>
        <label class="audio-settings__row" for="audio-volume-effects">
          <span>Efectos</span>
          <input id="audio-volume-effects" type="range" min="0" max="1" step="0.01" value="${audioSettings.effects}" data-audio-volume="effects" aria-label="Volumen de efectos">
          <output for="audio-volume-effects">${Math.round(audioSettings.effects * 100)}%</output>
        </label>
        <label class="audio-settings__row" for="audio-volume-ambience">
          <span>Ambiente</span>
          <input id="audio-volume-ambience" type="range" min="0" max="1" step="0.01" value="${audioSettings.ambience}" data-audio-volume="ambience" aria-label="Volumen ambiental">
          <output for="audio-volume-ambience">${Math.round(audioSettings.ambience * 100)}%</output>
        </label>
      </div>
      <button class="audio-settings__mute" type="button" data-menu-action="audio-mute" aria-pressed="${audioSettings.muted}">
        ${audioSettings.muted ? 'ACTIVAR SONIDO' : 'SILENCIAR SONIDO'}
      </button>
      <p class="audio-settings__notice" role="status" aria-live="polite">Efectos de interfaz provisionales; música y ambientes originales pendientes.</p>
    </section>
  ` : '';

  content.innerHTML = `
    <div class="main-menu__subview-heading">
      <p class="main-menu__eyebrow">BATTLE WORLDS <span aria-hidden="true">/</span> EN DESARROLLO</p>
      <h1 class="main-menu__subview-title" tabindex="-1">${config.title}</h1>
    </div>
    <div class="main-menu__subview-body">
      <div class="main-menu__subview-mark" aria-hidden="true"></div>
      <p class="main-menu__subview-message">${config.description}</p>
      ${settingsMarkup || '<p class="main-menu__subview-note">El contenido aparecerá aquí cuando esta función esté implementada.</p>'}
    </div>
    <div class="main-menu__subview-actions">
      <button class="main-menu__button main-menu__button--secondary" type="button" data-menu-action="back">VOLVER AL MENÚ</button>
      <button class="main-menu__logout" type="button" data-menu-action="logout">CERRAR SESIÓN</button>
    </div>
  `;

  root.replaceChildren(screen);
  screen.querySelector<HTMLElement>('.main-menu__subview-title')?.focus({ preventScroll: true });
}

/** Monta el menú principal con los datos de la sesión autenticada. */
export function mountMainMenuScreen(root: HTMLElement, user: AuthUser): void {
  const screen = createShell('main-menu', 'Menú principal', user);
  const content = screen.querySelector<HTMLElement>('.main-menu__content');

  if (!content) return;

  content.innerHTML = `
    <nav class="main-menu__navigation" aria-label="Menú principal">
      <p class="main-menu__eyebrow">ELIGE TU DESTINO</p>
      <h1 class="main-menu__navigation-title" tabindex="-1">FORJA TU<br><span>LEYENDA</span></h1>
      <div class="main-menu__actions">
        <button class="main-menu__button main-menu__button--primary" type="button" data-menu-destination="character-select">
          <span class="main-menu__button-index" aria-hidden="true">01</span>
          <span class="main-menu__button-label">JUGAR</span>
          <span class="main-menu__button-arrow" aria-hidden="true">›</span>
        </button>
        <button class="main-menu__button" type="button" data-menu-destination="character-catalog">
          <span class="main-menu__button-index" aria-hidden="true">02</span>
          <span class="main-menu__button-label">PERSONAJES</span>
          <span class="main-menu__button-arrow" aria-hidden="true">›</span>
        </button>
        <button class="main-menu__button" type="button" data-menu-destination="store">
          <span class="main-menu__button-index" aria-hidden="true">03</span>
          <span class="main-menu__button-label">TIENDA</span>
          <span class="main-menu__button-arrow" aria-hidden="true">›</span>
        </button>
        <button class="main-menu__button" type="button" data-menu-destination="achievements">
          <span class="main-menu__button-index" aria-hidden="true">04</span>
          <span class="main-menu__button-label">LOGROS</span>
          <span class="main-menu__button-arrow" aria-hidden="true">›</span>
        </button>
        <button class="main-menu__button" type="button" data-menu-destination="settings">
          <span class="main-menu__button-index" aria-hidden="true">05</span>
          <span class="main-menu__button-label">AJUSTES</span>
          <span class="main-menu__button-arrow" aria-hidden="true">›</span>
        </button>
        <button class="main-menu__logout" type="button" data-menu-action="logout">CERRAR SESIÓN</button>
      </div>
    </nav>
    <aside class="main-menu__hero" aria-label="Espacio reservado para el personaje protagonista">
      <div class="main-menu__hero-haze" aria-hidden="true"></div>
      <div class="main-menu__hero-frame" aria-hidden="true">
        <span class="main-menu__hero-corner main-menu__hero-corner--tl"></span>
        <span class="main-menu__hero-corner main-menu__hero-corner--tr"></span>
        <span class="main-menu__hero-corner main-menu__hero-corner--bl"></span>
        <span class="main-menu__hero-corner main-menu__hero-corner--br"></span>
      </div>
      <div class="main-menu__hero-caption">
        <p class="main-menu__eyebrow">UNIVERSO BATTLE WORLDS</p>
        <p class="main-menu__hero-pending">Contenido visual en preparación</p>
        <p class="main-menu__hero-note">Los personajes y escenarios aprobados aparecerán aquí cuando estén integrados.</p>
      </div>
    </aside>
  `;

  root.replaceChildren(screen);
  screen.querySelector<HTMLElement>('.main-menu__navigation-title')?.focus({ preventScroll: true });
}

/** Monta una vista provisional para un destino aún no implementado. */
export function mountProvisionalView(
  root: HTMLElement,
  destination: MenuDestination,
  user: AuthUser
): void {
  mountDestinationView(root, destination, user);
}

/** Registra una sola delegación de eventos para todas las vistas del menú. */
export function connectMainMenuNavigation(
  root: HTMLElement,
  onStartGameSetup?: () => void,
): () => void {
  const existing = connectedRoots.get(root);
  if (existing) return existing;

  const listener = (event: MouseEvent): void => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement | HTMLAnchorElement>(
      '[data-menu-destination], [data-menu-action]'
    );
    if (!button || !root.contains(button)) return;

    event.preventDefault();
    const action = button.dataset.menuAction;
    if (action === 'audio-mute') {
      audioManager.setMuted(!audioManager.getSettings().muted);
      updateAudioSettingsView(root);
      return;
    }
    if (action === 'logout') {
      clearAuthSession();
      return;
    }

    const user = getCurrentUser();
    if (!user) return;

    if (action === 'back') {
      mountMainMenuScreen(root, user);
      return;
    }

    const destination = button.dataset.menuDestination;
    if (isMenuDestination(destination)) {
      if (destination === 'character-select' && onStartGameSetup) {
        onStartGameSetup();
        return;
      }
      mountProvisionalView(root, destination, user);
    }
  };

  const onAudioVolumeInput = (event: Event): void => {
    if (!(event.target instanceof HTMLInputElement)) return;
    const channel = event.target.dataset.audioVolume;
    const value = Number(event.target.value);
    if (channel === 'master') audioManager.setVolume('master', value);
    else if (channel === 'music' || channel === 'effects' || channel === 'ambience') {
      audioManager.setVolume(channel as AudioChannel, value);
    } else return;

    const output = event.target.parentElement?.querySelector('output');
    if (output) output.value = `${Math.round(value * 100)}%`;
  };

  const disconnect = (): void => {
    if (connectedRoots.get(root) !== disconnect) return;
    root.removeEventListener('click', listener);
    root.removeEventListener('input', onAudioVolumeInput);
    connectedRoots.delete(root);
  };

  connectedRoots.set(root, disconnect);
  root.addEventListener('click', listener);
  root.addEventListener('input', onAudioVolumeInput);
  return disconnect;
}

function updateAudioSettingsView(root: HTMLElement): void {
  const muted = audioManager.getSettings().muted;
  const button = root.querySelector<HTMLButtonElement>('[data-menu-action="audio-mute"]');
  if (button) {
    button.textContent = muted ? 'ACTIVAR SONIDO' : 'SILENCIAR SONIDO';
    button.setAttribute('aria-pressed', String(muted));
  }
  const notice = root.querySelector<HTMLElement>('.audio-settings__notice');
  if (notice) notice.textContent = muted
    ? 'Sonido silenciado.'
    : 'Efectos de interfaz provisionales; música y ambientes originales pendientes.';
}
