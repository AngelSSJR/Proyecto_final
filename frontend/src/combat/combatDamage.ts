import type { CombatantRuntime } from './combatTypes';

export interface DamageResolution {
  readonly healthLost: number;
  readonly blocked: boolean;
}

export function applyCombatDamage(
  target: CombatantRuntime,
  attackerX: number,
  rawDamage: number,
  knockback: number,
  stunMs: number,
): DamageResolution {
  const attackerIsInFront = Math.sign(attackerX - target.x) === target.facing;
  const blocked = target.guarding && attackerIsInFront;
  const defenseReduction = Math.min(0.35, target.stats.defense * 0.035);
  const guardMultiplier = blocked ? 0.35 : 1;
  const healthLost = Math.min(
    target.health,
    Math.max(1, Math.round(rawDamage * (1 - defenseReduction) * guardMultiplier)),
  );

  target.health = Math.max(0, target.health - healthLost);
  target.velocityX = Math.sign(target.x - attackerX || target.facing) * knockback * (blocked ? 0.35 : 1);
  if (!blocked) target.stunRemainingMs = Math.max(target.stunRemainingMs, stunMs);
  target.guarding = false;

  return { healthLost, blocked };
}
