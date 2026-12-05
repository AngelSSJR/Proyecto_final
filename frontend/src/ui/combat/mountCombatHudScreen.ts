import type { PresentationContext } from '../presentation/presentationController';
import { onCombatLaunchError, onCombatSnapshot, sendCombatCommand, publishCombatExitRequest, publishCombatViewDisposed } from '../../combat/combatBridge';
import type { CombatSnapshot } from '../../combat/combatTypes';
import './combat.css';

function button(label: string, action: string): HTMLButtonElement {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'combat-hud__button';
  element.dataset.combatAction = action;
  element.textContent = label;
  return element;
}

export function mountCombatHudScreen({ root }: PresentationContext): () => void {
  const lifetime = new AbortController();
  const screen = document.createElement('section');
  screen.className = 'combat-hud';
  screen.setAttribute('aria-label', 'Interfaz de combate local');
  const top = document.createElement('div');
  top.className = 'combat-hud__top';

  const player = document.createElement('section');
  player.className = 'combat-hud__fighter';
  player.setAttribute('aria-label', 'Jugador');
  const playerName = document.createElement('h2');
  playerName.className = 'combat-hud__name';
  playerName.textContent = 'JUGADOR';
  const playerHealth = document.createElement('div');
  playerHealth.className = 'combat-hud__health';
  playerHealth.setAttribute('role', 'progressbar');
  playerHealth.setAttribute('aria-label', 'Salud del jugador');
  const playerFill = document.createElement('div');
  playerFill.className = 'combat-hud__health-fill';
  playerHealth.append(playerFill);
  const playerLabel = document.createElement('span');
  playerLabel.className = 'combat-hud__health-label';
  playerLabel.textContent = '100 / 100';
  player.append(playerName, playerHealth, playerLabel);

  const clock = document.createElement('div');
  clock.className = 'combat-hud__clock';
  clock.setAttribute('aria-label', 'Temporizador');
  clock.textContent = '99';

  const opponent = document.createElement('section');
  opponent.className = 'combat-hud__fighter combat-hud__fighter--opponent';
  opponent.setAttribute('aria-label', 'Oponente');
  const opponentName = document.createElement('h2');
  opponentName.className = 'combat-hud__name';
  opponentName.textContent = 'RIVAL';
  const opponentHealth = document.createElement('div');
  opponentHealth.className = 'combat-hud__health';
  opponentHealth.setAttribute('role', 'progressbar');
  opponentHealth.setAttribute('aria-label', 'Salud del oponente');
  const opponentFill = document.createElement('div');
  opponentFill.className = 'combat-hud__health-fill';
  opponentHealth.append(opponentFill);
  const opponentLabel = document.createElement('span');
  opponentLabel.className = 'combat-hud__health-label';
  opponentLabel.textContent = '100 / 100';
  const pause = button('PAUSA', 'pause');
  pause.classList.add('combat-hud__pause');
  pause.setAttribute('aria-label', 'Pausar combate');
  opponent.append(opponentName, opponentHealth, opponentLabel, pause);
  top.append(player, clock, opponent);

  const ability = document.createElement('div');
  ability.className = 'combat-hud__ability';
  ability.textContent = 'HABILIDAD · L / N';
  const bottom = document.createElement('div');
  bottom.className = 'combat-hud__bottom';
  const controls = document.createElement('p');
  controls.className = 'combat-hud__controls';
  controls.textContent = 'A / D mover · W / ESPACIO saltar · J atacar · K defender · ESC pausa';
  bottom.append(ability, controls);
  const notice = document.createElement('div');
  notice.className = 'combat-hud__notice';
  notice.hidden = true;
  notice.setAttribute('aria-live', 'polite');

  const overlay = document.createElement('div');
  overlay.className = 'combat-hud__overlay';
  overlay.hidden = true;
  const dialog = document.createElement('section');
  dialog.className = 'combat-hud__dialog';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'combat-dialog-title');
  const title = document.createElement('h1');
  title.id = 'combat-dialog-title';
  const detail = document.createElement('p');
  const actions = document.createElement('div');
  actions.className = 'combat-hud__actions';
  dialog.append(title, detail, actions);
  overlay.append(dialog);
  screen.append(top, bottom, notice, overlay);
  root.replaceChildren(screen);

  const setProgress = (bar: HTMLElement, fill: HTMLElement, label: HTMLElement, value: number, maximum: number): void => {
    const percent = maximum > 0 ? Math.max(0, Math.min(100, value / maximum * 100)) : 0;
    fill.style.width = `${percent}%`;
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', String(maximum));
    bar.setAttribute('aria-valuenow', String(value));
    label.textContent = `${value} / ${maximum}`;
  };

  const renderSnapshot = (snapshot: CombatSnapshot): void => {
    playerName.textContent = snapshot.player.name.toUpperCase();
    opponentName.textContent = snapshot.opponent.name.toUpperCase();
    setProgress(playerHealth, playerFill, playerLabel, snapshot.player.health, snapshot.player.maxHealth);
    setProgress(opponentHealth, opponentFill, opponentLabel, snapshot.opponent.health, snapshot.opponent.maxHealth);
    clock.textContent = String(snapshot.remainingSeconds).padStart(2, '0');
    ability.textContent = snapshot.player.abilityCooldownMs > 0
      ? `${snapshot.player.abilityLabel.toUpperCase()} · ${Math.ceil(snapshot.player.abilityCooldownMs / 1000)} S`
      : `${snapshot.player.abilityLabel.toUpperCase()} · LISTA (L / N)`;
    pause.disabled = snapshot.phase === 'COUNTDOWN' || snapshot.phase === 'RESOLVING' || snapshot.phase === 'FINISHED';
    if (snapshot.phase === 'COUNTDOWN') {
      hideOverlay();
      notice.hidden = false;
      notice.textContent = snapshot.countdownSeconds > 0 ? String(snapshot.countdownSeconds) : '¡LUCHA!';
    } else {
      notice.hidden = true;
    }
    if (snapshot.phase === 'PAUSED') showPause();
    if (snapshot.phase === 'ACTIVE') {
      const focusWasInOverlay = overlay.contains(document.activeElement);
      hideOverlay();
      if (focusWasInOverlay) pause.focus({ preventScroll: true });
    }
  };

  const addActions = (items: readonly { label: string; action: string }[]): void => {
    actions.replaceChildren();
    for (const item of items) {
      const control = button(item.label, item.action);
      actions.append(control);
    }
  };
  const hideOverlay = (): void => { overlay.hidden = true; };
  const showPause = (): void => {
    overlay.hidden = false;
    title.textContent = 'COMBATE EN PAUSA';
    detail.textContent = 'El reloj, la IA y las acciones están detenidos. W / A / D para moverte · J atacar · K defender · L / N habilidad.';
    addActions([
      { label: 'REANUDAR', action: 'resume' },
      { label: 'REINICIAR', action: 'restart' },
      { label: 'SALIR AL MENÚ', action: 'exit' },
    ]);
    actions.querySelector('button')?.focus({ preventScroll: true });
  };
  const showCombatError = ({ message }: { message: string }): void => {
    overlay.hidden = false;
    title.textContent = 'RESULTADO NO VALIDADO';
    detail.textContent = message;
    addActions([
      { label: 'REINTENTAR', action: 'restart' },
      { label: 'VOLVER AL MENÚ', action: 'exit' },
    ]);
    actions.querySelector('button')?.focus({ preventScroll: true });
  };

  screen.addEventListener('click', (event) => {
    const control = (event.target as Element | null)?.closest<HTMLButtonElement>('[data-combat-action]');
    switch (control?.dataset.combatAction) {
      case 'pause': sendCombatCommand('pause'); break;
      case 'resume': sendCombatCommand('resume'); break;
      case 'restart': sendCombatCommand('restart'); break;
      case 'exit': publishCombatExitRequest(); break;
    }
  }, { signal: lifetime.signal });
  onCombatSnapshot(renderSnapshot, lifetime.signal);
  onCombatLaunchError(showCombatError, lifetime.signal);

  return () => {
    lifetime.abort();
    root.replaceChildren();
    publishCombatViewDisposed();
  };
}
