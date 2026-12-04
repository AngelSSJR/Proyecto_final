import type { PresentationContext } from '../presentation/presentationController';
import { previewSelectionCatalogProvider } from '../../game-setup/selectionCatalog';
import { SelectionFlow } from '../../game-setup/selectionFlow';
import { resolveLocalCombatLaunch } from '../../combat/combatConfig';
import { requestLocalCombat, onCombatLaunchError } from '../../combat/combatBridge';
import type {
  CharacterOption,
  GamePreparationConfig,
  SelectionCatalog,
  SelectionDifficulty,
  SelectionStep,
} from '../../game-setup/selectionTypes';
import './game-setup.css';

export const GAME_PREPARATION_READY_EVENT = 'battleworlds:game-preparation-ready';

const steps: readonly { key: SelectionStep; label: string }[] = [
  { key: 'character', label: 'Personaje' },
  { key: 'world', label: 'Mundo' },
  { key: 'stage', label: 'Nivel' },
  { key: 'difficulty', label: 'Dificultad' },
  { key: 'preparation', label: 'Preparación' },
];

const difficulties: readonly { key: SelectionDifficulty; label: string }[] = [
  { key: 'EASY', label: 'Fácil' },
  { key: 'NORMAL', label: 'Normal' },
  { key: 'HARD', label: 'Difícil' },
];

function createButton(label: string, action: string, className: string, disabled = false): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.dataset.setupAction = action;
  button.textContent = label;
  button.disabled = disabled;
  return button;
}

function appendText(parent: HTMLElement, className: string, text: string): HTMLElement {
  const element = document.createElement('p');
  element.className = className;
  element.textContent = text;
  parent.append(element);
  return element;
}

function availabilityLabel(availability: CharacterOption['availability']): string {
  if (availability === 'locked') return 'BLOQUEADO';
  if (availability === 'unlocked') return 'DISPONIBLE';
  return 'ESTADO NO VERIFICADO';
}

function createOptionButton(
  kind: 'character' | 'world' | 'stage',
  key: string,
  name: string,
  availability: CharacterOption['availability'],
  detail: string,
  selectedKey: string | null,
  canSelect = availability !== 'locked',
  statusOverride?: string,
): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'game-setup__option';
  button.dataset.setupOption = kind;
  button.dataset.optionKey = key;
  button.setAttribute('aria-pressed', String(selectedKey === key));
  button.disabled = !canSelect || availability === 'locked';

  const title = document.createElement('span');
  title.className = 'game-setup__option-name';
  title.textContent = name;
  const state = document.createElement('span');
  state.className = 'game-setup__option-status';
  state.textContent = statusOverride ?? availabilityLabel(availability);
  const description = document.createElement('span');
  description.className = 'game-setup__option-detail';
  description.textContent = detail;
  button.append(title, state, description);
  return button;
}

function appendSummary(
  summary: HTMLElement,
  catalog: SelectionCatalog,
  flow: SelectionFlow,
): void {
  const snapshot = flow.getSnapshot();
  const character = catalog.characters.find((option) => option.key === snapshot.characterKey);
  const world = catalog.worlds.find((option) => option.key === snapshot.worldKey);
  const stage = catalog.stages.find((option) => option.key === snapshot.stageKey);
  const values: readonly [string, string][] = [
    ['Personaje', character?.name ?? 'Sin seleccionar'],
    ['Mundo', world?.name ?? 'Sin seleccionar'],
    ['Nivel', stage?.label ?? 'Sin seleccionar'],
    ['Dificultad', difficulties.find((item) => item.key === snapshot.difficulty)?.label ?? 'Sin seleccionar'],
  ];
  const title = document.createElement('h2');
  title.textContent = 'RESUMEN';
  const list = document.createElement('dl');
  for (const [label, value] of values) {
    const term = document.createElement('dt');
    term.textContent = label;
    const description = document.createElement('dd');
    description.textContent = value;
    list.append(term, description);
  }
  summary.append(title, list);
}

