type AudioGroup = 'atk' | 'impact' | 'boss' | 'ult' | 'ui';

interface SfxSpec {
  raw?: string; // basename in /assets/audio/sfx_raw/
  fallback: string; // filename in /assets/audio/ (Kenney OGG)
  group: AudioGroup;
  jitter?: boolean;
  throttleMs?: number;
  baseGain?: number;
}

const KENNEY_FILES = [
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

const SFX_SPECS: Record<string, SfxSpec> = {
  // Attacks (13)
  bow: { raw: 'zd_atk_bow.wav', fallback: 'chop.ogg', group: 'atk', jitter: true, throttleMs: 55, baseGain: 0.45 },
  sniper_crit: { raw: 'zd_atk_sniper_crit.wav', fallback: 'knifeSlice.ogg', group: 'atk', jitter: true, throttleMs: 60, baseGain: 0.72 },
  blaster_rapid: { raw: 'zd_atk_blaster_rapid.wav', fallback: 'laserSmall_001.ogg', group: 'atk', jitter: true, throttleMs: 55, baseGain: 0.38 },
  cannon_fire: { raw: 'zd_atk_cannon_fire.wav', fallback: 'impactPunch_heavy_001.ogg', group: 'atk', jitter: true, throttleMs: 60, baseGain: 0.55 },
  cannon_boom: { raw: 'zd_atk_cannon_boom.wav', fallback: 'explosionCrunch_000.ogg', group: 'impact', jitter: true, throttleMs: 60, baseGain: 0.5 },
  lightning: { raw: 'zd_atk_lightning.wav', fallback: 'laserSmall_001.ogg', group: 'atk', jitter: true, throttleMs: 55, baseGain: 0.45 },
  fireball: { raw: 'zd_atk_fireball.wav', fallback: 'explosionCrunch_000.ogg', group: 'atk', jitter: true, throttleMs: 60, baseGain: 0.5 },
  frost_cast: { raw: 'zd_atk_frost_cast.wav', fallback: 'drop_002.ogg', group: 'atk', jitter: true, throttleMs: 60, baseGain: 0.48 },
  ice_shatter: { raw: 'zd_atk_ice_shatter.wav', fallback: 'impactBell_heavy_000.ogg', group: 'impact', jitter: true, throttleMs: 60, baseGain: 0.6 },
  melee_slash: { raw: 'zd_atk_melee_slash.wav', fallback: 'knifeSlice.ogg', group: 'atk', jitter: true, throttleMs: 65, baseGain: 0.38 },
  chef_splash: { raw: 'zd_atk_chef_splash.wav', fallback: 'metalPot1.ogg', group: 'atk', jitter: true, throttleMs: 60, baseGain: 0.45 },
  elephant_horn: { raw: 'zd_atk_elephant_horn.wav', fallback: 'bong_001.ogg', group: 'impact', jitter: true, throttleMs: 90, baseGain: 0.6 },
  farm_harvest: { raw: 'zd_farm_harvest.wav', fallback: 'handleCoins.ogg', group: 'ui', jitter: false, throttleMs: 80, baseGain: 0.55 },
  // Boss & Enemies (11)
  boss_warning: { raw: 'zd_boss_warning.wav', fallback: 'impactBell_heavy_000.ogg', group: 'boss', throttleMs: 250, baseGain: 0.9 },
  boss_stomp: { raw: 'zd_boss_stomp.wav', fallback: 'impactPunch_heavy_001.ogg', group: 'boss', throttleMs: 120, baseGain: 0.8 },
  boss_shield_up: { raw: 'zd_boss_shield_up.wav', fallback: 'forceField_002.ogg', group: 'boss', throttleMs: 120, baseGain: 0.85 },
  boss_shield_break: { raw: 'zd_boss_shield_break.wav', fallback: 'lowFrequency_explosion_000.ogg', group: 'boss', throttleMs: 120, baseGain: 0.95 },
  boss_chainsaw: { raw: 'zd_boss_chainsaw.wav', fallback: 'impactMetal_heavy_002.ogg', group: 'boss', throttleMs: 120, baseGain: 0.8 },
  boss_net_trap: { raw: 'zd_boss_net_trap.wav', fallback: 'switch5.ogg', group: 'boss', throttleMs: 120, baseGain: 0.8 },
  boss_whistle_summon: { raw: 'zd_boss_whistle_summon.wav', fallback: 'ready.ogg', group: 'boss', throttleMs: 120, baseGain: 0.8 },
  boss_train_ram: { raw: 'zd_boss_train_ram.wav', fallback: 'lowFrequency_explosion_000.ogg', group: 'boss', throttleMs: 120, baseGain: 0.9 },
  boss_drone_freeze: { raw: 'zd_boss_drone_freeze.wav', fallback: 'forceField_002.ogg', group: 'boss', throttleMs: 120, baseGain: 0.82 },
  enemy_lion_roar: { raw: 'zd_enemy_lion_roar.wav', fallback: 'impactSoft_medium_001.ogg', group: 'impact', jitter: true, throttleMs: 120, baseGain: 0.65 },
  enemy_pop: { raw: 'zd_enemy_pop.wav', fallback: 'drop_002.ogg', group: 'impact', jitter: true, throttleMs: 55, baseGain: 0.35 },
  // Ult & Co-op (6)
  ult_carrot_meteor: { raw: 'zd_ult_carrot_meteor.wav', fallback: 'lowFrequency_explosion_000.ogg', group: 'ult', throttleMs: 100, baseGain: 0.95 },
  ult_unicorn_storm: { raw: 'zd_ult_unicorn_storm.wav', fallback: 'forceField_002.ogg', group: 'ult', throttleMs: 100, baseGain: 0.95 },
  ult_sync_zoo: { raw: 'zd_ult_sync_zoo.wav', fallback: 'power_up.ogg', group: 'ult', throttleMs: 150, baseGain: 1.0 },
  coop_synergy: { raw: 'zd_coop_synergy.wav', fallback: 'power_up.ogg', group: 'ui', throttleMs: 120, baseGain: 0.72 },
  coop_gold_send: { raw: 'zd_coop_gold_send.wav', fallback: 'handleCoins.ogg', group: 'ui', throttleMs: 70, baseGain: 0.72 },
  coop_ping: { raw: 'zd_coop_ping.wav', fallback: 'bong_001.ogg', group: 'ui', throttleMs: 70, baseGain: 0.72 },
  // Build / Upgrade / Tech / Gate / End (11)
  build_place: { raw: 'zd_build_place.wav', fallback: 'confirmation_001.ogg', group: 'ui', throttleMs: 50, baseGain: 0.68 },
  build_upgrade: { raw: 'zd_build_upgrade.wav', fallback: 'power_up.ogg', group: 'ui', throttleMs: 50, baseGain: 0.72 },
  build_upgrade_t3: { raw: 'zd_build_upgrade_t3.wav', fallback: 'power_up.ogg', group: 'ui', throttleMs: 60, baseGain: 0.85 },
  build_upgrade_legend: { raw: 'zd_build_upgrade_legend.wav', fallback: 'you_win.ogg', group: 'ult', throttleMs: 100, baseGain: 0.95 },
  tech_research: { raw: 'zd_tech_research.wav', fallback: 'confirmation_001.ogg', group: 'ui', throttleMs: 60, baseGain: 0.78 },
  gate_repair: { raw: 'zd_gate_repair.wav', fallback: 'power_up.ogg', group: 'ui', throttleMs: 70, baseGain: 0.78 },
  rally_flag: { raw: 'zd_rally_flag.wav', fallback: 'switch5.ogg', group: 'ui', throttleMs: 50, baseGain: 0.65 },
  wave_horn: { raw: 'zd_wave_horn.wav', fallback: 'go.ogg', group: 'boss', throttleMs: 200, baseGain: 0.82 },
  gate_hit: { raw: 'zd_gate_hit.wav', fallback: 'impactPunch_heavy_001.ogg', group: 'boss', throttleMs: 90, baseGain: 0.85 },
  victory_fanfare: { raw: 'zd_victory_fanfare.wav', fallback: 'you_win.ogg', group: 'ult', throttleMs: 250, baseGain: 0.95 },
  defeat_sting: { raw: 'zd_defeat_sting.wav', fallback: 'game_over.ogg', group: 'ult', throttleMs: 250, baseGain: 0.9 },
  // Direct UI Kenney sounds
  click: { fallback: 'click1.ogg', group: 'ui', throttleMs: 45, baseGain: 0.48 },
  error: { fallback: 'error_002.ogg', group: 'ui', throttleMs: 60, baseGain: 0.6 },
  ready: { fallback: 'ready.ogg', group: 'ui', throttleMs: 120, baseGain: 0.65 },
};

const GROUP_CAPS: Record<AudioGroup, number> = {
  atk: 4,
  impact: 4,
  boss: 3,
  ult: 3,
  ui: 2,
};

const LS_SFX_VOL = 'zoo_sfx_vol';
const LS_SFX_MUTED = 'zoo_sfx_muted';
const LS_BGM_VOL = 'zoo_bgm_vol';
const LS_BGM_MUTED = 'zoo_bgm_muted';
const LS_BGM_TRACK = 'zoo_bgm_track';

export type BgmTrackId = 'jungle' | 'heroic' | 'boss';
export type BgmTrackMode = 'auto' | BgmTrackId;

const BGM_URLS: Record<BgmTrackId, string> = {
  jungle: '/assets/audio/sfx_raw/bgm_loop_Tribal_Jungle_Groove_1.wav',
  heroic: '/assets/audio/sfx_raw/bgm_loop_Heroic_Orchestral_1.wav',
  boss: '/assets/audio/sfx_raw/zd_bgm_boss_loop.wav',
};

function readTrackMode(): BgmTrackMode {
  try {
    const v = localStorage.getItem(LS_BGM_TRACK);
    if (v === 'jungle' || v === 'heroic' || v === 'boss' || v === 'auto') return v;
  } catch {}
  return 'auto';
}

function readNum(key: string, fallback: number): number {
  try {
    const v = localStorage.getItem(key);
    if (v === null) return fallback;
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : fallback;
  } catch {
    return fallback;
  }
}

function readBool(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    if (v === null) return fallback;
    return v === '1' || v === 'true';
  } catch {
    return fallback;
  }
}

