import './presentation.css';
import { audioManager, connectAudioInteractions } from '../../audio/audioManager';
import {
  getCurrentUser,
  hasActiveSession,
  subscribeToAuthSessionChanges,
} from '../../auth/authSession';
import { mountAuthScreen } from '../auth/mountAuthScreen';
import { mountGameSetupScreen } from '../game-setup/mountGameSetupScreen';
import { mountCombatHudScreen } from '../combat/mountCombatHudScreen';
import {
  connectMainMenuNavigation,
  mountMainMenuScreen,
} from '../main-menu/mountMainMenuScreen';
import { WELCOME_START_EVENT, mountWelcomeScreen } from '../welcome/mountWelcomeScreen';

export type PresentationScreen = 'intro' | 'welcome' | 'authentication' | 'main-menu' | 'game-setup' | 'combat' | 'results';

export interface PresentationContext {
  readonly root: HTMLElement;
  readonly navigate: (screen: PresentationScreen, options?: NavigationOptions) => void;
}

export interface NavigationOptions {
  transition?: boolean;
  force?: boolean;
}

export type ScreenCleanup = () => void;
export type ScreenMount = (context: PresentationContext) => void | ScreenCleanup;

export interface PresentationController {
  navigate(screen: PresentationScreen, options?: NavigationOptions): void;
  registerScreen(screen: PresentationScreen, mount: ScreenMount): ScreenCleanup;
  getCurrentScreen(): PresentationScreen | null;
  destroy(): void;
}

export interface PresentationControllerOptions {
  initialScreen?: PresentationScreen;
  intro?: ScreenMount;
}

const controllers = new WeakMap<HTMLElement, PresentationController>();

class PresentationControllerImpl implements PresentationController {
  private readonly root: HTMLElement;
  private readonly screenMounts = new Map<PresentationScreen, ScreenMount>();
  private readonly unsubscribeSession: () => void;
  private readonly disposeMenuNavigation: () => void;
  private readonly disposeAudioInteractions: () => void;
  private currentScreen: PresentationScreen | null = null;
  private currentCleanup: ScreenCleanup | null = null;
  private transitionElement: HTMLElement | null = null;
  private transitionAnimation: Animation | null = null;
  private previousInert = false;
  private destroyed = false;

  private readonly onWelcomeStart = (): void => {
    if (this.currentScreen === 'welcome') this.navigate('authentication');
  };

  constructor(
    root: HTMLElement,
    options: PresentationControllerOptions,
  ) {
    this.root = root;
    this.screenMounts.set('welcome', ({ root: screenRoot }) => mountWelcomeScreen(screenRoot));
    this.screenMounts.set('authentication', ({ root: screenRoot, navigate }) =>
      mountAuthScreen(screenRoot, () => navigate('welcome')));
    this.screenMounts.set('main-menu', ({ root: screenRoot }) => {
      const user = getCurrentUser();
      if (user) mountMainMenuScreen(screenRoot, user);
    });
    this.screenMounts.set('game-setup', (context) => mountGameSetupScreen(context));
    this.screenMounts.set('combat', (context) => mountCombatHudScreen(context));
    if (options.intro) this.screenMounts.set('intro', options.intro);

    this.disposeMenuNavigation = connectMainMenuNavigation(root, () => this.navigate('game-setup'));
    this.disposeAudioInteractions = connectAudioInteractions(root);
    document.addEventListener(WELCOME_START_EVENT, this.onWelcomeStart);
    this.unsubscribeSession = subscribeToAuthSessionChanges((session) => {
      if (session) {
        this.navigate('main-menu', { force: true });
      } else {
        this.navigate('welcome');
      }
    });

    const initialScreen = hasActiveSession()
      ? 'main-menu'
      : options.initialScreen && this.screenMounts.has(options.initialScreen)
        ? options.initialScreen
        : this.screenMounts.has('intro') ? 'intro' : 'welcome';
    this.navigate(initialScreen, { transition: false, force: true });
  }

  navigate(screen: PresentationScreen, options: NavigationOptions = {}): void {
    if (this.destroyed) return;
    if (this.currentScreen === screen && !options.force) return;

    const mount = this.screenMounts.get(screen);
    if (!mount) {
      console.warn(`No hay una pantalla registrada para la ruta "${screen}".`);
      return;
    }

    if ((screen === 'main-menu' || screen === 'game-setup' || screen === 'combat' || screen === 'results') && !hasActiveSession()) {
      this.navigate('welcome');
      return;
    }

    this.clearTransition();
    this.currentCleanup?.();
    this.currentCleanup = null;
    this.currentScreen = screen;
    audioManager.setPresentationScreen(
      screen === 'game-setup' || screen === 'combat' || screen === 'results' ? 'main-menu' : screen,
    );

    try {
      const cleanup = mount({
        root: this.root,
        navigate: (nextScreen, nextOptions) => this.navigate(nextScreen, nextOptions),
      });
      this.currentCleanup = typeof cleanup === 'function' ? cleanup : null;
    } catch (error) {
      console.error(`No se pudo montar la pantalla "${screen}":`, error);
      this.currentScreen = null;
      if (screen !== 'welcome' && this.screenMounts.has('welcome')) {
        this.navigate('welcome', { transition: false, force: true });
      } else {
        this.mountRecovery();
      }
      return;
    }

    if (options.transition !== false) this.playTransition();
  }

