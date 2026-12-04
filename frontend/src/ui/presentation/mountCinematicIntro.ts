import './cinematic-intro.css';
import { WelcomeParticles } from '../welcome/welcomeParticles';
import type { PresentationContext, ScreenCleanup } from './presentationController';

export type CinematicIntroMode = 'full' | 'short';

interface IntroPhase {
  progress: number;
  name: string;
  announcement: string;
}

const PHASES: readonly IntroPhase[] = [
  { progress: 0, name: 'dark', announcement: 'La oscuridad cubre el Mundo Oscuro.' },
  { progress: 0.125, name: 'fortress', announcement: 'Una fortaleza emerge entre la niebla.' },
  { progress: 0.333, name: 'duel', announcement: 'Ryuken y Zelaya se aproximan. Sus ilustraciones canónicas están pendientes.' },
  { progress: 0.583, name: 'convergence', announcement: 'La energía roja y dorada converge.' },
  { progress: 0.75, name: 'logo', announcement: 'El emblema oficial se revela.' },
  { progress: 0.79, name: 'tagline', announcement: 'Cinco mundos caerán. Solo una leyenda seguirá en pie.' },
];

export function mountCinematicIntro(
  { root, navigate }: PresentationContext,
  mode: CinematicIntroMode,
): ScreenCleanup {
  const screen = document.createElement('section');
  screen.className = 'cinematic-intro';
  screen.tabIndex = -1;
  screen.dataset.phase = 'dark';
  screen.style.setProperty('--intro-duration', mode === 'full' ? '24s' : '6s');
  screen.setAttribute('aria-label', 'Introducción cinematográfica');
  screen.innerHTML = `
    <div class="cinematic-intro__landscape" aria-hidden="true">
      <div class="cinematic-intro__camera">
        <div class="cinematic-intro__sky"></div>
        <div class="cinematic-intro__mountains"></div>
        <div class="cinematic-intro__fortress" data-art-slot="dark-world-fortress">
          <span class="cinematic-intro__tower cinematic-intro__tower--left"></span>
          <span class="cinematic-intro__tower cinematic-intro__tower--center"></span>
          <span class="cinematic-intro__tower cinematic-intro__tower--right"></span>
          <span class="cinematic-intro__gate"></span>
        </div>
        <div class="cinematic-intro__mist cinematic-intro__mist--far"></div>
        <div class="cinematic-intro__ground"></div>
        <div class="cinematic-intro__mist cinematic-intro__mist--near"></div>
        <div class="cinematic-intro__firelight cinematic-intro__firelight--red"></div>
        <div class="cinematic-intro__firelight cinematic-intro__firelight--gold"></div>
      </div>
    </div>

    <header class="cinematic-intro__header">
      <p class="cinematic-intro__provisional">SECUENCIA PROVISIONAL · ARTE FINAL PENDIENTE</p>
      <button class="cinematic-intro__skip" type="button" aria-keyshortcuts="Escape Enter">
        OMITIR INTRO <kbd>ESC</kbd>
      </button>
    </header>

    <div class="cinematic-intro__character cinematic-intro__character--ryuken" data-art-slot="ryuken-canonical-art">
      <span class="cinematic-intro__energy cinematic-intro__energy--red" aria-hidden="true"></span>
      <p class="cinematic-intro__character-name">RYUKEN</p>
      <p class="cinematic-intro__asset-note">Ilustración canónica pendiente</p>
    </div>
    <div class="cinematic-intro__character cinematic-intro__character--zelaya" data-art-slot="zelaya-canonical-art">
      <span class="cinematic-intro__energy cinematic-intro__energy--gold" aria-hidden="true"></span>
      <p class="cinematic-intro__character-name">ZELAYA</p>
      <p class="cinematic-intro__asset-note">Ilustración canónica pendiente</p>
    </div>

    <div class="cinematic-intro__convergence" aria-hidden="true"></div>
    <div class="cinematic-intro__brand">
      <img src="/assets/branding/brand-battle-worlds-emblem-v01-1254x1254.png" alt="BATTLE WORLDS" width="1254" height="1254">
    </div>
    <p class="cinematic-intro__tagline">Cinco mundos caerán. Solo una leyenda seguirá en pie.</p>

    <p class="cinematic-intro__environment-note">Fortaleza y efectos atmosféricos provisionales</p>
    <p class="cinematic-intro__phase" role="status" aria-live="polite" aria-atomic="true"></p>
  `;

  root.replaceChildren(screen);

  const skipButton = screen.querySelector<HTMLButtonElement>('.cinematic-intro__skip');
  const phaseStatus = screen.querySelector<HTMLElement>('.cinematic-intro__phase');
  if (!skipButton || !phaseStatus) {
    throw new Error('No se pudo inicializar la introducción cinematográfica');
  }

  const particles = new WelcomeParticles(screen);
  const lifetime = new AbortController();
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const baseDuration = mode === 'full' ? 24_000 : 6_000;
  let duration = motionPreference.matches ? Math.min(baseDuration, 6_000) : baseDuration;
  let phaseIndex = -1;
  let elapsedBeforePause = 0;
  let startedAt = 0;
  let timerId = 0;
  let paused = document.hidden;
  let disposed = false;
  let completed = false;

  const elapsed = (): number => elapsedBeforePause + (paused ? 0 : performance.now() - startedAt);

  const finish = (): void => {
    if (completed || disposed) return;
    completed = true;
    navigate('welcome');
  };

  const updateTimeline = (): void => {
    if (disposed || completed || paused) return;
    const currentElapsed = elapsed();
    const currentProgress = Math.min(1, currentElapsed / duration);

    while (phaseIndex + 1 < PHASES.length && PHASES[phaseIndex + 1]!.progress <= currentProgress) {
      phaseIndex += 1;
      const phase = PHASES[phaseIndex]!;
      screen.dataset.phase = phase.name;
      phaseStatus.textContent = phase.announcement;
    }

    if (currentElapsed >= duration) {
      finish();
      return;
    }

    const nextPhase = PHASES[phaseIndex + 1];
    const nextBoundary = nextPhase ? nextPhase.progress * duration : duration;
    timerId = window.setTimeout(updateTimeline, Math.max(16, nextBoundary - currentElapsed));
  };

  const onVisibilityChange = (): void => {
    if (document.hidden && !paused) {
      elapsedBeforePause = elapsed();
      paused = true;
      window.clearTimeout(timerId);
      screen.dataset.paused = 'true';
      return;
    }
    if (!document.hidden && paused) {
      paused = false;
      startedAt = performance.now();
      delete screen.dataset.paused;
      updateTimeline();
    }
  };

  const onMotionPreferenceChange = (event: MediaQueryListEvent): void => {
    const progress = Math.min(1, elapsed() / duration);
    const nextDuration = event.matches ? Math.min(baseDuration, 6_000) : baseDuration;
    elapsedBeforePause = progress * nextDuration;
    duration = nextDuration;
    if (!paused) startedAt = performance.now();
    screen.classList.toggle('cinematic-intro--reduced-motion', event.matches);
    window.clearTimeout(timerId);
    updateTimeline();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' || event.key === 'Enter') {
      event.preventDefault();
      finish();
    }
  };

  skipButton.addEventListener('click', finish, { signal: lifetime.signal });
  screen.addEventListener('keydown', onKeyDown, { signal: lifetime.signal });
  document.addEventListener('visibilitychange', onVisibilityChange, { signal: lifetime.signal });
  motionPreference.addEventListener('change', onMotionPreferenceChange, { signal: lifetime.signal });
  if (motionPreference.matches) screen.classList.add('cinematic-intro--reduced-motion');
  skipButton.focus({ preventScroll: true });

  if (!paused) {
    startedAt = performance.now();
    updateTimeline();
  } else {
    screen.dataset.paused = 'true';
  }

  return () => {
    if (disposed) return;
    disposed = true;
    window.clearTimeout(timerId);
    lifetime.abort();
    particles.destroy();
  };
}
