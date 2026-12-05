import type { CombatantRuntime, Rect } from './combatTypes';

export function intersects(first: Rect, second: Rect): boolean {
  return first.left < second.right && first.right > second.left &&
    first.top < second.bottom && first.bottom > second.top;
}

export function fighterBounds(fighter: CombatantRuntime): Rect {
  return {
    left: fighter.x - 30,
    right: fighter.x + 30,
    top: fighter.footY - 142,
    bottom: fighter.footY,
  };
}

export function attackBounds(fighter: CombatantRuntime): Rect {
  const centerX = fighter.x + fighter.facing * 72;
  return {
    left: centerX - 40,
    right: centerX + 40,
    top: fighter.footY - 126,
    bottom: fighter.footY - 48,
  };
}

export function resolveBodyOverlap(player: CombatantRuntime, opponent: CombatantRuntime): void {
  const minimumDistance = 62;
  const difference = opponent.x - player.x;
  const distance = Math.abs(difference);
  if (distance >= minimumDistance) return;
  const direction = difference === 0 ? 1 : Math.sign(difference);
  const correction = (minimumDistance - distance) / 2;
  player.x -= direction * correction;
  opponent.x += direction * correction;
}