function createShell(
  catalog: SelectionCatalog,
  flow: SelectionFlow,
  headingText: string,
  descriptionText: string,
): { screen: HTMLElement; panel: HTMLElement; footer: HTMLElement } {
  const screen = document.createElement('section');
  screen.className = 'game-setup';
  screen.setAttribute('aria-labelledby', 'game-setup-title');

  const header = document.createElement('header');
  header.className = 'game-setup__topbar';
  const brand = document.createElement('div');
  brand.className = 'game-setup__brand';
  const logo = document.createElement('img');
  logo.src = '/assets/branding/brand-battle-worlds-emblem-v01-1254x1254.png';
  logo.alt = 'BATTLE WORLDS';
  logo.width = 1254;
  logo.height = 1254;
  logo.decoding = 'async';
  brand.append(logo);

  const stepList = document.createElement('ol');
  stepList.className = 'game-setup__steps';
  const currentStep = flow.getSnapshot().step;
  const currentIndex = steps.findIndex((step) => step.key === currentStep);
  for (const [index, step] of steps.entries()) {
    const item = document.createElement('li');
    item.className = 'game-setup__step';
    if (step.key === currentStep) item.setAttribute('aria-current', 'step');
    const number = document.createElement('span');
    number.className = 'game-setup__step-index';
    number.textContent = `${String(index + 1).padStart(2, '0')} / ${String(steps.length).padStart(2, '0')}`;
    const label = document.createElement('span');
    label.textContent = step.label;
    item.append(number, label);
    stepList.append(item);
  }
  stepList.setAttribute('aria-label', `Paso ${currentIndex + 1} de ${steps.length}`);

  const exit = createButton('VOLVER AL MENÚ', 'exit', 'game-setup__exit');
  header.append(brand, stepList, exit);

  const main = document.createElement('main');
  main.className = 'game-setup__main';
  const notice = document.createElement('p');
  notice.className = 'game-setup__notice';
  notice.setAttribute('role', 'status');
  notice.textContent = catalog.notice;
  const eyebrow = document.createElement('p');
  eyebrow.className = 'game-setup__eyebrow';
  eyebrow.textContent = 'PREPARACIÓN DE PARTIDA';
  const title = document.createElement('h1');
  title.id = 'game-setup-title';
  title.className = 'game-setup__title';
  title.tabIndex = -1;
  title.textContent = headingText;
  const description = document.createElement('p');
  description.className = 'game-setup__description';
  description.textContent = descriptionText;

  const layout = document.createElement('div');
  layout.className = 'game-setup__layout';
  const panel = document.createElement('section');
  panel.className = 'game-setup__panel';
  panel.setAttribute('aria-label', headingText);
  const summary = document.createElement('aside');
  summary.className = 'game-setup__summary';
  summary.setAttribute('aria-label', 'Resumen de selección');
  appendSummary(summary, catalog, flow);
  layout.append(panel, summary);

  const footer = document.createElement('footer');
  footer.className = 'game-setup__footer';
  main.append(notice, eyebrow, title, description, layout, footer);
  screen.append(header, main);
  return { screen, panel, footer };
}

function renderCharacterStep(
  panel: HTMLElement,
  footer: HTMLElement,
  catalog: SelectionCatalog,
  flow: SelectionFlow,
): void {
  const grid = document.createElement('div');
  grid.className = 'game-setup__options';
  const selectedKey = flow.getSnapshot().characterKey;
  for (const character of catalog.characters) {
    const detail = [
      character.description ?? (character.localCombatPlayable
        ? 'Atributos, habilidades detalladas y arte canónico no disponibles; usa reglas locales provisionales.'
        : 'Este personaje todavía no está implementado en el combate local.'),
      character.availability === 'locked'
        ? `Requisito: ${character.unlockRequirement ?? 'no informado.'}`
        : '',
    ].filter(Boolean).join(' ');
    grid.append(createOptionButton(
      'character', character.key, character.name, character.availability, detail, selectedKey,
      character.localCombatPlayable,
      character.localCombatPlayable ? 'IMPLEMENTADO EN MVP LOCAL' : 'NO IMPLEMENTADO EN MVP LOCAL',
    ));
  }
  if (catalog.characters.length === 0) {
    appendText(panel, 'game-setup__feedback', 'No hay personajes disponibles para mostrar.');
  } else {
    panel.append(grid);
  }
  footer.append(
    createButton('VOLVER AL MENÚ', 'exit', 'game-setup__back'),
    createButton('CONTINUAR', 'next', 'game-setup__continue', selectedKey === null),
  );
}

function renderWorldStep(panel: HTMLElement, footer: HTMLElement, catalog: SelectionCatalog, flow: SelectionFlow): void {
  const grid = document.createElement('div');
  grid.className = 'game-setup__options';
  const selectedKey = flow.getSnapshot().worldKey;
  for (const world of catalog.worlds) {
    const detail = [
      world.description ?? 'Nombre, arte, desbloqueo y progreso aún no están disponibles desde el backend.',
      world.availability === 'locked' ? `Requisito: ${world.unlockRequirement ?? 'no informado.'}` : '',
    ].filter(Boolean).join(' ');
    grid.append(createOptionButton('world', world.key, world.name, world.availability, detail, selectedKey));
  }
  if (catalog.worlds.length === 0) appendText(panel, 'game-setup__feedback', 'No hay mundos en el catálogo.');
  else panel.append(grid);
  footer.append(
    createButton('PERSONAJE ANTERIOR', 'back', 'game-setup__back'),
    createButton('CONTINUAR', 'next', 'game-setup__continue', selectedKey === null),
  );
}

