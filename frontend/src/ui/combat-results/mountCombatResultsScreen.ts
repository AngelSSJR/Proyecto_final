import type { PresentationContext } from '../presentation/presentationController';
import { onCombatLaunchError } from '../../combat/combatBridge';
import type { CombatResult } from '../../combat/combatTypes';
import './combat-results.css';

export interface CombatResultActions {
  readonly onRetry: () => void;
  readonly onMainMenu: () => void;
}

function formatDuration(seconds: number): string {
  const total = Math.floor(seconds);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function difficultyLabel(difficulty: CombatResult['difficulty']): string {
  if (difficulty === 'EASY') return 'Fácil';
  if (difficulty === 'HARD') return 'Difícil';
  return 'Normal';
}

function finishReasonLabel(reason: CombatResult['reason']): string {
  return reason === 'health-depleted' ? 'Salud agotada' : 'Tiempo agotado';
}

function appendStat(list: HTMLElement, label: string, value: string): void {
  const wrapper = document.createElement('div');
  wrapper.className = 'combat-results__stat';
  const term = document.createElement('dt');
  term.textContent = label;
  const description = document.createElement('dd');
  description.textContent = value;
  wrapper.append(term, description);
  list.append(wrapper);
}

export function mountCombatResultsScreen(
  { root }: PresentationContext,
  result: CombatResult,
  actions: CombatResultActions,
): () => void {
  const lifetime = new AbortController();
  const victory = result.outcome === 'VICTORY';
  const defeat = result.outcome === 'DEFEAT';
  const outcomeClass = victory ? 'victory' : defeat ? 'defeat' : 'draw';
  const screen = document.createElement('main');
  screen.className = `combat-results combat-results--${outcomeClass}`;
  screen.setAttribute('aria-labelledby', 'combat-results-title');

  const panel = document.createElement('section');
  panel.className = 'combat-results__panel';
  panel.setAttribute('aria-label', 'Resultado del combate local');
  const brand = document.createElement('div');
  brand.className = 'combat-results__brand';
  const emblem = document.createElement('img');
  emblem.src = '/assets/branding/brand-battle-worlds-emblem-v01-1254x1254.png';
  emblem.alt = 'Emblema de BATTLE WORLDS';
  emblem.width = 1254;
  emblem.height = 1254;
  emblem.decoding = 'async';
  brand.append(emblem);

  const eyebrow = document.createElement('p');
  eyebrow.className = 'combat-results__eyebrow';
  eyebrow.textContent = 'CIERRE DE COMBATE · PREVISUALIZACIÓN LOCAL';
  const title = document.createElement('h1');
  title.id = 'combat-results-title';
  title.className = 'combat-results__title';
  title.tabIndex = -1;
  title.textContent = victory ? 'VICTORIA' : defeat ? 'DERROTA' : 'EMPATE';
  const winner = document.createElement('p');
  winner.className = 'combat-results__winner';
  winner.textContent = victory
    ? `GANADOR · ${result.playerCharacter}  /  Rival · ${result.opponentCharacter}`
    : defeat
      ? `GANADOR · ${result.opponentCharacter}  /  Jugador · ${result.playerCharacter}`
      : `${result.playerCharacter}  ·  ${result.opponentCharacter}  /  Sin ganador`;

  const stats = document.createElement('dl');
  stats.className = 'combat-results__stats';
  appendStat(stats, 'Personaje utilizado', result.playerCharacter);
  appendStat(stats, 'Oponente', result.opponentCharacter);
  appendStat(stats, 'Resultado', victory ? 'Victoria' : defeat ? 'Derrota' : 'Empate');
  appendStat(stats, 'Duración', formatDuration(result.durationSeconds));
  appendStat(stats, 'Salud restante · jugador / rival', `${result.playerHealthRemaining} / ${result.opponentHealthRemaining}`);
  appendStat(stats, 'Daño · jugador / rival', `${result.playerDamageDealt} / ${result.opponentDamageDealt}`);
  appendStat(stats, 'Dificultad', difficultyLabel(result.difficulty));
  appendStat(stats, 'Finalización', finishReasonLabel(result.reason));

  const note = document.createElement('p');
  note.className = 'combat-results__notice';
  note.textContent = 'MODO LOCAL NO PERSISTENTE · No se conceden monedas ni desbloqueos; este resultado no modifica el perfil ni se guarda en el backend.';
  const error = document.createElement('p');
  error.className = 'combat-results__error';
  error.setAttribute('role', 'alert');
  const controls = document.createElement('div');
  controls.className = 'combat-results__actions';
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'combat-results__button combat-results__button--primary';
  retry.textContent = 'REINTENTAR';
  const menu = document.createElement('button');
  menu.type = 'button';
  menu.className = 'combat-results__button';
  menu.textContent = 'VOLVER AL MENÚ';
  retry.addEventListener('click', actions.onRetry, { signal: lifetime.signal });
  menu.addEventListener('click', actions.onMainMenu, { signal: lifetime.signal });
  controls.append(retry, menu);

  panel.append(brand, eyebrow, title, winner, stats, note, error, controls);
  screen.append(panel);
  root.replaceChildren(screen);
  onCombatLaunchError(({ message }) => { error.textContent = message; }, lifetime.signal);
  title.focus({ preventScroll: true });

  return () => {
    lifetime.abort();
    root.replaceChildren();
  };
}
