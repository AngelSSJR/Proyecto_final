import type { GamePreparationConfig, SelectionDifficulty } from '../game-setup/selectionTypes';
import type { FighterDefinition, FighterKey, LocalCombatLaunch } from './combatTypes';

const provisionalStats = {
  maxHealth: 100,
  attackDamage: 16,
  defense: 4,
  moveSpeed: 310,
  jumpVelocity: 650,
} as const;

const fighters: Readonly<Record<FighterKey, FighterDefinition>> = {
  ryuken: {
    key: 'ryuken',
    name: 'Ryuken',
    color: 0xdc2626,
    stats: provisionalStats,
    dataSource: 'local-provisional',
    ability: {
      id: 'dragon_wave',
      label: 'Dragon Wave',
      cooldownMs: 6500,
      damage: 22,
      rangePx: 250,
      speedPxPerSecond: 620,
      knockback: 120,
      stunMs: 400,
    },
  },
  zelaya: {
    key: 'zelaya',
    name: 'Zelaya',
    color: 0xf59e0b,
    stats: provisionalStats,
    dataSource: 'local-provisional',
    ability: {
      id: 'lightning_dash',
      label: 'Lightning Dash',
      cooldownMs: 6500,
      speedPxPerSecond: 900,
      stopDistancePx: 104,
      slowMultiplier: 0.6,
      slowDurationMs: 900,
    },
  },
};

export const LOCAL_FIGHTER_KEYS: readonly FighterKey[] = ['ryuken', 'zelaya'];
export const PROVISIONAL_MATCH_SECONDS = 99;
export const LOCAL_ARENA = { left: 104, right: 1176, groundY: 578 } as const;

export function getFighterDefinition(key: FighterKey): FighterDefinition {
  return fighters[key];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isDifficulty(value: unknown): value is SelectionDifficulty {
  return value === 'EASY' || value === 'NORMAL' || value === 'HARD';
}

/** Solo acepta la configuración local-preview conocida; no eleva autorización. */
export function resolveLocalCombatLaunch(value: unknown): LocalCombatLaunch | null {
  if (!isRecord(value) || value.schemaVersion !== 1 || value.origin !== 'local-preview' || value.launchAllowed !== false) return null;
  const selection = value.selection;
  if (!isRecord(selection)) return null;
  const character = selection.character;
  const world = selection.world;
  const stage = selection.stage;
  if (!isRecord(character) || !isRecord(world) || !isRecord(stage)) return null;
  if (character.id !== null || world.id !== null || stage.id !== null || stage.worldId !== null) return null;
  if (world.key !== 'preview-world-unknown' || world.name !== 'Mundo por definir' ||
      stage.key !== 'preview-stage-unknown' || stage.label !== 'Nivel por definir') return null;
  if (stage.stageNumber !== null || stage.isBoss !== null || !isDifficulty(selection.difficulty)) return null;

  const key = character.key;
  if (key !== 'ryuken' && key !== 'zelaya') return null;
  const selectedDefinition = fighters[key];
  if (character.name !== selectedDefinition.name) return null;
  const opponentKey: FighterKey = key === 'ryuken' ? 'zelaya' : 'ryuken';

  return {
    mode: 'local-preview',
    preparation: value as unknown as GamePreparationConfig,
    player: selectedDefinition,
    opponent: fighters[opponentKey],
    difficulty: selection.difficulty,
  };
}