function renderStageStep(panel: HTMLElement, footer: HTMLElement, catalog: SelectionCatalog, flow: SelectionFlow): void {
  const snapshot = flow.getSnapshot();
  const stagesForWorld = catalog.stages.filter((stage) => stage.worldKey === snapshot.worldKey);
  const grid = document.createElement('div');
  grid.className = 'game-setup__options';
  for (const stage of stagesForWorld) {
    const kind = stage.isBoss === null ? 'Tipo de nivel no confirmado.' : stage.isBoss ? 'Nivel de jefe.' : 'Nivel normal.';
    const detail = [
      kind,
      stage.enemyName ? `Oponente: ${stage.enemyName}.` : 'Oponente no definido.',
      stage.availability === 'locked' ? `Requisito: ${stage.unlockRequirement ?? 'no informado.'}` : '',
    ].filter(Boolean).join(' ');
    grid.append(createOptionButton('stage', stage.key, stage.label, stage.availability, detail, snapshot.stageKey));
  }
  if (stagesForWorld.length === 0) appendText(panel, 'game-setup__feedback', 'Este mundo no tiene niveles disponibles en el catálogo.');
  else panel.append(grid);
  footer.append(
    createButton('MUNDOS ANTERIORES', 'back', 'game-setup__back'),
    createButton('CONTINUAR', 'next', 'game-setup__continue', snapshot.stageKey === null),
  );
}

function renderDifficultyStep(panel: HTMLElement, footer: HTMLElement, flow: SelectionFlow): void {
  const fieldset = document.createElement('fieldset');
  fieldset.className = 'game-setup__difficulty-list';
  const legend = document.createElement('legend');
  legend.textContent = 'Elige la dificultad que se enviará a la futura partida.';
  fieldset.append(legend);
  const selected = flow.getSnapshot().difficulty;
  for (const difficulty of difficulties) {
    const label = document.createElement('label');
    label.className = 'game-setup__difficulty-option';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'game-setup-difficulty';
    input.value = difficulty.key;
    input.dataset.setupDifficulty = difficulty.key;
    input.checked = selected === difficulty.key;
    const copy = document.createElement('span');
    copy.className = 'game-setup__difficulty-copy';
    const name = document.createElement('strong');
    name.textContent = difficulty.label;
    const note = document.createElement('span');
    note.textContent = 'Reglas de dificultad pendientes de conexión con el combate.';
    copy.append(name, note);
    label.append(input, copy);
    fieldset.append(label);
  }
  panel.append(fieldset);
  footer.append(
    createButton('NIVEL ANTERIOR', 'back', 'game-setup__back'),
    createButton('PREPARAR SELECCIÓN', 'next', 'game-setup__continue', selected === null),
  );
}

function renderPreparationStep(
  panel: HTMLElement,
  footer: HTMLElement,
  config: GamePreparationConfig | null,
  canStartLocalCombat: boolean,
): void {
  const ready = document.createElement('section');
  ready.className = 'game-setup__ready';
  ready.setAttribute('aria-labelledby', 'game-setup-ready-title');
  const title = document.createElement('h2');
  title.id = 'game-setup-ready-title';
  title.textContent = config ? 'CONFIGURACIÓN DE SELECCIÓN COMPLETA' : 'SELECCIÓN INCOMPLETA';
  ready.append(title);
  const message = document.createElement('p');
  message.className = config ? 'game-setup__feedback' : 'game-setup__feedback game-setup__feedback--error';
  message.textContent = config
    ? 'Combate local provisional: sin conexión al backend, sin persistencia y sin recompensas. Las estadísticas y el escenario son de prueba.'
    : 'No se pudo validar la selección. Regresa y completa todos los pasos.';
  ready.append(message);
  panel.append(ready);
  footer.append(
    createButton('AJUSTAR DIFICULTAD', 'back', 'game-setup__back'),
    createButton(canStartLocalCombat ? 'INICIAR COMBATE LOCAL' : 'COMBATE LOCAL NO DISPONIBLE',
      'start-local-match', 'game-setup__continue', !canStartLocalCombat),
    createButton('VOLVER AL MENÚ', 'exit', 'game-setup__back'),
  );
}

function renderLoading(root: HTMLElement, message: string, error = false): void {
  const screen = document.createElement('section');
  screen.className = 'game-setup';
  screen.setAttribute('aria-label', 'Carga del catálogo');
  const main = document.createElement('main');
  main.className = 'game-setup__main';
  const panel = document.createElement('div');
  panel.className = 'game-setup__panel game-setup__loading';
  panel.setAttribute('role', error ? 'alert' : 'status');
  const text = document.createElement('p');
  text.className = error ? 'game-setup__feedback game-setup__feedback--error' : 'game-setup__feedback';
  text.textContent = message;
  panel.append(text);
  if (error) panel.append(createButton('REINTENTAR', 'retry', 'game-setup__retry'));
  panel.append(createButton('VOLVER AL MENÚ', 'exit', 'game-setup__back'));
  main.append(panel);
  screen.append(main);
  root.replaceChildren(screen);
}

