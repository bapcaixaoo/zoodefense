const AUDIO_FILES = [
  'click1.ogg',
  'switch5.ogg',
  'confirmation_001.ogg',
  'error_002.ogg',
  'bong_001.ogg',
  'drop_002.ogg',
  'handleCoins.ogg',
  'knifeSlice.ogg',
  'chop.ogg',
  'metalPot1.ogg',
  'impactPunch_heavy_001.ogg',
  'impactMetal_heavy_002.ogg',
  'impactSoft_medium_001.ogg',
  'impactBell_heavy_000.ogg',
  'explosionCrunch_000.ogg',
  'laserSmall_001.ogg',
  'forceField_002.ogg',
  'lowFrequency_explosion_000.ogg',
  'ready.ogg',
  'go.ogg',
  'power_up.ogg',
  'you_win.ogg',
  'game_over.ogg',
] as const;

export type SoundName = (typeof AUDIO_FILES)[number];

export class AudioManager {
  private ctx: AudioContext | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private lastPlayed = new Map<string, number>();
  private htmlPool = new Map<string, HTMLAudioElement[]>();
  private volume = 0.6;
  private muted = false;
  private unlocked = false;

  public unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx && !this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx?.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      void this.preloadAll();
    } catch {
      // Fallback to HTMLAudioElement
    }
  }

  private async preloadAll(): Promise<void> {
    if (!this.ctx) return;
    await Promise.all(
      AUDIO_FILES.map(async (file) => {
        try {
          const res = await fetch(`/assets/audio/${file}`);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          const buf = await this.ctx!.decodeAudioData(arr);
          this.buffers.set(file, buf);
        } catch {
          // Safari/codec fallback handled gracefully in play()
        }
      }),
    );
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
  }

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  public play(name: SoundName, gainScale = 1.0): void {
    if (this.muted || this.volume <= 0.01) return;
    const now = performance.now();
    const prev = this.lastPlayed.get(name) ?? 0;
    if (now - prev < 50) return; // 50ms throttle prevents clipping
    this.lastPlayed.set(name, now);

    const vol = Math.min(1, this.volume * gainScale);

    if (this.ctx && this.ctx.state === 'running') {
      const buf = this.buffers.get(name);
      if (buf) {
        const src = this.ctx.createBufferSource();
        const gain = this.ctx.createGain();
        src.buffer = buf;
        gain.gain.value = vol;
        src.connect(gain);
        gain.connect(this.ctx.destination);
        src.start();
        return;
      }
    }

    // HTMLAudio fallback (Safari or still decoding)
    try {
      let pool = this.htmlPool.get(name);
      if (!pool) {
        pool = [];
        this.htmlPool.set(name, pool);
      }
      let el = pool.find((a) => a.paused || a.ended);
      if (!el && pool.length < 3) {
        el = new Audio(`/assets/audio/${name}`);
        pool.push(el);
      }
      if (el) {
        el.currentTime = 0;
        el.volume = vol;
        el.play().catch(() => {});
      }
    } catch {
      // ignore
    }
  }
}

export const audioManager = new AudioManager();
