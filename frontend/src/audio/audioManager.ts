export type AudioChannel = 'music' | 'effects' | 'ambience';
export type UiAudioCue = 'hover' | 'confirm' | 'error';
export type AudioScreen = 'intro' | 'welcome' | 'authentication' | 'main-menu';

export interface AudioSettings {
  master: number;
  music: number;
  effects: number;
  ambience: number;
  muted: boolean;
}

interface AudioAsset {
  url: string;
  channel: AudioChannel;
  loop: boolean;
  volume: number;
}

interface ActiveLoop {
  key: string;
  source: AudioBufferSourceNode;
  token: number;
}

const CHANNELS: readonly AudioChannel[] = ['music', 'effects', 'ambience'];

/**
 * Audio global de las pantallas HTML. No crea AudioContext hasta una acción
 * explícita del usuario. Los recursos registrados pueden reemplazar los cues
 * sintéticos provisionales sin modificar las pantallas consumidoras.
 */
class AudioManager {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private readonly channelGains = new Map<AudioChannel, GainNode>();
  private readonly assets = new Map<string, AudioAsset>();
  private readonly decodedAssets = new Map<string, AudioBuffer>();
  private readonly activeLoops = new Map<AudioChannel, ActiveLoop>();
  private readonly loopTokens = new Map<AudioChannel, number>();
  private readonly activeOneShots = new Set<AudioBufferSourceNode | OscillatorNode>();
  private desiredLoops: Partial<Record<'music' | 'ambience', string>> = {};
  private settings: AudioSettings = {
    master: 0.72,
    music: 0.38,
    effects: 0.52,
    ambience: 0.3,
    muted: false,
  };

  /** Registra un recurso local/original que se cargará al solicitarlo. */
  registerAsset(
    key: string,
    url: string,
    channel: AudioChannel,
    options: { loop?: boolean; volume?: number } = {},
  ): void {
    this.assets.set(key, {
      url,
      channel,
      loop: options.loop ?? channel !== 'effects',
      volume: this.clamp(options.volume ?? 1),
    });
    this.decodedAssets.delete(key);
    const desiredLoop = this.desiredLoops[channel as 'music' | 'ambience'];
    if (key === desiredLoop && this.context?.state === 'running' && !this.settings.muted) {
      void this.playAsset(key);
    }
  }

  getSettings(): Readonly<AudioSettings> {
    return { ...this.settings };
  }

  setVolume(channel: 'master' | AudioChannel, value: number): void {
    const volume = this.clamp(value);
    if (channel === 'master') this.settings.master = volume;
    else this.settings[channel] = volume;
    this.applyVolumes();
  }

  setMuted(muted: boolean): void {
    if (this.settings.muted === muted) return;
    this.settings.muted = muted;
    if (muted) {
      for (const channel of CHANNELS) this.stopChannel(channel);
      for (const source of this.activeOneShots) {
        try { source.stop(); } catch { /* La fuente ya terminó. */ }
      }
      this.activeOneShots.clear();
      this.applyVolumes();
      return;
    }

    this.applyVolumes();
    void this.unlock().then(() => this.syncDesiredLoops());
  }

  /** Debe invocarse desde un gesto del usuario; nunca se llama al cargar. */
  async unlock(): Promise<boolean> {
    try {
      if (!(await this.resumeContext())) return false;
      const context = this.context;
      if (!context) return false;
      this.applyVolumes();
      if (!this.settings.muted) await this.syncDesiredLoops();
      return context.state === 'running';
    } catch (error) {
      console.warn('El audio no está disponible en este navegador:', error);
      return false;
    }
  }

  /** Cambia la cama sonora según la vista; sin recursos registrados no reproduce nada. */
  setPresentationScreen(screen: AudioScreen): void {
    const desired = this.screenLoops(screen);
    for (const channel of ['music', 'ambience'] as const) {
      const key = desired[channel];
      this.desiredLoops[channel] = key;
      const active = this.activeLoops.get(channel);
      if (!key || active?.key !== key) this.stopChannel(channel);
      if (key && this.context?.state === 'running' && !this.settings.muted) {
        void this.playAsset(key);
      }
    }
  }

