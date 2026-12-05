import type {
  GamePreparationConfig,
  SelectionCatalog,
  SelectionDifficulty,
  SelectionFlowSnapshot,
  SelectionStep,
} from './selectionTypes';

const steps: readonly SelectionStep[] = [
  'character',
  'world',
  'stage',
  'difficulty',
  'preparation',
];

/** Estado único del flujo de preparación; no simula el estado de combate. */
export class SelectionFlow {
  private step: SelectionStep = 'character';
  private characterKey: string | null = null;
  private worldKey: string | null = null;
  private stageKey: string | null = null;
  private difficulty: SelectionDifficulty | null = null;

  getSnapshot(): SelectionFlowSnapshot {
    return {
      step: this.step,
      characterKey: this.characterKey,
      worldKey: this.worldKey,
      stageKey: this.stageKey,
      difficulty: this.difficulty,
    };
  }

  selectCharacter(key: string, catalog: SelectionCatalog): boolean {
    if (this.step !== 'character') return false;
    const option = catalog.characters.find((character) => character.key === key);
    if (!option || option.availability === 'locked') return false;
    if (catalog.source === 'local-preview' && !option.localCombatPlayable) return false;
    this.characterKey = option.key;
    return true;
  }

  selectWorld(key: string, catalog: SelectionCatalog): boolean {
    if (this.step !== 'world') return false;
    const option = catalog.worlds.find((world) => world.key === key);
    if (!option || option.availability === 'locked') return false;
    if (this.worldKey !== option.key) this.stageKey = null;
    this.worldKey = option.key;
    return true;
  }

  selectStage(key: string, catalog: SelectionCatalog): boolean {
    if (this.step !== 'stage' || !this.worldKey) return false;
    const option = catalog.stages.find((stage) => stage.key === key);
    if (!option || option.worldKey !== this.worldKey || option.availability === 'locked') return false;
    this.stageKey = option.key;
    return true;
  }

  selectDifficulty(difficulty: SelectionDifficulty): boolean {
    if (this.step !== 'difficulty') return false;
    if (difficulty !== 'EASY' && difficulty !== 'NORMAL' && difficulty !== 'HARD') return false;
    this.difficulty = difficulty;
    return true;
  }

  advance(catalog: SelectionCatalog): boolean {
    if (!this.hasCurrentSelection(catalog)) return false;
    const index = steps.indexOf(this.step);
    if (index < 0 || index >= steps.length - 1) return false;
    this.step = steps[index + 1];
    return true;
  }

  back(): boolean {
    const index = steps.indexOf(this.step);
    if (index <= 0) return false;
    this.step = steps[index - 1];
    return true;
  }

  createPreparation(catalog: SelectionCatalog): GamePreparationConfig | null {
    if (this.step !== 'preparation' || !this.hasCompleteSelection(catalog)) return null;

    const character = catalog.characters.find((option) => option.key === this.characterKey)!;
    const world = catalog.worlds.find((option) => option.key === this.worldKey)!;
    const stage = catalog.stages.find((option) => option.key === this.stageKey)!;

    return {
      schemaVersion: 1,
      origin: catalog.source,
      launchAllowed: false,
      selection: {
        character: { id: character.id, key: character.key, name: character.name },
        world: { id: world.id, key: world.key, name: world.name },
        stage: {
          id: stage.id,
          worldId: stage.worldId,
          key: stage.key,
          label: stage.label,
          stageNumber: stage.stageNumber,
          isBoss: stage.isBoss,
        },
        difficulty: this.difficulty!,
      },
    };
  }

  private hasCurrentSelection(catalog: SelectionCatalog): boolean {
    switch (this.step) {
      case 'character':
        return this.characterKey !== null && this.characterExists(catalog);
      case 'world':
        return this.characterKey !== null && this.characterExists(catalog) &&
          this.worldKey !== null && catalog.worlds.some((world) => world.key === this.worldKey && world.availability !== 'locked');
      case 'stage':
        return this.worldKey !== null && this.stageKey !== null &&
          catalog.stages.some((stage) => stage.key === this.stageKey && stage.worldKey === this.worldKey && stage.availability !== 'locked');
      case 'difficulty':
        return this.hasCompleteSelection(catalog) && this.difficulty !== null;
      case 'preparation':
        return false;
    }
  }

  private hasCompleteSelection(catalog: SelectionCatalog): boolean {
    return this.characterExists(catalog) &&
      this.worldKey !== null && catalog.worlds.some((world) => world.key === this.worldKey && world.availability !== 'locked') &&
      this.stageKey !== null && catalog.stages.some((stage) => stage.key === this.stageKey && stage.worldKey === this.worldKey && stage.availability !== 'locked') &&
      this.difficulty !== null;
  }

  private characterExists(catalog: SelectionCatalog): boolean {
    return this.characterKey !== null &&
      catalog.characters.some((character) => character.key === this.characterKey && character.availability !== 'locked' &&
        (catalog.source !== 'local-preview' || character.localCombatPlayable));
  }
}
