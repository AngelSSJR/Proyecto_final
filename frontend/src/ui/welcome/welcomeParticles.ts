/** Sistema de partículas ambientales para la pantalla de bienvenida de BATTLE WORLDS.
 *
 * Canvas 2D dedicado, independiente de Phaser. Se inserta dentro del elemento
 * `.welcome` (toda la pantalla) con `position: absolute; inset: 0; z-index: -1`
 * y `pointer-events: none`, de modo que dibuja detrás de todos los elementos
 * visuales sin bloquear clics ni interacciones.
 *
 * Genera una atmósfera cinematográfica de combate: brasas, llamas, chispas,
 * humo y destellos, todo con la paleta aprobada (#111827, #374151, #DC2626,
 * #F59E0B) y sin imágenes externas.
 */

type ParticleType = 'ember' | 'flame' | 'spark' | 'smoke' | 'flare';

interface Particle {
  active: boolean;
  type: ParticleType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  baseSize: number;
  alpha: number;
  color: string;
  rotation: number;
  vr: number;
  osc: number;
  gravity: number;
  drag: number;
}

/* Colores de la paleta aprobada como componentes RGB. */
const RED_RGB = '220, 38, 38';      // #DC2626
const GOLD_RGB = '245, 158, 11';    // #F59E0B
const SURFACE_RGB = '55, 65, 81';   // #374151

const PARTICLE_COUNT = 110;
const EMISSION_INTERVAL = 3; // frames entre intentos de emisión
const WARMUP_FRAMES = 12;    // frames de calentamiento para efectos visibles al instante