  async playAsset(key: string): Promise<boolean> {
    if (this.settings.muted) return false;
    try {
      if (!(await this.resumeContext())) return false;
    } catch (error) {
      console.warn('El navegador rechazó iniciar el audio:', error);
      return false;
    }
    const asset = this.assets.get(key);
    if (!asset || !this.context) return false;

    if (asset.loop) {
      const active = this.activeLoops.get(asset.channel);
      if (active?.key === key) return true;
      this.stopChannel(asset.channel);
    }

    const token = this.nextToken(asset.channel);
    try {
      const buffer = await this.loadAsset(key, asset);
      if (!this.context || this.settings.muted) return false;
      if (asset.loop && this.loopTokens.get(asset.channel) !== token) return false;

      const source = this.context.createBufferSource();
      const volume = this.context.createGain();
      source.buffer = buffer;
      source.loop = asset.loop;
      volume.gain.value = asset.volume;
      source.connect(volume);
      volume.connect(this.channelGains.get(asset.channel)!);
      source.onended = () => {
        this.activeOneShots.delete(source);
        if (asset.loop && this.activeLoops.get(asset.channel)?.source === source) {
          this.activeLoops.delete(asset.channel);
        }
        source.disconnect();
        volume.disconnect();
      };

      if (asset.loop) this.activeLoops.set(asset.channel, { key, source, token });
      else this.activeOneShots.add(source);
      source.start();
      return true;
    } catch (error) {
      console.warn(`No se pudo reproducir el recurso de audio "${key}":`, error);
      return false;
    }
  }

  /** Cues originales generados en Web Audio. Son provisionales y discretos. */
  playUiCue(cue: UiAudioCue): void {
    const context = this.context;
    const output = this.channelGains.get('effects');
    if (!context || context.state !== 'running' || !output || this.settings.muted) return;

    let oscillator: OscillatorNode | null = null;
    let envelope: GainNode | null = null;
    try {
      const now = context.currentTime;
      oscillator = context.createOscillator();
      envelope = context.createGain();
      const profiles: Record<UiAudioCue, { frequency: number; duration: number; type: OscillatorType; volume: number }> = {
        hover: { frequency: 510, duration: 0.035, type: 'sine', volume: 0.018 },
        confirm: { frequency: 380, duration: 0.085, type: 'triangle', volume: 0.045 },
        error: { frequency: 165, duration: 0.12, type: 'sawtooth', volume: 0.028 },
      };
      const profile = profiles[cue];
      oscillator.type = profile.type;
      oscillator.frequency.setValueAtTime(profile.frequency, now);
      if (cue === 'confirm') {
        oscillator.frequency.exponentialRampToValueAtTime(570, now + profile.duration);
      }
      envelope.gain.setValueAtTime(0.0001, now);
      envelope.gain.exponentialRampToValueAtTime(profile.volume, now + 0.008);
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + profile.duration);
      oscillator.connect(envelope);
      envelope.connect(output);
      this.activeOneShots.add(oscillator);
      oscillator.onended = () => {
        this.activeOneShots.delete(oscillator!);
        oscillator!.disconnect();
        envelope!.disconnect();
      };
      oscillator.start(now);
      oscillator.stop(now + profile.duration + 0.01);
    } catch (error) {
      if (oscillator) {
        this.activeOneShots.delete(oscillator);
        try { oscillator.stop(); } catch { /* Puede no haberse iniciado. */ }
        oscillator.disconnect();
      }
      envelope?.disconnect();
      console.warn('No se pudo reproducir el efecto de interfaz:', error);
    }
  }

  stopChannel(channel: AudioChannel): void {
    this.nextToken(channel);
    const loop = this.activeLoops.get(channel);
    if (loop) {
      this.activeLoops.delete(channel);
      try { loop.source.stop(); } catch { /* La fuente ya terminó. */ }
    }
    if (channel === 'effects') {
      for (const source of this.activeOneShots) {
        try { source.stop(); } catch { /* La fuente ya terminó. */ }
      }
      this.activeOneShots.clear();
    }
  }

  stopAll(): void {
    for (const channel of CHANNELS) this.stopChannel(channel);
  }

  /** Libera el contexto al desmontar la aplicación/HMR; ajustes en memoria siguen disponibles. */
  dispose(): void {
    this.stopAll();
    for (const gain of this.channelGains.values()) gain.disconnect();
    this.channelGains.clear();
    this.masterGain?.disconnect();
    this.masterGain = null;
    const context = this.context;
    this.context = null;
    this.decodedAssets.clear();
    if (context && context.state !== 'closed') void context.close().catch(() => undefined);
  }

  private createContext(): void {
    if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return;
    const context = new window.AudioContext();
    const master = context.createGain();
    master.connect(context.destination);
    this.context = context;
    this.masterGain = master;
    for (const channel of CHANNELS) {
      const gain = context.createGain();
      gain.connect(master);
      this.channelGains.set(channel, gain);
    }
    this.applyVolumes();
  }

  private async loadAsset(key: string, asset: AudioAsset): Promise<AudioBuffer> {
    const cached = this.decodedAssets.get(key);
    if (cached) return cached;
    if (!this.context) throw new Error('El contexto de audio no está disponible.');
    const response = await fetch(asset.url);
    if (!response.ok) throw new Error(`HTTP ${response.status} al cargar el audio.`);
    const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
    this.decodedAssets.set(key, buffer);
    return buffer;
  }

  private async resumeContext(): Promise<boolean> {
    if (!this.context) this.createContext();
    if (!this.context) return false;
    if (this.context.state !== 'running') await this.context.resume();
    return this.context.state === 'running';
  }

  private async syncDesiredLoops(): Promise<void> {
    if (this.settings.muted || !this.context || this.context.state !== 'running') return;
    for (const key of Object.values(this.desiredLoops)) {
      if (key && this.assets.has(key)) await this.playAsset(key);
    }
  }

  private screenLoops(screen: AudioScreen): Partial<Record<'music' | 'ambience', string>> {
    const screenAudio: Record<AudioScreen, Partial<Record<'music' | 'ambience', string>>> = {
      intro: { music: 'music.intro', ambience: 'ambience.intro' },
      welcome: { music: 'music.welcome', ambience: 'ambience.dark-world' },
      authentication: { ambience: 'ambience.authentication' },
      'main-menu': { music: 'music.main-menu', ambience: 'ambience.main-menu' },
    };
    return screenAudio[screen];
  }

  private applyVolumes(): void {
    if (!this.context || !this.masterGain) return;
    const now = this.context.currentTime;
    this.masterGain.gain.setTargetAtTime(
      this.settings.muted ? 0 : this.settings.master,
      now,
      0.025,
    );
    for (const channel of CHANNELS) {
      this.channelGains.get(channel)?.gain.setTargetAtTime(this.settings[channel], now, 0.025);
    }
  }

  private nextToken(channel: AudioChannel): number {
    const token = (this.loopTokens.get(channel) ?? 0) + 1;
    this.loopTokens.set(channel, token);
    return token;
  }

  private clamp(value: number): number {
    return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
  }
}

