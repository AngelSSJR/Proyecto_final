type ParticleKind = 'ember' | 'spark';

interface Particle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  lifetime: number;
  size: number;
  alpha: number;
  color: string;
}

const PARTICLE_LIMIT = 68;
const MAX_DPR = 2;
const MAX_CANVAS_PIXELS = 3_500_000;
const RED = '220, 38, 38';
const GOLD = '245, 158, 11';

export class WelcomeParticles {
  private readonly container: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D | null;
  private readonly particles: Particle[] = [];
  private readonly motionQuery: MediaQueryList;
  private readonly resizeObserver: ResizeObserver | null;
  private readonly onResize = (): void => this.resize();
  private readonly onVisibilityChange = (): void => this.syncPlayback();

  private frameId = 0;
  private lastTime = 0;
  private emissionElapsed = 0;
  private width = 1;
  private height = 1;
  private destroyed = false;
  private reducedMotion: boolean;

  constructor(container: HTMLElement) {
    this.container = container;
    this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.reducedMotion = this.motionQuery.matches;

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'welcome__fx';
    this.canvas.setAttribute('aria-hidden', 'true');
    const context = this.canvas.getContext('2d', { alpha: true });
    this.context = context;
    if (context) container.prepend(this.canvas);

    this.motionQuery.addEventListener('change', this.onMotionChange);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('resize', this.onResize, { passive: true });
    this.resizeObserver = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(this.onResize);
    this.resizeObserver?.observe(container);

    this.resize();
    if (!this.reducedMotion && this.context) {
      this.initializePool();
      this.start();
    }
  }

  private readonly onMotionChange = (event: MediaQueryListEvent): void => {
    this.reducedMotion = event.matches;
    if (this.reducedMotion) {
      this.stop();
      this.context?.clearRect(0, 0, this.width, this.height);
    } else {
      if (this.particles.length === 0) this.initializePool();
      this.start();
    }
  };

  private resize(): void {
    const bounds = this.container.getBoundingClientRect();
    this.width = Math.max(1, bounds.width);
    this.height = Math.max(1, bounds.height);

    const requestedDpr = Math.min(MAX_DPR, Math.max(1, window.devicePixelRatio || 1));
    const pixelScale = Math.sqrt(MAX_CANVAS_PIXELS / (this.width * this.height));
    const scale = Math.min(requestedDpr, Math.max(0.5, pixelScale));
    this.canvas.width = Math.max(1, Math.round(this.width * scale));
    this.canvas.height = Math.max(1, Math.round(this.height * scale));
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.context?.setTransform(scale, 0, 0, scale, 0, 0);

    for (const particle of this.particles) {
      particle.x = Math.min(this.width, Math.max(0, particle.x));
      particle.y = Math.min(this.height, Math.max(0, particle.y));
    }
  }

  private initializePool(): void {
    this.particles.length = 0;
    for (let index = 0; index < PARTICLE_LIMIT; index += 1) {
      const spark = index % 7 === 0;
      const particle: Particle = {
        kind: spark ? 'spark' : 'ember',
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        vx: 0,
        vy: 0,
        age: 0,
        lifetime: 1,
        size: 1,
        alpha: 1,
        color: '',
      };
      this.resetParticle(particle, true);
      this.particles.push(particle);
    }
  }

  private resetParticle(particle: Particle, stagger: boolean): void {
    particle.kind = Math.random() < 0.16 ? 'spark' : 'ember';
    particle.age = stagger ? Math.random() * 2.4 : 0;
    particle.lifetime = particle.kind === 'spark' ? 0.45 + Math.random() * 0.8 : 1.8 + Math.random() * 3.3;
    particle.size = particle.kind === 'spark' ? 1 + Math.random() * 1.8 : 1 + Math.random() * 2.3;
    particle.alpha = 0.45 + Math.random() * 0.48;
    particle.color = Math.random() < 0.52 ? RED : GOLD;

    if (particle.kind === 'spark') {
      particle.x = Math.random() * this.width;
      particle.y = this.height * (0.53 + Math.random() * 0.42);
      particle.vx = (Math.random() - 0.5) * 120;
      particle.vy = -(35 + Math.random() * 125);
    } else {
      particle.x = Math.random() * this.width;
      particle.y = stagger ? Math.random() * this.height : this.height + Math.random() * 8;
      particle.vx = (Math.random() - 0.5) * 13;
      particle.vy = -(12 + Math.random() * 28);
    }
  }

  private update(deltaSeconds: number): void {
    this.emissionElapsed += deltaSeconds;
    while (this.emissionElapsed >= 0.12) {
      this.emissionElapsed -= 0.12;
      const candidate = this.particles.find((particle) => particle.age >= particle.lifetime);
      if (candidate) this.resetParticle(candidate, false);
    }

    for (const particle of this.particles) {
      particle.age += deltaSeconds;
      particle.x += particle.vx * deltaSeconds;
      particle.y += particle.vy * deltaSeconds;
      if (particle.kind === 'spark') particle.vy += 26 * deltaSeconds;

      if (
        particle.age >= particle.lifetime || particle.y < -12 ||
        particle.x < -12 || particle.x > this.width + 12
      ) {
        this.resetParticle(particle, false);
      }
    }
  }

  private draw(): void {
    const context = this.context;
    if (!context) return;
    context.clearRect(0, 0, this.width, this.height);

    for (const particle of this.particles) {
      const lifeRatio = Math.min(1, particle.age / particle.lifetime);
      const fadeIn = Math.min(1, lifeRatio * 5);
      const fadeOut = Math.min(1, (1 - lifeRatio) * 3);
      const alpha = particle.alpha * fadeIn * fadeOut;
      context.globalAlpha = alpha;
      context.fillStyle = `rgb(${particle.color})`;
      if (particle.kind === 'spark') {
        context.fillRect(particle.x, particle.y, particle.size * 3, Math.max(1, particle.size * 0.65));
      } else {
        context.beginPath();
        context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.globalAlpha = 1;
  }

  private readonly animate = (now: number): void => {
    if (this.destroyed || this.reducedMotion || document.hidden) return;
    const deltaSeconds = this.lastTime === 0 ? 0 : Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.update(deltaSeconds);
    this.draw();
    this.frameId = requestAnimationFrame(this.animate);
  };

  private start(): void {
    if (this.destroyed || this.reducedMotion || document.hidden || this.frameId || !this.context) return;
    this.lastTime = 0;
    this.frameId = requestAnimationFrame(this.animate);
  }

  private stop(): void {
    if (this.frameId) cancelAnimationFrame(this.frameId);
    this.frameId = 0;
    this.lastTime = 0;
  }

  private syncPlayback(): void {
    if (document.hidden) this.stop();
    else this.start();
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.stop();
    this.resizeObserver?.disconnect();
    this.motionQuery.removeEventListener('change', this.onMotionChange);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('resize', this.onResize);
    this.canvas.remove();
    this.particles.length = 0;
  }
}
