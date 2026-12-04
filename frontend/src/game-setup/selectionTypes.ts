export type SelectionAvailability = 'unlocked' | 'locked' | 'unknown';
export type SelectionDifficulty = 'EASY' | 'NORMAL' | 'HARD';
export type SelectionStep = 'character' | 'world' | 'stage' | 'difficulty' | 'preparation';

export interface CharacterOption {
  readonly id: number | null;
  readonly key: string;
  readonly name: string;
  readonly description: string | null;
  readonly availability: SelectionAvailability;
  readonly unlockRequirement: string | null;
  readonly attributes: Readonly<{ hp: number; attack: number; defense: number }> | null;
  readonly abilities: readonly string[] | null;
  readonly portraitUrl: string | null;
  readonly localCombatPlayable: boolean;
}

export interface WorldOption {
  readonly id: number | null;
  readonly key: string;
  readonly name: string;
  readonly description: string | null;
  readonly availability: SelectionAvailability;
  readonly unlockRequirement: string | null;
  readonly themeKey: string | null;
}

export interface StageOption {
  readonly id: number | null;
  readonly worldId: number | null;
  readonly key: string;
  readonly worldKey: string;
  readonly label: string;
  readonly stageNumber: number | null;
  readonly isBoss: boolean | null;
  readonly availability: SelectionAvailability;
  readonly unlockRequirement: string | null;
  readonly enemyName: string | null;
}

export interface SelectionCatalog {
  readonly source: 'backend' | 'local-preview';
  readonly characters: readonly CharacterOption[];
  readonly worlds: readonly WorldOption[];
  readonly stages: readonly StageOption[];
  readonly notice: string;
}

export interface GamePreparationConfig {
  readonly schemaVersion: 1;
  readonly origin: SelectionCatalog['source'];
  readonly launchAllowed: false;
  readonly selection: {
    readonly character: { readonly id: number | null; readonly key: string; readonly name: string };
    readonly world: { readonly id: number | null; readonly key: string; readonly name: string };
    readonly stage: {
      readonly id: number | null;
      readonly worldId: number | null;
      readonly key: string;
      readonly label: string;
      readonly stageNumber: number | null;
      readonly isBoss: boolean | null;
    };
    readonly difficulty: SelectionDifficulty;
  };
}

export interface SelectionFlowSnapshot {
  readonly step: SelectionStep;
  readonly characterKey: string | null;
  readonly worldKey: string | null;
  readonly stageKey: string | null;
  readonly difficulty: SelectionDifficulty | null;
}