export function mountGameSetupScreen(context: PresentationContext): () => void {
  const { root, navigate } = context;
  const lifetime = new AbortController();
  const flow = new SelectionFlow();
  let catalog: SelectionCatalog | null = null;
  let disposed = false;

  const render = (): void => {
    if (disposed || !catalog) return;
    const snapshot = flow.getSnapshot();
    const step = steps.find((item) => item.key === snapshot.step)!;
    const descriptions: Record<SelectionStep, string> = {
      character: 'Elige un personaje para preparar la partida. Los datos que no estén disponibles se muestran como pendientes.',
      world: 'Selecciona el destino del flujo. El catálogo real de mundos todavía no está expuesto por el backend.',
      stage: 'Revisa los niveles del mundo seleccionado. Tipo, disponibilidad y progreso solo se mostrarán cuando existan datos verificados.',
      difficulty: 'La dificultad elegida modifica el tiempo de reacción, la defensa y la agresividad de la IA provisional.',
      preparation: 'Revisa los datos locales de prueba. Esta selección solo autoriza el combate provisional del navegador.',
    };
    const { screen, panel, footer } = createShell(catalog, flow, step.label.toUpperCase(), descriptions[snapshot.step]);

    switch (snapshot.step) {
      case 'character': renderCharacterStep(panel, footer, catalog, flow); break;
      case 'world': renderWorldStep(panel, footer, catalog, flow); break;
      case 'stage': renderStageStep(panel, footer, catalog, flow); break;
      case 'difficulty': renderDifficultyStep(panel, footer, flow); break;
      case 'preparation': {
        const config = flow.createPreparation(catalog);
        renderPreparationStep(panel, footer, config, resolveLocalCombatLaunch(config) !== null);
        break;
      }
    }

    root.replaceChildren(screen);
    screen.querySelector<HTMLElement>('#game-setup-title')?.focus({ preventScroll: true });
  };

  const loadCatalog = async (): Promise<void> => {
    renderLoading(root, 'Cargando catálogo de previsualización…');
    try {
      catalog = await previewSelectionCatalogProvider.load(lifetime.signal);
      render();
    } catch (error) {
      if (disposed || lifetime.signal.aborted) return;
      const message = error instanceof Error ? error.message : 'No se pudo cargar el catálogo.';
      renderLoading(root, `Error al cargar la selección: ${message}`, true);
    }
  };

  const onClick = (event: MouseEvent): void => {
    if (!(event.target instanceof Element)) return;
    const target = event.target.closest<HTMLElement>('[data-setup-action], [data-setup-option]');
    if (!target || !root.contains(target) || !catalog) return;

    const action = target.dataset.setupAction;
    if (action === 'exit') {
      navigate('main-menu');
      return;
    }
    if (action === 'retry') {
      void loadCatalog();
      return;
    }
    if (action === 'start-local-match') {
      const config = flow.createPreparation(catalog);
      if (resolveLocalCombatLaunch(config)) requestLocalCombat(config!);
      return;
    }
    if (action === 'back') {
      if (flow.back()) render();
      return;
    }
    if (action === 'next') {
      if (flow.advance(catalog)) {
        render();
        const config = flow.createPreparation(catalog);
        if (config) {
          document.dispatchEvent(new CustomEvent<GamePreparationConfig>(GAME_PREPARATION_READY_EVENT, { detail: config }));
        }
      }
      return;
    }

    const kind = target.dataset.setupOption;
    const key = target.dataset.optionKey;
    if (!key) return;
    if (kind === 'character') flow.selectCharacter(key, catalog);
    else if (kind === 'world') flow.selectWorld(key, catalog);
    else if (kind === 'stage') flow.selectStage(key, catalog);
    render();
  };

  const onChange = (event: Event): void => {
    if (!(event.target instanceof HTMLInputElement) || !catalog) return;
    const value = event.target.dataset.setupDifficulty;
    if (value === 'EASY' || value === 'NORMAL' || value === 'HARD') {
      flow.selectDifficulty(value);
      render();
    }
  };

  root.addEventListener('click', onClick, { signal: lifetime.signal });
  root.addEventListener('change', onChange, { signal: lifetime.signal });
  onCombatLaunchError(({ message }) => {
    if (disposed || !catalog) return;
    const status = root.querySelector<HTMLElement>('.game-setup__notice');
    if (status) status.textContent = message;
  }, lifetime.signal);
  void loadCatalog();

  return () => {
    if (disposed) return;
    disposed = true;
    lifetime.abort();
  };
}
