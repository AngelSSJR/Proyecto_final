import { LOCAL_ARENA } from './combatConfig';
import type { CombatantRuntime, CombatProjectile } from './combatTypes';

export type AbilityActivation =
  | { readonly kind: 'projectile'; readonly projectile: CombatProjectile }
  | { readonly kind: 'dash'; readonly targetX: number; readonly target: CombatantRuntime }
  | null;

export function activateSpecialAbility(
  fighter: CombatantRuntime,
  opponent: CombatantRuntime,
): AbilityActivation {
  if (fighter.abilityCooldownMs > 0 || fighter.health <= 0 || fighter.stunRemainingMs > 0 || fighter.guarding) return null;

  fighter.abilityCooldownMs = fighter.ability.cooldownMs;
  if (fighter.ability.id === 'dragon_wave') {
    return {
      kind: 'projectile',
      projectile: {
        owner: fighter.side,
        color: fighter.color,
        x: fighter.x + fighter.facing * 46,
        y: fighter.footY - 94,
        velocityX: fighter.facing * fighter.ability.speedPxPerSecond,
        remainingRange: fighter.ability.rangePx,
        damage: fighter.ability.damage,
        knockback: fighter.ability.knockback,
        stunMs: fighter.ability.stunMs,
        consumed: false,
      },
    };
  }

  const targetX = Math.max(
    LOCAL_ARENA.left + 36,
    Math.min(LOCAL_ARENA.right - 36, opponent.x - fighter.facing * fighter.ability.stopDistancePx),
  );
  if (Math.abs(targetX - fighter.x) < 12) {
    fighter.abilityCooldownMs = 0;
    return null;
  }
  fighter.dashTargetX = targetX;
  fighter.dashRemainingMs = Math.ceil(Math.abs(targetX - fighter.x) / fighter.ability.speedPxPerSecond * 1000) + 80;
  return { kind: 'dash', targetX, target: opponent };
}

export function applyLightningSlow(target: CombatantRuntime, durationMs: number, multiplier: number): void {
  target.slowRemainingMs = Math.max(target.slowRemainingMs, durationMs);
  target.slowMultiplier = Math.min(target.slowMultiplier, Math.max(0, Math.min(1, multiplier)));
}
