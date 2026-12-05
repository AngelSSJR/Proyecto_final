import type { CombatantRuntime } from './combatTypes';

export const BASIC_ATTACK = {
  cooldownMs: 460,
  startupMs: 110,
  activeMs: 140,
  recoveryMs: 260,
  knockback: 150,
  stunMs: 240,
} as const;

export function beginBasicAttack(fighter: CombatantRuntime): boolean {
  if (fighter.health <= 0 || fighter.stunRemainingMs > 0 || fighter.guarding ||
      fighter.attackCooldownMs > 0 || fighter.attackElapsedMs >= 0 || fighter.dashRemainingMs > 0) return false;
  fighter.attackElapsedMs = 0;
  fighter.attackHitApplied = false;
  fighter.attackCooldownMs = BASIC_ATTACK.cooldownMs;
  return true;
}

export function tickAttack(fighter: CombatantRuntime, deltaMs: number): void {
  fighter.attackCooldownMs = Math.max(0, fighter.attackCooldownMs - deltaMs);
  if (fighter.attackElapsedMs < 0) return;
  fighter.attackElapsedMs += deltaMs;
  if (fighter.attackElapsedMs >= BASIC_ATTACK.startupMs + BASIC_ATTACK.activeMs + BASIC_ATTACK.recoveryMs) {
    fighter.attackElapsedMs = -1;
    fighter.attackHitApplied = false;
  }
}

export function isAttackActive(fighter: CombatantRuntime): boolean {
  return fighter.attackElapsedMs >= BASIC_ATTACK.startupMs &&
    fighter.attackElapsedMs < BASIC_ATTACK.startupMs + BASIC_ATTACK.activeMs;
}
