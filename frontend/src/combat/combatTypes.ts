import type { GamePreparationConfig, SelectionDifficulty } from '../game-setup/selectionTypes';

export type CombatPhase = 'COUNTDOWN' | 'ACTIVE' | 'PAUSED' | 'RESOLVING' | 'FINISHED' | 'DESTROYED';
export type CombatSide = 'player' | 'opponent';
export type FighterKey = 'ryuken' | 'zelaya';
export type MatchOutcome = 'VICTORY' | 'DEFEAT' | 'DRAW';
export type MatchFinishReason = 'health-depleted' | 'time-expired';

export interface FighterStats {
  readonly maxHealth: number;
  readonly attackDamage: number;
  readonly defense: number;
  readonly moveSpeed: number;
  readonly jumpVelocity: number;
}

export interface DragonWaveDefinition {
  readonly id: 'dragon_wave';
  readonly label: 'Dragon Wave';
  readonly cooldownMs: number;
  readonly damage: number;
  readonly rangePx: number;
  readonly speedPxPerSecond: number;
  readonly knockback: number;
  readonly stunMs: number;
}

export interface LightningDashDefinition {
  readonly id: 'lightning_dash';
  readonly label: 'Lightning Dash';
  readonly cooldownMs: number;
  readonly speedPxPerSecond: number;
  readonly stopDistancePx: number;
  readonly slowMultiplier: number;
  readonly slowDurationMs: number;
}

export type AbilityDefinition = DragonWaveDefinition | LightningDashDefinition;

export interface FighterDefinition {
  readonly key: FighterKey;
  readonly name: 'Ryuken' | 'Zelaya';
  readonly color: number;
  readonly ability: AbilityDefinition;
  readonly stats: FighterStats;
  readonly dataSource: 'local-provisional';
}

export interface CombatantRuntime extends FighterDefinition {
  readonly side: CombatSide;
  x: number;
  footY: number;
  velocityX: number;
  velocityY: number;
  health: number;
  facing: -1 | 1;
  guarding: boolean;
  grounded: boolean;
  stunRemainingMs: number;
  slowRemainingMs: number;
  slowMultiplier: number;
  abilityCooldownMs: number;
  attackCooldownMs: number;
  attackElapsedMs: number;
  attackHitApplied: boolean;
  dashTargetX: number | null;
  dashRemainingMs: number;
}

export interface CombatIntent {
  readonly direction: -1 | 0 | 1;
  readonly jumpPressed: boolean;
  readonly attackPressed: boolean;
  readonly guard: boolean;
  readonly abilityPressed: boolean;
}

export interface Rect {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface CombatProjectile {
  readonly owner: CombatSide;
  readonly color: number;
  x: number;
  readonly y: number;
  readonly velocityX: number;
  remainingRange: number;
  readonly damage: number;
  readonly knockback: number;
  readonly stunMs: number;
  consumed: boolean;
}

export interface CombatSnapshot {
  readonly matchId: string;
  readonly phase: CombatPhase;
  readonly countdownSeconds: number;
  readonly remainingSeconds: number;
  readonly player: {
    readonly name: string;
    readonly health: number;
    readonly maxHealth: number;
    readonly abilityLabel: string;
    readonly abilityCooldownMs: number;
    readonly abilityCooldownMsTotal: number;
  };
  readonly opponent: {
    readonly name: string;
    readonly health: number;
    readonly maxHealth: number;
  };
}

export interface CombatResult {
  readonly matchId: string;
  readonly outcome: MatchOutcome;
  readonly playerCharacter: string;
  readonly opponentCharacter: string;
  readonly durationSeconds: number;
  readonly playerHealthRemaining: number;
  readonly opponentHealthRemaining: number;
  readonly playerDamageDealt: number;
  readonly opponentDamageDealt: number;
  readonly difficulty: SelectionDifficulty;
  readonly reason: MatchFinishReason;
  readonly origin: GamePreparationConfig['origin'];
  readonly persisted: false;
}

export interface LocalCombatLaunch {
  readonly mode: 'local-preview';
  readonly preparation: GamePreparationConfig;
  readonly player: FighterDefinition;
  readonly opponent: FighterDefinition;
  readonly difficulty: SelectionDifficulty;
}