export class AudioManager {
  private ctx: AudioContext | null = null;
  private sfxGainNode: GainNode | null = null;
  private bgmGainNode: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private lastPlayed = new Map<string, number>();
  private activeCounts: Record<AudioGroup, number> = { atk: 0, impact: 0, boss: 0, ult: 0, ui: 0 };
  private htmlPool = new Map<string, HTMLAudioElement[]>();

  private sfxVolume = readNum(LS_SFX_VOL, 0.65);
  private sfxMuted = readBool(LS_SFX_MUTED, false);
  private bgmVolume = readNum(LS_BGM_VOL, 0.32);
  private bgmMuted = readBool(LS_BGM_MUTED, false);

  private unlocked = false;
  private preloaded = false;
  private bgmTrackMode: BgmTrackMode = readTrackMode();
  private bgmWave = 1;
  private bossBgmMode = false;
  private currentBgmId: BgmTrackId | null = null;
  private currentBgmSrc: AudioBufferSourceNode | null = null;
  private loadingBgm = new Set<BgmTrackId>();
  private duckFactor = 1.0;
  private duckTimer: ReturnType<typeof setTimeout> | null = null;

  public getSettings() {
    return {
      sfxVolume: this.sfxVolume,
      sfxMuted: this.sfxMuted,
      bgmVolume: this.bgmVolume,
      bgmMuted: this.bgmMuted,
      bgmTrack: this.bgmTrackMode,
    };
  }

