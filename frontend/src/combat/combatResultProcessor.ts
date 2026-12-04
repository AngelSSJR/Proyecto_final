import type { LocalCombatLaunch, CombatResult, CombatSnapshot } from './combatTypes';
import type { SelectionDifficulty } from '../game-setup/selectionTypes';
import { resolveHealthOutcome, resolveTimeOutcome } from './combatResults';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isNonNegativeFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isDifficulty(value: unknown): value is SelectionDifficulty {
  return value === 'EASY' || value === 'NORMAL' || value === 'HARD';
}

export function parseCombatResult(value: unknown): CombatResult | null {
  if (!isRecord(value)) return null;
  if (!isNonEmptyString(value.matchId)) return null;
  if (value.outcome !== 'VICTORY' && value.outcome !== 'DEFEAT' && value.outcome !== 'DRAW') return null;
  if (!isNonEmptyString(value.playerCharacter) || !isNonEmptyString(value.opponentCharacter)) return null;
  if (!isNonNegativeFiniteNumber(value.durationSeconds) ||
      !isNonNegativeFiniteNumber(value.playerHealthRemaining) ||
      !isNonNegativeFiniteNumber(value.opponentHealthRemaining) ||
      !isNonNegativeFiniteNumber(value.playerDamageDealt) ||
      !isNonNegativeFiniteNumber(value.opponentDamageDealt)) return null;
  if (!isDifficulty(value.difficulty)) return null;
  if (value.reason !== 'health-depleted' && value.reason !== 'time-expired') return null;
  if (value.origin !== 'local-preview' || value.persisted !== false) return null;
  if (value.reason === 'time-expired' &&
      (value.playerHealthRemaining <= 0 || value.opponentHealthRemaining <= 0)) return null;
  const semanticOutcome = value.reason === 'health-depleted'
    ? resolveHealthOutcome(value.playerHealthRemaining, value.opponentHealthRemaining)
    : resolveTimeOutcome(value.playerHealthRemaining, value.opponentHealthRemaining, 0);
  if (semanticOutcome !== value.outcome) return null;

  return value as unknown as CombatResult;
}

export type CombatResultProcessing =
  | { readonly status: 'accepted'; readonly result: CombatResult }
  | { readonly status: 'invalid' }
  | { readonly status: 'ignored' }
  | { readonly status: 'duplicate' };

/** Deduplica por partida y relaciona el evento con el lanzamiento local activo. */
export class CombatResultProcessor {
  private launch: LocalCombatLaunch | null = null;
  private matchId: string | null = null;
  private active = false;
  private consumed = false;

  beginMatch(launch: LocalCombatLaunch): void {
    this.launch = launch;
    this.matchId = null;
    this.active = false;
    this.consumed = false;
  }

  acceptSnapshot(value: unknown): void {
    if (!this.launch) return;
    if (!isRecord(value) || typeof value.matchId !== 'string' || typeof value.phase !== 'string') return;
    const snapshot = value as unknown as CombatSnapshot;
    if (snapshot.phase === 'COUNTDOWN' && snapshot.matchId.trim() && snapshot.matchId !== this.matchId) {
      this.matchId = snapshot.matchId;
      this.active = false;
      this.consumed = false;
      return;
    }
    if (this.consumed) return;
    if (snapshot.phase === 'ACTIVE' && snapshot.matchId === this.matchId) this.active = true;
  }

  consume(payload: unknown): CombatResultProcessing {
    if (this.consumed) return { status: 'duplicate' };
    if (!this.active || !this.launch || !this.matchId) return { status: 'ignored' };

    const result = parseCombatResult(payload);
    if (!result || result.matchId !== this.matchId ||
        result.playerCharacter !== this.launch.player.name ||
        result.opponentCharacter !== this.launch.opponent.name ||
        result.playerHealthRemaining > this.launch.player.stats.maxHealth ||
        result.opponentHealthRemaining > this.launch.opponent.stats.maxHealth ||
        result.difficulty !== this.launch.difficulty ||
        result.origin !== this.launch.preparation.origin) {
      return { status: 'invalid' };
    }
    this.consumed = true;
    this.active = false;
    return { status: 'accepted', result };
  }
}
