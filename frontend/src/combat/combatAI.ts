import type { SelectionDifficulty } from '../game-setup/selectionTypes';
import type { CombatIntent, CombatantRuntime } from './combatTypes';

export interface AiProfile {
  readonly reactionMs: number;
  readonly preferredDistance: number;
  readonly attackChance: number;
  readonly guardChance: number;
  readonly jumpChance: number;
  readonly specialMinDistance: number;
}

export interface AiMemory {
  thinkRemainingMs: number;
  intent: CombatIntent;
}

const profiles: Readonly<Record<SelectionDifficulty, AiProfile>> = {
  EASY: { reactionMs: 760, preferredDistance: 148, attackChance: 0.42, guardChance: 0.2, jumpChance: 0.06, specialMinDistance: 145 },
  NORMAL: { reactionMs: 480, preferredDistance: 120, attackChance: 0.62, guardChance: 0.4, jumpChance: 0.13, specialMinDistance: 130 },
  HARD: { reactionMs: 285, preferredDistance: 98, attackChance: 0.78, guardChance: 0.62, jumpChance: 0.24, specialMinDistance: 118 },
};

export function getAiProfile(difficulty: SelectionDifficulty): AiProfile {
  return profiles[difficulty];
}

export function createAiMemory(): AiMemory {
  return {
    thinkRemainingMs: 0,
    intent: { direction: 0, jumpPressed: false, attackPressed: false, guard: false, abilityPressed: false },
  };
}

export function decideAiIntent(
  memory: AiMemory,
  difficulty: SelectionDifficulty,
  fighter: CombatantRuntime,
  player: CombatantRuntime,
  deltaMs: number,
): CombatIntent {
  memory.thinkRemainingMs -= deltaMs;
  if (memory.thinkRemainingMs > 0) {
    return { ...memory.intent, jumpPressed: false, attackPressed: false, abilityPressed: false };
  }

  const profile = profiles[difficulty];
  memory.thinkRemainingMs = profile.reactionMs * (0.82 + Math.random() * 0.36);
  const distance = Math.abs(player.x - fighter.x);
  const towardPlayer: -1 | 1 = player.x > fighter.x ? 1 : -1;
  const awayFromPlayer: -1 | 1 = towardPlayer === 1 ? -1 : 1;
  const playerThreatening = player.attackElapsedMs >= 80 && player.attackElapsedMs <= 285 && distance < 145;
  const guard = playerThreatening && Math.random() < profile.guardChance;
  let direction: -1 | 0 | 1 = 0;

  if (!guard && distance > profile.preferredDistance + 28) direction = towardPlayer;
  else if (!guard && distance < profile.preferredDistance - 52 && Math.random() < 0.34) direction = awayFromPlayer;

  const attackPressed = !guard && distance < 116 && Math.random() < profile.attackChance;
  const abilityPressed = !guard && distance > profile.specialMinDistance &&
    distance <= (fighter.ability.id === 'dragon_wave' ? fighter.ability.rangePx : 430) &&
    fighter.abilityCooldownMs <= profile.reactionMs && Math.random() < profile.attackChance * 0.56;
  const jumpPressed = fighter.grounded &&
    (player.footY < fighter.footY - 72 || (distance > 185 && Math.random() < profile.jumpChance));

  memory.intent = { direction, jumpPressed, attackPressed, guard, abilityPressed };
  return memory.intent;
}
