import Phaser from 'phaser';
import type { PresentationController } from '../ui/presentation/presentationController';
import { CombatScene } from '../scenes/CombatScene';
import { resolveLocalCombatLaunch } from './combatConfig';
import { CombatResultProcessor } from './combatResultProcessor';
import type { CombatResult, LocalCombatLaunch } from './combatTypes';
import {
  onCombatFinished,
  onCombatExitRequest,
  onCombatSnapshot,
  onCombatViewDisposed,
  onLocalCombatStart,
  publishCombatLaunchError,
} from './combatBridge';
import { mountCombatResultsScreen } from '../ui/combat-results/mountCombatResultsScreen';

export function connectCombatLauncher(game: Phaser.Game, presentation: PresentationController): () => void {
  const lifetime = new AbortController();
  const resultProcessor = new CombatResultProcessor();
  let launchInProgress = false;
  let lastLaunch: LocalCombatLaunch | null = null;
  let lastResult: CombatResult | null = null;

  const retryLastMatch = (): void => {
    if (presentation.getCurrentScreen() !== 'results' || !lastLaunch || !lastResult || launchInProgress) return;
    const retryLaunch = lastLaunch;
    const previousResult = lastResult;
    launchInProgress = true;
    lastResult = null;
    resultProcessor.beginMatch(retryLaunch);
    try {
      if (game.scene.isActive('CombatScene')) game.scene.stop('CombatScene');
      game.scene.start('CombatScene', { launch: retryLaunch });
      presentation.navigate('combat');
      if (presentation.getCurrentScreen() !== 'combat') throw new Error('No se pudo montar la interfaz del combate.');
    } catch (error) {
      lastResult = previousResult;
      launchInProgress = false;
      publishCombatLaunchError(error instanceof Error ? error.message : 'No se pudo reiniciar el combate.');
    }
  };

  const returnToMainMenu = (): void => {
    if (presentation.getCurrentScreen() !== 'results') return;
    lastResult = null;
    lastLaunch = null;
    launchInProgress = false;
    if (game.scene.isActive('CombatScene')) game.scene.stop('CombatScene');
    if (!game.scene.isActive('MainMenuScene')) game.scene.start('MainMenuScene');
    presentation.navigate('main-menu');
  };

  const unregisterResults = presentation.registerScreen('results', (context) => {
    if (!lastResult || !lastLaunch) throw new Error('No hay un resultado Phaser validado para mostrar.');
    return mountCombatResultsScreen(context, lastResult, {
      onRetry: retryLastMatch,
      onMainMenu: returnToMainMenu,
    });
  });

  onLocalCombatStart(({ config }) => {
    if (presentation.getCurrentScreen() !== 'game-setup' || launchInProgress) return;
    const launch = resolveLocalCombatLaunch(config);
    if (!launch) {
      publishCombatLaunchError('La configuración no corresponde a una selección local de combate válida.');
      return;
    }
    lastLaunch = launch;
    lastResult = null;
    launchInProgress = true;
    resultProcessor.beginMatch(launch);
    const scene = game.scene.getScene('CombatScene') as CombatScene | undefined;
    if (!scene) {
      launchInProgress = false;
      lastLaunch = null;
      publishCombatLaunchError('La escena de combate no está registrada en Phaser.');
      return;
    }
    try {
      if (game.scene.isActive('MainMenuScene')) game.scene.stop('MainMenuScene');
      game.scene.start('CombatScene', { launch });
      presentation.navigate('combat');
      if (presentation.getCurrentScreen() !== 'combat') {
        if (game.scene.isActive('CombatScene')) game.scene.stop('CombatScene');
        if (!game.scene.isActive('MainMenuScene')) game.scene.start('MainMenuScene');
        launchInProgress = false;
        publishCombatLaunchError('No se pudo montar la interfaz del combate. Intenta iniciar de nuevo.');
      }
    } catch (error) {
      launchInProgress = false;
      lastLaunch = null;
      if (!game.scene.isActive('MainMenuScene')) game.scene.start('MainMenuScene');
      const message = error instanceof Error ? error.message : 'No se pudo iniciar la escena de combate.';
      publishCombatLaunchError(message);
    }
  }, lifetime.signal);

  onCombatSnapshot((snapshot) => {
    resultProcessor.acceptSnapshot(snapshot);
  }, lifetime.signal);

  onCombatFinished((payload) => {
    if (presentation.getCurrentScreen() !== 'combat') return;
    const processed = resultProcessor.consume(payload);
    if (processed.status === 'ignored' || processed.status === 'duplicate') return;
    if (processed.status === 'invalid') {
      publishCombatLaunchError('El resultado recibido no coincide con la partida local activa y se descartó.');
      return;
    }
    lastResult = processed.result;
    presentation.navigate('results');
    if (presentation.getCurrentScreen() !== 'results') {
      lastResult = null;
      publishCombatLaunchError('El resultado fue válido, pero no se pudo abrir su pantalla.');
    }
  }, lifetime.signal);

  onCombatExitRequest(() => {
    if (presentation.getCurrentScreen() !== 'combat') return;
    try {
      if (game.scene.isActive('CombatScene')) game.scene.stop('CombatScene');
      if (!game.scene.isActive('MainMenuScene')) game.scene.start('MainMenuScene');
      presentation.navigate('main-menu');
    } finally {
      launchInProgress = false;
    }
  }, lifetime.signal);

  onCombatViewDisposed(() => {
    if (game.scene.isActive('CombatScene')) game.scene.stop('CombatScene');
    launchInProgress = false;
  }, lifetime.signal);

  return () => {
    lifetime.abort();
    unregisterResults();
  };
}