function fireColor(goldMix: number, alpha: number): string {
  /* Interpola entre rojo (0) y dorado (1) para obtener tonos ígneos. */
  const r = Math.round(220 + (245 - 220) * goldMix);
  const g = Math.round(38 + (158 - 38) * goldMix);
  const b = Math.round(38 + (11 - 38) * goldMix);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export class WelcomeParticles {
  private readonly container: HTMLElement;
  private readonly welcomeStartEvent: string;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly particles: Particle[] = [];
  private readonly onResize: () => void;
  private readonly onMediaChange: (e: MediaQueryListEvent) => void;
  private readonly onWelcomeStart: () => void;
  private readonly mediaQuery: MediaQueryList;
  private readonly resizeObserver: ResizeObserver;

  private rafId = 0;
  private active = false;
  private reduced = false;
  private frame = 0;
  private width = 0;
  private height = 0;
  private dpr = 1;

  constructor(container: HTMLElement, welcomeStartEvent: string) {
    this.container = container;
    this.welcomeStartEvent = welcomeStartEvent;

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'welcome__fx';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.style.display = 'block';
    container.prepend(this.canvas);

    const ctx = this.canvas.getContext('2d', { alpha: true });
    if (!ctx) {
      throw new Error('No se pudo crear el contexto 2D de los efectos de bienvenida');
    }
    this.ctx = ctx;

    this.mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.reduced = this.mediaQuery.matches;
    this.onMediaChange = (e: MediaQueryListEvent) => {
      this.reduced = e.matches;
      if (this.reduced) {
        this.stop();
      } else {
        this.start();
      }
    };
    this.mediaQuery.addEventListener('change', this.onMediaChange);

    this.onWelcomeStart = () => this.destroy();
    document.addEventListener(this.welcomeStartEvent, this.onWelcomeStart, { once: true });

    this.onResize = () => this.resize();
    window.addEventListener('resize', this.onResize);

    /* ResizeObserver inicializado correctamente y observando el contenedor. */
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);

    this.resize();

    if (!this.reduced) {
      this.initParticles();
      /* Efectos visibles desde el primer instante: calentamiento previo. */
      this.warmup();
      this.start();
    }
  }

  private resize(): void {
    const rect = this.container.getBoundingClientRect();
    this.dpr = window.devicePixelRatio || 1;
    this.width = Math.max(1, Math.round(rect.width));
    this.height = Math.max(1, Math.round(rect.height));

    this.canvas.width = Math.max(1, Math.round(this.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.height * this.dpr));
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;

    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(this.dpr, this.dpr);
  }

  /** Genera varios frames de calentamiento para que haya partículas visibles al instante. */
  private warmup(): void {
    for (let i = 0; i < WARMUP_FRAMES; i++) {
      this.frame = i;
      this.update();
    }
    this.draw();
  }

  private initParticles(): void {
    this.particles.length = 0;
    const types: ParticleType[] = ['ember', 'flame', 'spark', 'smoke', 'flare'];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = this.newParticle();
      p.active = true;
      p.type = types[i % types.length];
      this.initializeParticle(p);
      this.particles.push(p);
    }
  }

  private newParticle(): Particle {
    return {
      active: false,
      type: 'ember',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0,
      size: 0,
      baseSize: 0,
      alpha: 0,
      color: '',
      rotation: 0,
      vr: 0,
      osc: 0,
      gravity: 0,
      drag: 0,
    };
  }

  /** Configura propiedades físicas y visuales de una partícula según su tipo. */
  private initializeParticle(p: Particle): void {
    const w = this.width;
    const h = this.height;
    const r = Math.random;

    p.rotation = r() * Math.PI * 2;
    p.vr = (r() - 0.5) * 0.04;
    p.osc = r() * Math.PI * 2;
    p.drag = 0.96 + r() * 0.04;

    if (p.type === 'ember') {
      p.x = r() * w;
      p.y = h + r() * 20;
      p.vx = (r() - 0.5) * 0.6;
      p.vy = -(0.8 + r() * 1.6);
      p.life = 0;
      p.maxLife = 40 + r() * 60;
      p.baseSize = 1 + r() * 3;
      p.size = p.baseSize;
      p.alpha = 0.7 + r() * 0.3;
      p.color = fireColor(r(), p.alpha);
      p.gravity = 0;
    } else if (p.type === 'flame') {
      p.x = r() * w * 0.6 + w * 0.2;
      p.y = h + r() * 30;
      p.vx = (r() - 0.5) * 0.4;
      p.vy = -(1.2 + r() * 2.4);
      p.life = 0;
      p.maxLife = 30 + r() * 50;
      p.baseSize = 4 + r() * 8;
      p.size = p.baseSize;
      p.alpha = 0.85 + r() * 0.15;
      p.color = fireColor(0.35 + r() * 0.5, p.alpha);
      p.gravity = 0;
    } else if (p.type === 'spark') {
      p.x = r() * w;
      p.y = h * 0.35 + r() * (h * 0.25);
      const angle = r() * Math.PI * 2;
      const speed = 0.5 + r() * 3;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.life = 0;
      p.maxLife = 15 + r() * 25;
      p.baseSize = 1 + r() * 2;
      p.size = p.baseSize;
      p.alpha = 0.9;
      p.color = `rgba(${GOLD_RGB}, ${0.6 + r() * 0.4})`;
      p.gravity = 0.05;
    } else if (p.type === 'smoke') {
      p.x = r() * w;
      p.y = h + r() * 40;
      p.vx = (r() - 0.5) * 0.25;
      p.vy = -(0.15 + r() * 0.35);
      p.life = 0;
      p.maxLife = 100 + r() * 120;
      p.baseSize = 12 + r() * 40;
      p.size = p.baseSize * 0.25;
      p.alpha = 0.02 + r() * 0.05;
      p.color = `rgba(${SURFACE_RGB}, ${p.alpha})`;
      p.gravity = 0;
    } else if (p.type === 'flare') {
      p.x = r() * w;
      p.y = r() * h * 0.5;
      p.vx = (r() - 0.5) * 0.2;
      p.vy = (r() - 0.5) * 0.2;
      p.life = 0;
      p.maxLife = 20 + r() * 20;
      p.baseSize = 2 + r() * 4;
      p.size = p.baseSize;
      p.alpha = 1;
      p.color = `rgba(${GOLD_RGB}, 1)`;
      p.gravity = 0;
    }
  }

  private spawn(type: ParticleType): void {
    const p = this.particles.find((particle) => !particle.active);
    if (!p) return;
    p.active = true;
    p.type = type;
    this.initializeParticle(p);
  }

  private respawn(p: Particle): void {
    p.life = 0;
    this.initializeParticle(p);
  }

  private resolveColor(p: Particle): string {
    const a = Number(p.alpha.toFixed(2));
    if (p.type === 'smoke') return `rgba(${SURFACE_RGB}, ${a})`;
    if (p.type === 'spark' || p.type === 'flare') return `rgba(${GOLD_RGB}, ${a})`;
    const mix = p.type === 'flame' ? 0.35 + Math.sin(p.life) * 0.15 : 0.1 + Math.sin(p.life) * 0.2;
    return fireColor(Math.max(0, Math.min(1, mix)), a);
  }

  private update(): void {
    const w = this.width;
    const h = this.height;
    const t = this.frame * 0.05;

    if (this.frame % EMISSION_INTERVAL === 0) {
      const roll = Math.random();
      if (roll < 0.34) {
        this.spawn('ember');
      } else if (roll < 0.54) {
        this.spawn('flame');
      } else if (roll < 0.70) {
        this.spawn('spark');
      } else if (roll < 0.86) {
        this.spawn('smoke');
      } else {
        this.spawn('flare');
      }
    }

    for (const p of this.particles) {
      if (!p.active) continue;

      p.life++;
      p.rotation += p.vr;
      p.osc += 0.05;

      if (p.type === 'spark') {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.vx *= p.drag;
        p.vy *= p.drag;
      } else if (p.type === 'flare') {
        p.x += p.vx;
        p.y += p.vy;
      } else {
        p.x += p.vx + Math.sin(p.osc) * 0.35;
        p.y += p.vy;
        if (p.type === 'flame') {
          p.x += Math.sin(t + p.x * 0.008) * 0.45;
        }
      }

      const progress = p.life / p.maxLife;

      if (p.type === 'flame') {
        p.size = p.baseSize * (1 - progress * 0.5) * (0.75 + Math.sin(progress * Math.PI) * 0.5);
        p.alpha = (1 - progress) * 0.9;
      } else if (p.type === 'ember') {
        p.size = p.baseSize * (0.7 + Math.sin(progress * Math.PI) * 0.6);
        p.alpha = (1 - progress) * 0.9;
      } else if (p.type === 'spark') {
        p.size = p.baseSize * (1 - progress);
        p.alpha = 1 - progress;
      } else if (p.type === 'smoke') {
        p.size = p.baseSize * (0.2 + progress * 1.6);
        p.alpha = Math.max(0, 0.04 * (1 - progress));
      } else if (p.type === 'flare') {
        p.size = p.baseSize * (1 + Math.sin(progress * Math.PI) * 1.5);
        p.alpha = 1 - progress;
      }

      p.color = this.resolveColor(p);

      const outOfBounds =
        p.life >= p.maxLife ||
        p.y < -60 ||
        p.x < -60 ||
        p.x > w + 60 ||
        p.y > h + 60;

      if (outOfBounds) {
        this.respawn(p);
      }
    }
  }

  private drawFlame(ctx: CanvasRenderingContext2D, p: Particle): void {
    const s = p.size;
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 1.25);
    grad.addColorStop(0, `rgba(${GOLD_RGB}, 1)`);
    grad.addColorStop(0.4, `rgba(${RED_RGB}, 0.85)`);
    grad.addColorStop(1, `rgba(${RED_RGB}, 0)`);
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-s * 0.5, s * 0.3, -s * 0.9, s, 0, s * 1.35);
    ctx.bezierCurveTo(s * 0.9, s, s * 0.5, s * 0.3, 0, 0);
    ctx.closePath();
    ctx.fill();
  }

  private drawEmber(ctx: CanvasRenderingContext2D, p: Particle): void {
    const s = p.size;
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, s);
    grad.addColorStop(0, `rgba(${GOLD_RGB}, 1)`);
    grad.addColorStop(0.5, `rgba(${RED_RGB}, 0.75)`);
    grad.addColorStop(1, `rgba(${RED_RGB}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, s, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawSpark(ctx: CanvasRenderingContext2D, p: Particle): void {
    const s = p.size;
    ctx.strokeStyle = p.color;
    ctx.lineWidth = s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-s, 0);
    ctx.lineTo(s * 1.6, 0);
    ctx.stroke();
  }

  private drawSmoke(ctx: CanvasRenderingContext2D, p: Particle): void {
    const s = p.size;
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, s);
    grad.addColorStop(0, `rgba(${SURFACE_RGB}, ${p.alpha * 0.7})`);
    grad.addColorStop(1, `rgba(${SURFACE_RGB}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, s, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawFlare(ctx: CanvasRenderingContext2D, p: Particle): void {
    const s = p.size * 1.5;
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, s);
    grad.addColorStop(0, `rgba(${GOLD_RGB}, 1)`);
    grad.addColorStop(0.3, `rgba(${GOLD_RGB}, 0.35)`);
    grad.addColorStop(1, `rgba(${GOLD_RGB}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, s, 0, Math.PI * 2);
    ctx.fill();
  }

  private draw(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    for (const p of this.particles) {
      if (!p.active) continue;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.globalAlpha = p.alpha;

      if (p.type === 'flame') {
        this.drawFlame(ctx, p);
      } else if (p.type === 'ember') {
        this.drawEmber(ctx, p);
      } else if (p.type === 'spark') {
        this.drawSpark(ctx, p);
      } else if (p.type === 'smoke') {
        this.drawSmoke(ctx, p);
      } else if (p.type === 'flare') {
        this.drawFlare(ctx, p);
      }

      ctx.restore();
    }
  }

  private readonly loop = (): void => {
    if (!this.active) return;
    this.update();
    this.draw();
    this.frame++;
    this.rafId = requestAnimationFrame(this.loop);
  };

  private start(): void {
    if (this.active || this.reduced) return;
    this.active = true;
    this.loop();
  }

  private stop(): void {
    this.active = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  /** Detiene la animación y libera todos los recursos (canvas, observers, listeners). */
  destroy(): void {
    this.stop();
    this.resizeObserver.disconnect();
    window.removeEventListener('resize', this.onResize);
    this.mediaQuery.removeEventListener('change', this.onMediaChange);
    document.removeEventListener(this.welcomeStartEvent, this.onWelcomeStart);
    this.canvas.remove();
    this.particles.length = 0;
  }
}