export const audioManager = new AudioManager();

const interactionCleanups = new WeakMap<HTMLElement, () => void>();

/** Un solo puente de UI para desbloquear audio y emitir cues tras gestos reales. */
export function connectAudioInteractions(root: HTMLElement): () => void {
  const existing = interactionCleanups.get(root);
  if (existing) return existing;

  const lifetime = new AbortController();
  const playCue = (cue: UiAudioCue): void => {
    void audioManager.unlock().then((unlocked) => {
      if (unlocked) audioManager.playUiCue(cue);
    });
  };
  const onClick = (event: MouseEvent): void => {
    if (!(event.target instanceof Element)) return;
    const control = event.target.closest<HTMLButtonElement | HTMLAnchorElement>(
      'button:not([type="submit"]), a[role="button"]',
    );
    if (control && root.contains(control)) playCue('confirm');
  };
  const onSubmit = (event: SubmitEvent): void => {
    if (event.target instanceof HTMLFormElement && root.contains(event.target)) {
      void audioManager.unlock();
    }
  };
  const onPointerOver = (event: PointerEvent): void => {
    if (!(event.target instanceof Element)) return;
    const control = event.target.closest<HTMLElement>('[data-audio-hover]');
    if (control && root.contains(control) && !control.contains(event.relatedTarget as Node | null)) {
      playCue('hover');
    }
  };

  root.addEventListener('click', onClick, { signal: lifetime.signal });
  root.addEventListener('submit', onSubmit, { signal: lifetime.signal });
  root.addEventListener('pointerover', onPointerOver, { signal: lifetime.signal });
  const cleanup = (): void => {
    if (interactionCleanups.get(root) !== cleanup) return;
    lifetime.abort();
    interactionCleanups.delete(root);
  };
  interactionCleanups.set(root, cleanup);
  return cleanup;
}
