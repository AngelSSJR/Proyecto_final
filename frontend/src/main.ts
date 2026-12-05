
import Phaser from 'phaser';
import { gameConfig } from './config/gameConfig';
import { connectCombatLauncher } from './combat/combatLauncher';
import {
  createPresentationController,
  type PresentationScreen,
} from './ui/presentation/presentationController';
import {
  mountCinematicIntro,
  type CinematicIntroMode,
} from './ui/presentation/mountCinematicIntro';
import './styles/base.css';

const uiRoot = document.querySelector<HTMLElement>('#ui-root');
if (!uiRoot) {
  throw new Error('No se encontró #ui-root');
}

const INTRO_TAB_KEY = 'battleworlds:intro-seen-in-tab';
const INTRO_VISIT_KEY = 'battleworlds:intro-seen-before';

function getIntroEntry(): { initialScreen: PresentationScreen; mode: CinematicIntroMode } {
  try {
    if (sessionStorage.getItem(INTRO_TAB_KEY) === '1') {
      return { initialScreen: 'welcome', mode: 'short' };
    }

    sessionStorage.setItem(INTRO_TAB_KEY, '1');
    const returningVisit = localStorage.getItem(INTRO_VISIT_KEY) === '1';
    localStorage.setItem(INTRO_VISIT_KEY, '1');
    return { initialScreen: 'intro', mode: returningVisit ? 'short' : 'full' };
  } catch {
    return { initialScreen: 'intro', mode: 'full' };
  }
}

const introEntry = getIntroEntry();

/* Una única autoridad coordina vistas HTML; Phaser conserva una sola instancia. */
export const presentationController = createPresentationController(uiRoot, {
  initialScreen: introEntry.initialScreen,
  intro: (context) => mountCinematicIntro(context, introEntry.mode),
});

// Inicializar el videojuego
const game = new Phaser.Game(gameConfig);
const disconnectCombatLauncher = connectCombatLauncher(game, presentationController);

/* Evita dejar pantallas, listeners o una instancia de Phaser anterior en HMR. */
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    disconnectCombatLauncher();
    presentationController.destroy();
    game.destroy(true);
  });
}

// Referencia global para futuras tareas de depuración
export default game;
