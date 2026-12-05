import type {
  CharacterOption,
  SelectionCatalog,
  StageOption,
  WorldOption,
} from './selectionTypes';

export interface SelectionCatalogProvider {
  load(signal?: AbortSignal): Promise<SelectionCatalog>;
}

const characterNames = [
  ['ryuken', 'Ryuken'],
  ['zelaya', 'Zelaya'],
  ['brokkan', 'Brokkan'],
  ['sub-kael', 'Sub-Kael'],
  ['noob-malakor', 'Noob-Malakor'],
  ['general-varkhan', 'General Varkhan'],
  ['black-kael', 'Black Kael'],
] as const;

const characters: readonly CharacterOption[] = characterNames.map(([key, name]) => ({
  id: null,
  key,
  name,
  description: null,
  availability: 'unknown',
  unlockRequirement: null,
  attributes: null,
  abilities: null,
  portraitUrl: null,
  localCombatPlayable: key === 'ryuken' || key === 'zelaya',
}));

const worlds: readonly WorldOption[] = [{
  id: null,
  key: 'preview-world-unknown',
  name: 'Mundo por definir',
  description: null,
  availability: 'unknown',
  unlockRequirement: null,
  themeKey: null,
}];

const stages: readonly StageOption[] = [{
  id: null,
  worldId: null,
  key: 'preview-stage-unknown',
  worldKey: 'preview-world-unknown',
  label: 'Nivel por definir',
  stageNumber: null,
  isBoss: null,
  availability: 'unknown',
  unlockRequirement: null,
  enemyName: null,
}];

/**
 * Adaptador temporal para desarrollar el flujo de selección. El backend actual
 * no expone catálogos; estos registros no certifican disponibilidad ni progreso.
 */
export const previewSelectionCatalogProvider: SelectionCatalogProvider = {
  async load(signal): Promise<SelectionCatalog> {
    if (signal?.aborted) throw new Error('La carga del catálogo fue cancelada.');
    await Promise.resolve();
    if (signal?.aborted) throw new Error('La carga del catálogo fue cancelada.');

    return {
      source: 'local-preview',
      characters,
      worlds,
      stages,
      notice: 'Previsualización local: el backend no expone catálogos ni estados de desbloqueo. Estos datos no autorizan una partida real.',
    };
  },
};
