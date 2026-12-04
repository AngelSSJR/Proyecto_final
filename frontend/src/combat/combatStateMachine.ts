import type { CombatPhase } from './combatTypes';

const transitions: Readonly<Record<CombatPhase, readonly CombatPhase[]>> = {
  COUNTDOWN: ['ACTIVE', 'DESTROYED'],
  ACTIVE: ['PAUSED', 'RESOLVING', 'DESTROYED'],
  PAUSED: ['ACTIVE', 'RESOLVING', 'DESTROYED'],
  RESOLVING: ['FINISHED', 'DESTROYED'],
  FINISHED: ['DESTROYED'],
  DESTROYED: [],
};

export class CombatStateMachine {
  private current: CombatPhase = 'COUNTDOWN';

  get state(): CombatPhase {
    return this.current;
  }

  transition(next: CombatPhase): boolean {
    if (!transitions[this.current].includes(next)) return false;
    this.current = next;
    return true;
  }
}
