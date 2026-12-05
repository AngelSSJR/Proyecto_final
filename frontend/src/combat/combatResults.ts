import type { MatchOutcome } from './combatTypes';

export function resolveHealthOutcome(playerHealth: number, opponentHealth: number): MatchOutcome | null {
  if (playerHealth > 0 && opponentHealth > 0) return null;
  if (playerHealth <= 0 && opponentHealth <= 0) return 'DRAW';
  return opponentHealth <= 0 ? 'VICTORY' : 'DEFEAT';
}

export function resolveTimeOutcome(playerHealth: number, opponentHealth: number, remainingSeconds: number): MatchOutcome | null {
  if (remainingSeconds > 0) return null;
  if (playerHealth === opponentHealth) return 'DRAW';
  return playerHealth > opponentHealth ? 'VICTORY' : 'DEFEAT';
}