  registerScreen(screen: PresentationScreen, mount: ScreenMount): ScreenCleanup {
    const previous = this.screenMounts.get(screen);
    if (previous && screen !== 'intro') {
      throw new Error(`La pantalla "${screen}" ya tiene un montaje registrado.`);
    }
    this.screenMounts.set(screen, mount);
    return () => {
      if (this.screenMounts.get(screen) !== mount) return;
      const wasActive = this.currentScreen === screen;
      if (wasActive) this.currentCleanup?.();
      if (wasActive) this.currentCleanup = null;
      if (previous) this.screenMounts.set(screen, previous);
      else this.screenMounts.delete(screen);
      if (wasActive) {
        this.currentScreen = null;
        this.navigate(hasActiveSession() ? 'main-menu' : 'welcome');
      }
    };
  }

  getCurrentScreen(): PresentationScreen | null {
    return this.currentScreen;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    const cleanups: Array<[string, () => void]> = [
      ['evento de bienvenida', () => document.removeEventListener(WELCOME_START_EVENT, this.onWelcomeStart)],
      ['sesión', this.unsubscribeSession],
      ['navegación del menú', this.disposeMenuNavigation],
      ['interacciones de audio', this.disposeAudioInteractions],
      ['pantalla activa', () => this.currentCleanup?.()],
      ['motor de audio', () => audioManager.dispose()],
    ];

    for (const [resource, cleanup] of cleanups) {
      try {
        cleanup();
      } catch (error) {
        console.error(`Error al limpiar ${resource}:`, error);
      }
    }

    this.currentCleanup = null;
    this.currentScreen = null;
    try {
      this.clearTransition();
    } catch (error) {
      console.error('Error al limpiar la transición:', error);
      this.transitionAnimation?.cancel();
      this.transitionElement?.remove();
      this.transitionAnimation = null;
      this.transitionElement = null;
    } finally {
      this.root.replaceChildren();
      this.root.inert = false;
      this.root.removeAttribute('aria-busy');
      controllers.delete(this.root);
    }
  }

  private mountRecovery(): void {
    const recovery = document.createElement('section');
    recovery.className = 'presentation-recovery';
    recovery.setAttribute('role', 'alert');

    const title = document.createElement('h1');
    title.textContent = 'No se pudo abrir la bienvenida';
    const message = document.createElement('p');
    message.textContent = 'La presentación no está disponible en este momento. Puedes volver a intentarlo o continuar al acceso.';
    const actions = document.createElement('div');
    actions.className = 'presentation-recovery__actions';

    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'presentation-recovery__button presentation-recovery__button--primary';
    retry.textContent = 'REINTENTAR BIENVENIDA';
    const access = document.createElement('button');
    access.type = 'button';
    access.className = 'presentation-recovery__button';
    access.textContent = 'CONTINUAR AL ACCESO';

    const actionsLifetime = new AbortController();
    retry.addEventListener('click', () => {
      this.navigate('welcome', { force: true });
    }, { signal: actionsLifetime.signal });
    access.addEventListener('click', () => {
      this.navigate('authentication', { force: true });
    }, { signal: actionsLifetime.signal });

    actions.append(retry, access);
    recovery.append(title, message, actions);
    this.root.replaceChildren(recovery);
    this.currentCleanup = () => actionsLifetime.abort();
    retry.focus({ preventScroll: true });
  }

  private playTransition(): void {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) {
      return;
    }

    const veil = document.createElement('div');
    veil.className = 'presentation-transition';
    veil.setAttribute('aria-hidden', 'true');
    this.root.append(veil);
    this.previousInert = this.root.inert;
    this.root.inert = true;
    this.root.setAttribute('aria-busy', 'true');
    this.transitionElement = veil;

    const animation = veil.animate(
      [{ opacity: 0.82 }, { opacity: 0 }],
      { duration: 240, easing: 'ease-out' },
    );
    this.transitionAnimation = animation;
    animation.addEventListener('finish', this.clearTransition, { once: true });
  }

  private readonly clearTransition = (): void => {
    if (!this.transitionAnimation && !this.transitionElement) return;
    const animation = this.transitionAnimation;
    const element = this.transitionElement;
    this.transitionAnimation = null;
    this.transitionElement = null;
    animation?.cancel();
    element?.remove();
    this.root.inert = this.previousInert;
    this.root.removeAttribute('aria-busy');
  };
}

export function createPresentationController(
  root: HTMLElement,
  options: PresentationControllerOptions = {},
): PresentationController {
  const existing = controllers.get(root);
  if (existing) return existing;

  const controller = new PresentationControllerImpl(root, options);
  controllers.set(root, controller);
  return controller;
}
