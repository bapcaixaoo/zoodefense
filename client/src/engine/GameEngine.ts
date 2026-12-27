import * as THREE from 'three';
import {
  BUILD_SLOTS,
  CONFLUENCE_POS,
  GATE_POS,
  TOWER_DEFS,
  gridDistSq,
  worldToGrid,
  type EnemyTuple,
  type MeleeTuple,
  type PingKind,
  type PuddleTuple,
  type SynergyLink,
  type TowerLevel,
  type TowerLockTuple,
  type TowerNetState,
  type TowerType,
  type VfxEventItem,
} from '@zoo/shared';
import { AssetManager } from './AssetManager';
import { audioManager } from './AudioManager';
import { CameraController } from './CameraController';
import { EntityRenderer } from './EntityRenderer';
import { InstancedPools } from './InstancedPools';
import { MapBuilder } from './MapBuilder';
import { TowerRenderer } from './TowerRenderer';

export interface EngineCallbacks {
  onClickSlot: (slotIdx: number, shiftKey: boolean) => void;
  onClickGround: (gx: number, gz: number, altKey: boolean) => void;
  onRightClick?: () => void;
}

const SLOT_PICK_RADIUS_SQ = 0.85 * 0.85;
const GROUND_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.1);

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private dirLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private cameraCtrl: CameraController;
  private assets = new AssetManager();
  private mapBuilder = new MapBuilder();
  private towerRenderer: TowerRenderer;
  private entityRenderer: EntityRenderer;
  private pools: InstancedPools;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private hitVec = new THREE.Vector3();
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastFrameTime = performance.now();
  private emaFrameMs = 16.0;
  private currentDpr = 1.0;
  private maxDpr = 1.25;
  private dprCooldown = 0;
  private disposed = false;
  private ultraLight = false;
  private currentWave = 1;
  private hasActiveBoss = false;

  // Pure engine-side state (NO React re-renders on mouse move or 10Hz ticks!)
  private lastHoveredSlot: number | null = null;
  private uiMode: 'idle' | 'build' | 'rally' | 'ult' | 'ping' = 'idle';
  private pendingBuildType: TowerType | null = null;
  private selectedSlot: number | null = null;
  private towersCache: TowerNetState[] = [];
  private myGold = 250;
  private you: 1 | 2 = 1;
  private isSolo = false;

  constructor(
    container: HTMLElement,
    callbacks: EngineCallbacks,
    antialias = false,
    ultraLight = false,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.ultraLight = ultraLight;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    this.maxDpr = ultraLight ? 0.9 : Math.min(window.devicePixelRatio || 1, 1.25);
    this.currentDpr = this.maxDpr;

    this.renderer = new THREE.WebGLRenderer({
      antialias,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.shadowMap.enabled = false;
    this.renderer.setPixelRatio(this.currentDpr);
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#d4f2ff');
    this.scene.fog = new THREE.FogExp2(0xc7ebfc, 0.0056);

    this.hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x3f6212, 1.32);
    this.scene.add(this.hemiLight);
    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.32);
    this.dirLight.position.set(18, 34, 16);
    this.scene.add(this.dirLight);

    this.cameraCtrl = new CameraController(w / Math.max(1, h), this.renderer.domElement);
    this.towerRenderer = new TowerRenderer(this.scene, this.assets);
    this.pools = new InstancedPools(this.scene, this.assets);
    this.entityRenderer = new EntityRenderer(this.scene, this.assets, {
      onDust: (gx, gz) => {
        if (!this.ultraLight) this.pools.spawnDust(gx, gz);
      },
      onDeath: (gx, gz, isBoss) => {
        if (isBoss) {
          this.pools.spawnBoomOrb(gx, gz, 3.6, 0xfacc15, 0.65);
          this.pools.spawnRing(gx, gz, 4.6, 0xfacc15, 0.72, 3);
          this.pools.spawnParticles(gx, gz, 'star_07.png', 28, 3.8, 0xfacc15, 0.95, 1.85, 1);
          this.cameraCtrl.shake(0.55, 0.45);
        } else {
          this.pools.spawnParticles(gx, gz, 'spark_05.png', 3, 0.9, 0xfef08a, 0.28, 0.72, 2);
        }
      },
    });

    this.bindEvents();
    void this.initAsync();
  }

  private async initAsync(): Promise<void> {
    await this.assets.preloadCore();
    if (this.disposed) return;
    this.mapBuilder.build(this.assets, this.scene);
    this.entityRenderer.initSpeciesPools();
    this.startLoop();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.onPointerMove);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
  }

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.cameraCtrl.resize(w, h);
  };

  private onVisibility = () => {
    if (document.hidden) {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    } else if (!this.disposed && this.rafId === null) {
      this.lastFrameTime = performance.now();
      this.startLoop();
    }
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
    this.callbacks.onRightClick?.();
  };

  /**
   * O(1) Mathematical Plane Raycast + Slot Distance Lookup!
   * ZERO scene traversal, ZERO intersectObjects, ZERO allocations per click/move!
   */
  private pickGroundGrid(e: PointerEvent): { gx: number; gz: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.cameraCtrl.camera);
    if (!this.raycaster.ray.intersectPlane(GROUND_PLANE, this.hitVec)) return null;
    return worldToGrid(this.hitVec.x, this.hitVec.z);
  }

  private findClosestSlot(gx: number, gz: number): number | null {
    let bestIdx: number | null = null;
    let bestDistSq = SLOT_PICK_RADIUS_SQ;
    for (let i = 0; i < BUILD_SLOTS.length; i++) {
      const s = BUILD_SLOTS[i];
      const dSq = gridDistSq(gx, gz, s.gx, s.gz);
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        bestIdx = s.idx;
      }
    }
    return bestIdx;
  }

  private refreshGhostPreview(): void {
    if (this.uiMode === 'build' && this.pendingBuildType) {
      const affordable = this.myGold >= TOWER_DEFS[this.pendingBuildType].cost;
      this.towerRenderer.setBuildGhost(
        this.lastHoveredSlot,
        this.pendingBuildType,
        affordable,
        this.towersCache,
        this.you,
        this.isSolo,
      );
      if (this.lastHoveredSlot === null) {
        this.towerRenderer.showRangePreview(null);
      }
    } else {
      this.towerRenderer.setBuildGhost(null, null, true, this.towersCache, this.you, this.isSolo);
      if (this.selectedSlot !== null) {
        const existing = this.towersCache.find((t) => t.slotIdx === this.selectedSlot);
        if (existing) {
          this.towerRenderer.showRangePreview(this.selectedSlot, existing.type, existing.level);
        } else {
          this.towerRenderer.showRangePreview(null);
        }
      } else {
        this.towerRenderer.showRangePreview(null);
      }
    }
  }

  private onPointerMove = (e: PointerEvent) => {
    const pt = this.pickGroundGrid(e);
    const slotIdx = pt ? this.findClosestSlot(pt.gx, pt.gz) : null;
    if (slotIdx !== this.lastHoveredSlot) {
      this.lastHoveredSlot = slotIdx;
      // Update 3D build ghost directly — ZERO React/Zustand re-render!
      if (this.uiMode === 'build') {
        this.refreshGhostPreview();
      }
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    audioManager.unlock();
    if (e.button === 2) {
      this.callbacks.onRightClick?.();
      return;
    }
    if (e.button !== 0) return;

    const pt = this.pickGroundGrid(e);
    if (!pt) return;

    if (e.altKey) {
      this.callbacks.onClickGround(pt.gx, pt.gz, true);
      return;
    }

    if (this.uiMode === 'rally' || this.uiMode === 'ult' || this.uiMode === 'ping') {
      this.callbacks.onClickGround(pt.gx, pt.gz, false);
      return;
    }

    const slotIdx = this.findClosestSlot(pt.gx, pt.gz);
    if (slotIdx !== null) {
      this.callbacks.onClickSlot(slotIdx, e.shiftKey);
      return;
    }
    this.callbacks.onClickGround(pt.gx, pt.gz, false);
  };

  private startLoop(): void {
    const loop = (now: number) => {
      if (this.disposed || document.hidden) return;
      this.rafId = requestAnimationFrame(loop);
      const rawMs = now - this.lastFrameTime;
      const dt = Math.min(0.05, rawMs * 0.001);
      this.lastFrameTime = now;

      // Adaptive Pixel Ratio & Particle Pressure (keeps 60 FPS on weak iGPUs)
      this.emaFrameMs = this.emaFrameMs * 0.9 + rawMs * 0.1;
      if (this.dprCooldown > 0) this.dprCooldown -= dt;
      else if (this.emaFrameMs > 22 && this.currentDpr > 0.85) {
        this.currentDpr = Math.max(0.85, this.currentDpr - 0.15);
        this.renderer.setPixelRatio(this.currentDpr);
        this.dprCooldown = 1.8;
      } else if (this.emaFrameMs < 14 && this.currentDpr < this.maxDpr) {
        this.currentDpr = Math.min(this.maxDpr, this.currentDpr + 0.1);
        this.renderer.setPixelRatio(this.currentDpr);
        this.dprCooldown = 2.5;
      }
      this.pools.setFramePressure(this.ultraLight || this.emaFrameMs > 20);

      this.cameraCtrl.update(dt);
      this.mapBuilder.setAtmosphere(
        this.currentWave,
        this.hasActiveBoss,
        dt,
        this.scene,
        this.dirLight,
        this.hemiLight,
      );
      this.mapBuilder.update(dt, this.ultraLight);
      this.towerRenderer.update(dt, this.cameraCtrl.camera);
      this.entityRenderer.update(
        dt,
        this.cameraCtrl.camera,
        this.towerRenderer.getTowerWorldPositions(),
        this.ultraLight,
      );
      this.pools.update(dt);
      this.renderer.render(this.scene, this.cameraCtrl.camera);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public applySnapshot(
    enemies: EnemyTuple[],
    melee: MeleeTuple[],
    puddles: PuddleTuple[],
    locks: TowerLockTuple[],
    syncWin: { gx: number; gz: number; ultKind: string } | null,
    wave: number,
    gateShields: number,
    hasBoss: boolean,
  ): void {
    this.currentWave = wave;
    this.hasActiveBoss = hasBoss;
    this.mapBuilder.setGateShields(gateShields);
    this.entityRenderer.applySnapshot(enemies);
    this.towerRenderer.syncMelee(melee);
    this.towerRenderer.syncLocks(locks);
    this.pools.syncPuddles(puddles);
    this.pools.updateSyncWindow(
      syncWin?.gx ?? CONFLUENCE_POS.gx,
      syncWin?.gz ?? CONFLUENCE_POS.gz,
      !!syncWin,
      syncWin?.ultKind,
    );
  }

  public setPlayerContext(myGold: number, you: 1 | 2, isSolo: boolean): void {
    this.myGold = myGold;
    this.you = you;
    this.isSolo = isSolo;
    if (this.uiMode === 'build') this.refreshGhostPreview();
  }

  public setInteractionState(
    mode: 'idle' | 'build' | 'rally' | 'ult' | 'ping',
    pendingBuildType: TowerType | null,
    selectedSlot: number | null,
  ): void {
    this.uiMode = mode;
    this.pendingBuildType = pendingBuildType;
    this.selectedSlot = selectedSlot;
    this.refreshGhostPreview();
    this.towerRenderer.showRallyHighlights(mode === 'rally' && selectedSlot !== null ? selectedSlot : null);
  }

  public syncTowers(towers: TowerNetState[], synergies: SynergyLink[]): void {
    this.towersCache = towers;
    this.towerRenderer.syncTowers(towers, synergies);
    this.refreshGhostPreview();
  }

  public shake(intensity = 0.35, duration = 0.25): void {
    this.cameraCtrl.shake(intensity, duration);
  }

  public handleVfxEvents(events: VfxEventItem[]): void {
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      switch (ev.k) {
        case 'tower_fire':
          if (typeof ev.slotIdx === 'number') {
            this.towerRenderer.triggerRecoil(ev.slotIdx);
          }
          if (ev.kind === 'bunny') audioManager.playSfx('bow', 0.65);
          else if (ev.kind === 'squirrel') audioManager.playSfx('cannon_fire', 0.72);
          else if (ev.kind === 'deer') audioManager.playSfx('frost_cast', 0.68);
          else if (ev.kind === 'chef') audioManager.playSfx('chef_splash', 0.7);
          else if (ev.kind === 'elephant') audioManager.playSfx('elephant_horn', 0.8);
          break;
        case 'sfx':
          if (ev.kind) {
            audioManager.playSfx(ev.kind, 0.85);
            if (ev.kind === 'boss_warning') {
              audioManager.duckBgm(2400, 0.25);
              this.cameraCtrl.shake(0.32, 0.35);
            } else if (ev.kind === 'gate_hit') {
              this.cameraCtrl.shake(0.45, 0.3);
            }
          }
          break;
        case 'proj':
          this.pools.spawnProjectile(ev.x ?? 0, ev.z ?? 0, ev.x2 ?? 0, ev.z2 ?? 0, ev.kind ?? 'arrow');
          if (ev.kind === 'bullet') audioManager.playSfx('blaster_rapid', 0.6);
          else if (ev.kind === 'cannonball' || ev.kind === 'pumpkin') audioManager.playSfx('cannon_boom', 0.6);
          else if (ev.kind === 'pot' || ev.kind === 'cake') audioManager.playSfx('chef_splash', 0.55);
          else if (ev.kind === 'emerald_orb') audioManager.playSfx('fireball', 0.55);
          break;
        case 'beam':
          this.pools.spawnBeam(ev.x ?? 0, ev.z ?? 0, ev.x2 ?? 0, ev.z2 ?? 0, ev.color ?? 0xf97316, ev.r ?? 0.24, 0.24);
          break;
        case 'chain':
          this.pools.spawnChain(ev.x ?? 0, ev.z ?? 0, ev.x2 ?? 0, ev.z2 ?? 0, ev.color ?? 0xa855f7);
          audioManager.playSfx('lightning', 0.65);
          break;
        case 'slash':
          this.pools.spawnSlash(ev.x ?? 0, ev.z ?? 0, ev.color ?? 0xfacc15, ev.r ?? 1.3);
          break;
        case 'shield_block':
          this.pools.spawnRing(ev.x ?? 0, ev.z ?? 0, ev.r ?? 2.0, 0xfacc15, 0.55, 2);
          this.pools.spawnParticles(ev.x ?? 0, ev.z ?? 0, 'star_07.png', 10, 1.8, 0xfacc15, 0.5, 1.25, 1);
          audioManager.playSfx('boss_shield_up', 0.72);
          break;
        case 'shatter':
          this.pools.spawnRing(ev.x ?? 0, ev.z ?? 0, ev.r ?? 1.8, 0x7dd3fc, 0.45, 2);
          this.pools.spawnBoomOrb(ev.x ?? 0, ev.z ?? 0, (ev.r ?? 1.8) * 0.75, 0x7dd3fc, 0.28);
          this.pools.spawnParticles(ev.x ?? 0, ev.z ?? 0, 'star_07.png', 8, 2.0, 0xbae6fd, 0.45, 1.15, 1);
          break;
        case 'bolt_sky':
          this.pools.spawnSkyBolt(ev.x ?? 0, ev.z ?? 0, 0xe879f9);
          this.cameraCtrl.shake(0.28, 0.22);
          audioManager.playSfx('lightning', 0.9);
          break;
        case 'scorch':
          this.pools.spawnScorch(ev.x ?? 0, ev.z ?? 0, ev.r ?? 1.8);
          break;
        case 'boom': {
          const rad = ev.r ?? 1.6;
          const col = ev.color ?? 0xf97316;
          this.pools.spawnBoomOrb(ev.x ?? 0, ev.z ?? 0, rad * 0.85, col, 0.3);
          this.pools.spawnRing(ev.x ?? 0, ev.z ?? 0, rad, col, 0.4, rad >= 2.6 ? 2 : 1);
          this.pools.spawnParticles(ev.x ?? 0, ev.z ?? 0, 'fire_01.png', 6, rad * 0.8, col, 0.48, 1.25, rad >= 2.0 ? 1 : 2);
          if (rad >= 2.6) this.cameraCtrl.shake(0.18, 0.16);
          break;
        }
        case 'sonic':
          this.pools.spawnRing(ev.x ?? 0, ev.z ?? 0, ev.r ?? 3.8, ev.color ?? 0x22d3ee, 0.56, ev.val ?? 3);
          this.pools.spawnParticles(ev.x ?? 0, ev.z ?? 0, 'circle_02.png', 4, 1.6, ev.color ?? 0x22d3ee, 0.48, 1.3, 2);
          break;
        case 'dmg': {
          const col =
            ev.kind === 'magic' ? '#c084fc' : ev.kind === 'true' ? '#ffffff' : '#fb923c';
          this.pools.spawnDamageNumber(ev.x ?? 0, ev.z ?? 0, `${ev.val ?? 0}`, col);
          break;
        }
        case 'heal':
          this.pools.spawnDamageNumber(ev.x ?? 0, ev.z ?? 0, `+${ev.val ?? 0}`, '#4ade80');
          this.pools.spawnParticles(ev.x ?? 0, ev.z ?? 0, 'light_01.png', 4, 0.9, 0x4ade80, 0.5, 0.95, 2);
          break;
        case 'heal_beam':
          this.pools.spawnHealBeam(ev.x ?? 0, ev.z ?? 0, ev.x2 ?? 0, ev.z2 ?? 0);
          if (ev.val) this.pools.spawnDamageNumber(ev.x2 ?? 0, ev.z2 ?? 0, `+${ev.val}`, '#4ade80');
          break;
        case 'farm_coins':
          this.pools.spawnFarmCoins(ev.x ?? 0, ev.z ?? 0, 7);
          this.pools.spawnDamageNumber(ev.x ?? 0, ev.z ?? 0, `+${ev.val ?? 0}G`, '#fde047');
          break;
        case 'gold':
          this.pools.spawnDamageNumber(ev.x ?? 0, ev.z ?? 0, `+${ev.val ?? 0}G`, '#facc15');
          break;
        case 'bounty':
          this.pools.spawnParticles(ev.x ?? CONFLUENCE_POS.gx, ev.z ?? CONFLUENCE_POS.gz, 'star_07.png', 20, 3.0, 0xfacc15, 0.85, 1.4, 1);
          this.pools.spawnDamageNumber(ev.x ?? CONFLUENCE_POS.gx, ev.z ?? CONFLUENCE_POS.gz, `THƯỞNG +${ev.val ?? 0}G!`, '#fde047');
          audioManager.playSfx('coop_synergy', 0.9);
          break;
        case 'gate_shield':
          if (ev.kind === 'repair' || ev.kind === 'shield') {
            this.pools.spawnRing(GATE_POS.gx, GATE_POS.gz, 2.8, ev.kind === 'shield' ? 0x38bdf8 : 0x4ade80, 0.65, 2);
            audioManager.playSfx('gate_repair', 0.85);
          } else {
            this.pools.spawnRing(GATE_POS.gx, GATE_POS.gz, 3.0, 0x38bdf8, 0.55, 2);
            this.cameraCtrl.shake(0.28, 0.2);
            audioManager.playSfx('boss_shield_break', 0.65);
          }
          break;
        case 'ult':
          this.pools.spawnBoomOrb(ev.x ?? 0, ev.z ?? 0, (ev.r ?? 4.2) * 0.9, ev.kind === 'carrot_rain' ? 0xf97316 : 0xa855f7, 0.6);
          this.pools.spawnRing(ev.x ?? 0, ev.z ?? 0, ev.r ?? 4.2, ev.kind === 'carrot_rain' ? 0xf97316 : 0xa855f7, 0.78, 3);
          this.pools.spawnParticles(
            ev.x ?? 0,
            ev.z ?? 0,
            ev.kind === 'carrot_rain' ? 'fire_01.png' : 'magic_04.png',
            22,
            3.4,
            ev.kind === 'carrot_rain' ? 0xf97316 : 0x38bdf8,
            0.85,
            1.75,
            1,
          );
          this.cameraCtrl.shake(0.42, 0.36);
          audioManager.playSfx(ev.kind === 'carrot_rain' ? 'ult_carrot_meteor' : 'ult_unicorn_storm', 0.95);
          break;
        case 'sync_ult':
          this.pools.spawnBoomOrb(ev.x ?? 0, ev.z ?? 0, (ev.r ?? 5.7) * 0.95, 0xfacc15, 0.85);
          this.pools.spawnRing(ev.x ?? 0, ev.z ?? 0, ev.r ?? 5.7, 0xfacc15, 1.1, 3);
          this.pools.spawnParticles(ev.x ?? 0, ev.z ?? 0, 'star_07.png', 36, 4.6, 0xfacc15, 1.1, 2.1, 1);
          this.cameraCtrl.shake(0.68, 0.58);
          audioManager.playSfx('ult_sync_zoo', 1.0);
          break;
        case 'mod_equip':
          this.pools.spawnRing(ev.x ?? 0, ev.z ?? 0, 2.0, 0x38bdf8, 0.52, 2);
          this.pools.spawnParticles(ev.x ?? 0, ev.z ?? 0, 'star_07.png', 12, 1.6, 0x7dd3fc, 0.65, 1.2, 1);
          audioManager.playSfx('tech_research', 0.85);
          break;
        case 'overclock':
          this.pools.spawnRing(ev.x ?? 0, ev.z ?? 0, 2.2, 0xfacc15, 0.58, 2);
          this.pools.spawnParticles(ev.x ?? 0, ev.z ?? 0, 'star_07.png', 16, 1.7, 0xfde047, 0.72, 1.25, 1);
          this.pools.spawnDamageNumber(ev.x ?? 0, ev.z ?? 0, `+${ev.val ?? 1}`, '#fde047');
          audioManager.playSfx('build_upgrade_legend', 0.85);
          break;
        case 'levelup': {
          const isApex = ev.kind === '6A' || ev.kind === '6B';
          const isLegend = ev.kind === '5A' || ev.kind === '5B';
          const isT4 = ev.kind === '4A' || ev.kind === '4B';
          const isT3 = ev.kind === '3A' || ev.kind === '3B';
          const count = isApex ? 30 : isLegend ? 22 : isT4 ? 14 : 8;
          this.pools.spawnParticles(
            ev.x ?? 0,
            ev.z ?? 0,
            'star_07.png',
            count,
            isApex ? 2.8 : isLegend ? 2.2 : 1.2,
            isApex ? 0xfb7185 : isLegend ? 0xfacc15 : isT4 ? 0x7dd3fc : 0xfef08a,
            isApex ? 1.05 : isLegend ? 0.9 : 0.6,
            isApex ? 1.65 : isLegend ? 1.35 : 0.9,
            1,
          );
          if (isApex || isLegend) {
            this.pools.spawnRing(ev.x ?? 0, ev.z ?? 0, isApex ? 3.5 : 2.8, isApex ? 0xf43f5e : 0xfacc15, 0.9, isApex ? 3 : 2);
            this.cameraCtrl.shake(isApex ? 0.36 : 0.28, 0.28);
            audioManager.playSfx('build_upgrade_legend', 0.98);
          } else if (ev.kind === 'build') {
            audioManager.playSfx('build_place', 0.8);
          } else if (isT3 || isT4) {
            audioManager.playSfx('build_upgrade_t3', 0.85);
          } else {
            audioManager.playSfx('build_upgrade', 0.8);
          }
          break;
        }
      }
    }
  }

  public spawnPing(gx: number, gz: number, kind: PingKind): void {
    this.pools.spawnPing(gx, gz, kind);
    audioManager.playSfx('coop_ping', 0.8);
  }

  public setRangePreview(slotIdx: number | null, towerType?: TowerType, level: TowerLevel = '1'): void {
    this.towerRenderer.showRangePreview(slotIdx, towerType, level);
  }

  public setUltraLight(enabled: boolean): void {
    if (this.ultraLight === enabled) return;
    this.ultraLight = enabled;
    this.maxDpr = enabled ? 0.9 : Math.min(window.devicePixelRatio || 1, 1.25);
    this.currentDpr = this.maxDpr;
    this.renderer.setPixelRatio(this.currentDpr);
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.onPointerMove);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    this.cameraCtrl.dispose(this.renderer.domElement);
    audioManager.stopBgm();
    this.assets.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
