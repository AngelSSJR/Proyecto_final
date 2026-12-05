import type { CombatIntent, CombatantRuntime } from './combatTypes';

export interface ArenaBounds {
  readonly left: number;
  readonly right: number;
  readonly groundY: number;
}

export function moveCombatant(
  fighter: CombatantRuntime,
  intent: CombatIntent,
  deltaSeconds: number,
  arena: ArenaBounds,
): void {
  if (intent.jumpPressed && fighter.grounded && fighter.stunRemainingMs <= 0 && fighter.dashRemainingMs <= 0) {
    fighter.velocityY = -fighter.stats.jumpVelocity;
    fighter.grounded = false;
  }

  if (fighter.dashRemainingMs > 0 && fighter.dashTargetX !== null) {
    const difference = fighter.dashTargetX - fighter.x;
    const direction = Math.sign(difference);
    const step = fighter.ability.id === 'lightning_dash'
      ? fighter.ability.speedPxPerSecond * deltaSeconds
      : 0;
    if (Math.abs(difference) <= step || direction === 0) {
      fighter.x = fighter.dashTargetX;
      fighter.dashRemainingMs = 0;
      fighter.dashTargetX = null;
    } else {
      fighter.x += direction * step;
      fighter.dashRemainingMs = Math.max(0, fighter.dashRemainingMs - deltaSeconds * 1000);
      if (fighter.dashRemainingMs === 0) fighter.dashTargetX = null;
    }
  } else {
    const stunned = fighter.stunRemainingMs > 0;
    const guardMultiplier = intent.guard ? 0.32 : 1;
    const slowMultiplier = fighter.slowRemainingMs > 0 ? fighter.slowMultiplier : 1;
    const attackMultiplier = fighter.attackElapsedMs >= 0 ? 0.78 : 1;
    const targetVelocity = stunned
      ? 0
      : intent.direction * fighter.stats.moveSpeed * guardMultiplier * slowMultiplier * attackMultiplier;
    if (stunned) {
      fighter.velocityX *= Math.max(0, 1 - deltaSeconds * 5.5);
    } else {
      fighter.velocityX = targetVelocity;
    }
    fighter.x += fighter.velocityX * deltaSeconds;
  }

  fighter.x = Math.max(arena.left + 36, Math.min(arena.right - 36, fighter.x));

  if (!fighter.grounded) {
    fighter.velocityY += 1700 * deltaSeconds;
    fighter.footY += fighter.velocityY * deltaSeconds;
    if (fighter.footY >= arena.groundY) {
      fighter.footY = arena.groundY;
      fighter.velocityY = 0;
      fighter.grounded = true;
    }
  }
}