  public getBgmTrack(): BgmTrackMode {
    return this.bgmTrackMode;
  }

  public setBgmTrack(mode: BgmTrackMode): void {
    this.bgmTrackMode = mode;
    try {
      localStorage.setItem(LS_BGM_TRACK, mode);
    } catch {}
    this.syncBgmLoop();
  }

  public unlock(): void {
    if (!this.unlocked) {
      this.unlocked = true;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx && !this.ctx) {
          this.ctx = new AudioCtx();
          this.sfxGainNode = this.ctx.createGain();
          this.bgmGainNode = this.ctx.createGain();
          this.sfxGainNode.connect(this.ctx.destination);
          this.bgmGainNode.connect(this.ctx.destination);
          this.applyGainNodes();
        }
      } catch {
        // Fallback silently
      }
    }
    if (this.ctx?.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.preloaded && this.ctx) {
      this.preloaded = true;
      void this.preloadAll();
    }
    this.syncBgmLoop();
  }

  private async fetchDecode(url: string, key: string): Promise<void> {
    if (!this.ctx || this.buffers.has(key)) return;
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const arr = await res.arrayBuffer();
      const buf = await this.ctx.decodeAudioData(arr);
      this.buffers.set(key, buf);
    } catch {
      // Graceful fallback to Kenney OGG
    }
  }

  private async preloadAll(): Promise<void> {
    // 1. Preload Kenney fallback pack first (tiny & instant)
    await Promise.all(
      KENNEY_FILES.map((file) => this.fetchDecode(`/assets/audio/${file}`, `ogg:${file}`)),
    );
    // 2. Preload raw zd_*.wav SFX in parallel
    const rawFiles = Array.from(
      new Set(Object.values(SFX_SPECS).map((s) => s.raw).filter((x): x is string => !!x)),
    );
    await Promise.all(
      rawFiles.map((file) => this.fetchDecode(`/assets/audio/sfx_raw/${file}`, `raw:${file}`)),
    );
    // 3. Kick off active BGM track load right away; preload remaining BGM in background
    const active = this.resolveTargetBgmId();
    await this.ensureBgmLoaded(active);
    this.syncBgmLoop();
    for (const id of ['jungle', 'heroic', 'boss'] as const) {
      if (id !== active) void this.ensureBgmLoaded(id);
    }
  }

  private resolveTargetBgmId(): BgmTrackId {
    if (this.bgmTrackMode !== 'auto') return this.bgmTrackMode;
    if (this.bossBgmMode) return 'boss';
    if (this.bgmWave >= 11) return 'heroic';
    return 'jungle';
  }

  private async ensureBgmLoaded(id: BgmTrackId): Promise<void> {
    const key = `bgm:${id}`;
    if (!this.ctx || this.buffers.has(key) || this.loadingBgm.has(id)) return;
    this.loadingBgm.add(id);
    await this.fetchDecode(BGM_URLS[id], key);
    this.loadingBgm.delete(id);
    if (this.resolveTargetBgmId() === id) {
      this.syncBgmLoop();
    }
  }

  private applyGainNodes(): void {
    if (this.sfxGainNode) {
      this.sfxGainNode.gain.value = this.sfxMuted ? 0 : this.sfxVolume;
    }
    if (this.bgmGainNode) {
      this.bgmGainNode.gain.value = this.bgmMuted ? 0 : this.bgmVolume * this.duckFactor;
    }
  }

  public setVolume(v: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, v));
    try {
      localStorage.setItem(LS_SFX_VOL, String(this.sfxVolume));
    } catch {}
    this.applyGainNodes();
  }

  public setMuted(m: boolean): void {
    this.sfxMuted = m;
    try {
      localStorage.setItem(LS_SFX_MUTED, m ? '1' : '0');
    } catch {}
    this.applyGainNodes();
  }

  public setBgmVolume(v: number): void {
    this.bgmVolume = Math.max(0, Math.min(1, v));
    try {
      localStorage.setItem(LS_BGM_VOL, String(this.bgmVolume));
    } catch {}
    this.applyGainNodes();
  }

  public setBgmMuted(m: boolean): void {
    this.bgmMuted = m;
    try {
      localStorage.setItem(LS_BGM_MUTED, m ? '1' : '0');
    } catch {}
    this.applyGainNodes();
    this.syncBgmLoop();
  }

  public duckBgm(durationMs = 2000, factor = 0.25): void {
    this.duckFactor = factor;
    this.applyGainNodes();
    if (this.duckTimer) clearTimeout(this.duckTimer);
    this.duckTimer = setTimeout(() => {
      this.duckFactor = 1.0;
      this.applyGainNodes();
      this.duckTimer = null;
    }, durationMs);
  }

  public setBgmContext(wave: number, hasBoss: boolean): void {
    const w = Math.max(1, wave);
    if (this.bgmWave === w && this.bossBgmMode === hasBoss) return;
    this.bgmWave = w;
    this.bossBgmMode = hasBoss;
    this.syncBgmLoop();
  }

  public setBossMusic(active: boolean): void {
    this.setBgmContext(this.bgmWave, active);
  }

  public stopBgm(): void {
    if (this.currentBgmSrc) {
      try {
        this.currentBgmSrc.stop();
      } catch {}
      this.currentBgmSrc.disconnect();
      this.currentBgmSrc = null;
    }
    this.currentBgmId = null;
  }

  private syncBgmLoop(): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.bgmMuted || this.bgmVolume <= 0.01) {
      this.stopBgm();
      return;
    }
    if (!this.bgmGainNode) return;

    const targetId = this.resolveTargetBgmId();
    if (this.currentBgmId === targetId && this.currentBgmSrc) {
      return;
    }

    const buf = this.buffers.get(`bgm:${targetId}`);
    if (!buf) {
      void this.ensureBgmLoaded(targetId);
      return;
    }

    // Smooth quick fade on track switch + seamless gapless AudioBufferSourceNode loop
    const now = this.ctx.currentTime;
    if (this.currentBgmSrc) {
      try {
        this.currentBgmSrc.stop();
      } catch {}
      this.currentBgmSrc.disconnect();
      this.currentBgmSrc = null;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(this.bgmGainNode);
    const targetGain = this.bgmMuted ? 0 : this.bgmVolume * this.duckFactor;
    this.bgmGainNode.gain.cancelScheduledValues(now);
    this.bgmGainNode.gain.setValueAtTime(Math.max(0.0001, targetGain * 0.15), now);
    this.bgmGainNode.gain.linearRampToValueAtTime(targetGain, now + 0.18);
    src.start();
    this.currentBgmSrc = src;
    this.currentBgmId = targetId;
  }

  public playSfx(eventName: string, gainScale = 1.0): void {
    const spec = SFX_SPECS[eventName];
    if (!spec) {
      // Allow direct Kenney filenames too
      if (eventName.endsWith('.ogg')) {
        this.playRawOrFallback(`ogg:${eventName}`, `/assets/audio/${eventName}`, 'ui', false, 50, gainScale);
      }
      return;
    }
    if (this.sfxMuted || this.sfxVolume <= 0.01) return;

    const now = performance.now();
    const prev = this.lastPlayed.get(eventName) ?? 0;
    const throttle = spec.throttleMs ?? 55;
    if (now - prev < throttle) return;
    if (this.activeCounts[spec.group] >= GROUP_CAPS[spec.group]) return;
    this.lastPlayed.set(eventName, now);

    const vol = Math.min(1, gainScale * (spec.baseGain ?? 0.7));
    const rawKey = spec.raw ? `raw:${spec.raw}` : null;
    const oggKey = `ogg:${spec.fallback}`;

    if (this.ctx && this.ctx.state === 'running' && this.sfxGainNode) {
      const buf = (rawKey ? this.buffers.get(rawKey) : undefined) ?? this.buffers.get(oggKey);
      if (buf) {
        const src = this.ctx.createBufferSource();
        const gain = this.ctx.createGain();
        src.buffer = buf;
        if (spec.jitter) {
          src.playbackRate.value = 0.94 + Math.random() * 0.12;
        }
        gain.gain.value = vol;
        src.connect(gain);
        gain.connect(this.sfxGainNode);
        this.activeCounts[spec.group]++;
        src.onended = () => {
          this.activeCounts[spec.group] = Math.max(0, this.activeCounts[spec.group] - 1);
        };
        src.start();
        return;
      }
    }

    // HTMLAudio fallback (Safari or decoding in progress)
    this.playHtmlFallback(spec.fallback, `/assets/audio/${spec.fallback}`, vol * this.sfxVolume);
  }

  /** Backward-compatible helper */
  public play(name: string, gainScale = 1.0): void {
    if (SFX_SPECS[name]) {
      this.playSfx(name, gainScale);
      return;
    }
    // Map legacy OGG filenames to semantic SFX_raw entries when possible
    const legacyMap: Record<string, string> = {
      'click1.ogg': 'click',
      'error_002.ogg': 'error',
      'ready.ogg': 'ready',
      'go.ogg': 'wave_horn',
      'power_up.ogg': 'build_upgrade',
      'confirmation_001.ogg': 'build_place',
      'handleCoins.ogg': 'farm_harvest',
      'bong_001.ogg': 'coop_ping',
      'you_win.ogg': 'victory_fanfare',
      'game_over.ogg': 'defeat_sting',
    };
    this.playSfx(legacyMap[name] ?? name, gainScale);
  }

  private playRawOrFallback(
    key: string,
    url: string,
    group: AudioGroup,
    jitter: boolean,
    throttleMs: number,
    gainScale: number,
  ): void {
    if (this.sfxMuted || this.sfxVolume <= 0.01) return;
    const now = performance.now();
    if (now - (this.lastPlayed.get(key) ?? 0) < throttleMs) return;
    if (this.activeCounts[group] >= GROUP_CAPS[group]) return;
    this.lastPlayed.set(key, now);
    if (this.ctx && this.ctx.state === 'running' && this.sfxGainNode) {
      const buf = this.buffers.get(key);
      if (buf) {
        const src = this.ctx.createBufferSource();
        const gain = this.ctx.createGain();
        src.buffer = buf;
        if (jitter) src.playbackRate.value = 0.94 + Math.random() * 0.12;
        gain.gain.value = Math.min(1, gainScale);
        src.connect(gain);
        gain.connect(this.sfxGainNode);
        this.activeCounts[group]++;
        src.onended = () => {
          this.activeCounts[group] = Math.max(0, this.activeCounts[group] - 1);
        };
        src.start();
        return;
      }
    }
    this.playHtmlFallback(key, url, Math.min(1, gainScale * this.sfxVolume));
  }

  private playHtmlFallback(key: string, url: string, volume: number): void {
    try {
      let pool = this.htmlPool.get(key);
      if (!pool) {
        pool = [];
        this.htmlPool.set(key, pool);
      }
      let el = pool.find((a) => a.paused || a.ended);
      if (!el && pool.length < 3) {
        el = new Audio(url);
        pool.push(el);
      }
      if (el) {
        el.currentTime = 0;
        el.volume = Math.max(0, Math.min(1, volume));
        el.play().catch(() => {});
      }
    } catch {
      // ignore
    }
  }
}

export const audioManager = new AudioManager();
