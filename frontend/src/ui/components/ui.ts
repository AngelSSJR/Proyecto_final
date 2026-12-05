export type ButtonVariant = 'primary' | 'secondary' | 'danger';
export type BadgeTone = 'neutral' | 'accent' | 'gold' | 'success' | 'warning' | 'danger';
export type StatusTone = 'neutral' | 'success' | 'warning' | 'danger';

export interface ButtonOptions {
  label: string;
  variant?: ButtonVariant;
  accessibleLabel?: string;
  disabled?: boolean;
  type?: 'button' | 'submit' | 'reset';
}

export interface ProgressOptions {
  value: number;
  max?: number;
  label: string;
  valueText?: string;
}

export interface ModalOptions {
  title: string;
  labelledBy?: string;
}

export function createButton(options: ButtonOptions): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = options.type ?? 'button';
  button.className = `bw-button bw-button--${options.variant ?? 'primary'}`;
  button.textContent = options.label;
  button.disabled = options.disabled ?? false;
  if (options.accessibleLabel) button.setAttribute('aria-label', options.accessibleLabel);
  return button;
}

export function createPanel(content?: string | Node, className = ''): HTMLElement {
  const panel = document.createElement('section');
  panel.className = ['bw-panel', className].filter(Boolean).join(' ');
  if (typeof content === 'string') panel.textContent = content;
  else if (content) panel.append(content);
  return panel;
}

export function createCard(title: string, content?: string | Node): HTMLElement {
  const card = document.createElement('article');
  card.className = 'bw-card';
  const body = document.createElement('div');
  body.className = 'bw-card__body';
  const heading = document.createElement('h3');
  heading.textContent = title;
  body.append(heading);
  if (typeof content === 'string') {
    const description = document.createElement('p');
    description.textContent = content;
    body.append(description);
  } else if (content) {
    body.append(content);
  }
  card.append(body);
  return card;
}

export function createBadge(label: string, tone: BadgeTone = 'neutral'): HTMLSpanElement {
  const badge = document.createElement('span');
  badge.className = `bw-badge bw-badge--${tone}`;
  badge.textContent = label;
  return badge;
}

export function createProgress(options: ProgressOptions): HTMLDivElement {
  const max = Number.isFinite(options.max) && (options.max ?? 0) > 0 ? options.max! : 100;
  const value = Math.min(max, Math.max(0, Number.isFinite(options.value) ? options.value : 0));
  const progress = document.createElement('div');
  progress.className = 'bw-progress';
  progress.setAttribute('role', 'progressbar');
  progress.setAttribute('aria-label', options.label);
  progress.setAttribute('aria-valuemin', '0');
  progress.setAttribute('aria-valuemax', String(max));
  progress.setAttribute('aria-valuenow', String(value));
  if (options.valueText) progress.setAttribute('aria-valuetext', options.valueText);

  const track = document.createElement('span');
  track.className = 'bw-progress__track';
  const fill = document.createElement('span');
  fill.className = 'bw-progress__fill';
  fill.style.width = `${(value / max) * 100}%`;
  track.append(fill);
  progress.append(track);
  return progress;
}

export function createStatus(label: string, tone: StatusTone = 'neutral'): HTMLSpanElement {
  const status = document.createElement('span');
  status.className = `bw-status bw-status--${tone}`;
  status.setAttribute('role', 'status');
  status.textContent = label;
  return status;
}

export function createModal(options: ModalOptions): HTMLDialogElement {
  const dialog = document.createElement('dialog');
  dialog.className = 'bw-modal';
  const heading = document.createElement('h2');
  heading.className = 'bw-section-heading bw-modal__title';
  heading.id = options.labelledBy ?? `bw-modal-title-${crypto.randomUUID()}`;
  heading.textContent = options.title;
  dialog.setAttribute('aria-labelledby', heading.id);
  const content = document.createElement('div');
  content.className = 'bw-modal__content';
  dialog.append(heading, content);
  return dialog;
}

export function createSectionHeading(title: string, eyebrow?: string): HTMLElement {
  const header = document.createElement('header');
  header.className = 'bw-section-heading';
  if (eyebrow) {
    const kicker = document.createElement('p');
    kicker.className = 'bw-section-heading__eyebrow';
    kicker.textContent = eyebrow;
    header.append(kicker);
  }
  const heading = document.createElement('h2');
  heading.className = 'bw-section-heading__title';
  heading.textContent = title;
  header.append(heading);
  return header;
}

export function createEmptyState(title: string, message: string): HTMLElement {
  const state = document.createElement('section');
  state.className = 'bw-empty-state';
  state.setAttribute('aria-live', 'polite');
  const heading = document.createElement('h3');
  heading.textContent = title;
  const description = document.createElement('p');
  description.textContent = message;
  state.append(heading, description);
  return state;
}

export function createNavigation(items: readonly { label: string; href: string; current?: boolean }[]): HTMLElement {
  const nav = document.createElement('nav');
  nav.className = 'bw-navigation';
  nav.setAttribute('aria-label', 'Navegación');
  const list = document.createElement('ul');
  list.className = 'bw-navigation__list';
  for (const item of items) {
    const entry = document.createElement('li');
    const link = document.createElement('a');
    link.className = 'bw-navigation__link';
    link.href = item.href;
    link.textContent = item.label;
    if (item.current) link.setAttribute('aria-current', 'page');
    entry.append(link);
    list.append(entry);
  }
  nav.append(list);
  return nav;
}
