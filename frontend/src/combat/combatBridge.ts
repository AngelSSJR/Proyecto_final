import type { GamePreparationConfig } from '../game-setup/selectionTypes';
import type { CombatResult, CombatSnapshot } from './combatTypes';

export const LOCAL_COMBAT_START_EVENT = 'battleworlds:local-combat-start';
export const COMBAT_COMMAND_EVENT = 'battleworlds:combat-command';
export const COMBAT_SNAPSHOT_EVENT = 'battleworlds:combat-snapshot';
export const COMBAT_FINISHED_EVENT = 'battleworlds:combat-finished';
export const COMBAT_EXIT_REQUESTED_EVENT = 'battleworlds:combat-exit-requested';
export const COMBAT_VIEW_DISPOSED_EVENT = 'battleworlds:combat-view-disposed';
export const COMBAT_LAUNCH_ERROR_EVENT = 'battleworlds:combat-launch-error';

export type CombatUiCommand = 'pause' | 'resume' | 'restart';
export interface LocalCombatStartRequest { readonly config: GamePreparationConfig }
export interface CombatLaunchError { readonly message: string }

function emit<T>(name: string, detail: T): void {
  document.dispatchEvent(new CustomEvent<T>(name, { detail }));
}

function listen<T>(name: string, callback: (detail: T) => void, signal: AbortSignal): void {
  document.addEventListener(name, (event: Event) => {
    callback((event as CustomEvent<T>).detail);
  }, { signal });
}

export function requestLocalCombat(config: GamePreparationConfig): void {
  emit<LocalCombatStartRequest>(LOCAL_COMBAT_START_EVENT, { config });
}

export function sendCombatCommand(command: CombatUiCommand): void {
  emit<CombatUiCommand>(COMBAT_COMMAND_EVENT, command);
}

export function publishCombatSnapshot(snapshot: CombatSnapshot): void {
  emit(COMBAT_SNAPSHOT_EVENT, snapshot);
}

export function publishCombatFinished(result: CombatResult): void {
  emit(COMBAT_FINISHED_EVENT, result);
}

export function publishCombatExitRequest(): void {
  emit(COMBAT_EXIT_REQUESTED_EVENT, undefined);
}

export function publishCombatViewDisposed(): void {
  emit(COMBAT_VIEW_DISPOSED_EVENT, undefined);
}

export function publishCombatLaunchError(message: string): void {
  emit<CombatLaunchError>(COMBAT_LAUNCH_ERROR_EVENT, { message });
}

export function onLocalCombatStart(callback: (request: LocalCombatStartRequest) => void, signal: AbortSignal): void {
  listen(LOCAL_COMBAT_START_EVENT, callback, signal);
}

export function onCombatCommand(callback: (command: CombatUiCommand) => void, signal: AbortSignal): void {
  listen(COMBAT_COMMAND_EVENT, callback, signal);
}

export function onCombatSnapshot(callback: (snapshot: CombatSnapshot) => void, signal: AbortSignal): void {
  listen(COMBAT_SNAPSHOT_EVENT, callback, signal);
}

export function onCombatFinished(callback: (result: CombatResult) => void, signal: AbortSignal): void {
  listen(COMBAT_FINISHED_EVENT, callback, signal);
}

export function onCombatExitRequest(callback: () => void, signal: AbortSignal): void {
  listen<void>(COMBAT_EXIT_REQUESTED_EVENT, callback, signal);
}

export function onCombatViewDisposed(callback: () => void, signal: AbortSignal): void {
  listen<void>(COMBAT_VIEW_DISPOSED_EVENT, callback, signal);
}

export function onCombatLaunchError(callback: (error: CombatLaunchError) => void, signal: AbortSignal): void {
  listen(COMBAT_LAUNCH_ERROR_EVENT, callback, signal);
}
