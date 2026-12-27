import * as THREE from 'three';
import {
  getTowerTier,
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
  onHoverSlot?: (slotIdx: number | null) => void;
}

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

  private slotMeshes: THREE.Mesh[] = [];
  private groundPlane: THREE.Mesh | null = null;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastFrameTime = performance.now();
  private disposed = false;
  private ultraLight = false;
  private currentWave = 1;
  private hasActiveBoss = false;
  private lastHoveredSlot: number | null = null;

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

    this.renderer = new THREE.WebGLRenderer({
      antialias,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.shadowMap.enabled = false;
    this.renderer.setPixelRatio(ultraLight ? 1.0 : Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#c7eeff');
    this.scene.fog = new THREE.FogExp2(0xc2e8fc, 0.0068);

    // Bright readable toy lighting (zero shadow map cost)
    this.hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x3f6212, 1.25);
    this.scene.add(this.hemiLight);
    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.25);
    this.dirLight.position.set(16, 30, 14);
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
          this.pools.spawnParticles(gx, gz, 'star_07.png', 24, 3.4, 0xfacc15, 0.9, 1.6);
          this.cameraCtrl.shake(0.55, 0.45);
        } else {
          this.pools.spawnParticles(gx, gz, 'spark_05.png', 4, 0.9, 0xfef08a, 0.32, 0.6);
        }
      },
    });

    this.bindEvents();
    void this.initAsync();
  }

  private async initAsync(): Promise<void> {
    await this.assets.preloadCore();
    if (this.disposed) return;
    const built = this.mapBuilder.build(this.assets, this.scene);
    this.slotMeshes = built.slotMeshes;
    this.groundPlane = built.groundPlane;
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

  private updatePointerNdc(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onPointerMove = (e: PointerEvent) => {
    if (this.slotMeshes.length === 0) return;
    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(this.pointer, this.cameraCtrl.camera);
    const sHits = this.raycaster.intersectObjects(this.slotMeshes, false);
    const slotIdx = sHits.length > 0 ? (sHits[0].object.userData.slotIdx as number) : null;
    if (slotIdx !== this.lastHoveredSlot) {
      this.lastHoveredSlot = slotIdx;
      this.callbacks.onHoverSlot?.(slotIdx);
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    audioManager.unlock();
    if (e.button === 2) {
      this.callbacks.onRightClick?.();
      return;
    }
    if (e.button !== 0) return;

    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(this.pointer, this.cameraCtrl.camera);

    if (e.altKey && this.groundPlane) {
      const gHits = this.raycaster.intersectObject(this.groundPlane, false);
      if (gHits.length > 0) {
        const pt = worldToGrid(gHits[0].point.x, gHits[0].point.z);
        this.callbacks.onClickGround(pt.gx, pt.gz, true);
      }
      return;
    }

    if (this.slotMeshes.length > 0) {
      const sHits = this.raycaster.intersectObjects(this.slotMeshes, false);
      if (sHits.length > 0) {
        const slotIdx = sHits[0].object.userData.slotIdx as number;
        if (typeof slotIdx === 'number') {
          this.callbacks.onClickSlot(slotIdx, e.shiftKey);
          return;
        }
      }
    }

    if (this.groundPlane) {
      const gHits = this.raycaster.intersectObject(this.groundPlane, false);
      if (gHits.length > 0) {
        const pt = worldToGrid(gHits[0].point.x, gHits[0].point.z);
        this.callbacks.onClickGround(pt.gx, pt.gz, false);
      }
    }
  };

  private startLoop(): void {
    const loop = (now: number) => {
      if (this.disposed || document.hidden) return;
      this.rafId = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
      this.lastFrameTime = now;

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
      syncWin?.gx ?? 10.5,
      syncWin?.gz ?? 7.5,
      !!syncWin,
      syncWin?.ultKind,
    );
  }

  public syncTowers(towers: TowerNetState[], synergies: SynergyLink[]): void {
    this.towerRenderer.syncTowers(towers, synergies);
  }

  public shake(intensity = 0.35, duration = 0.25): void {
    this.cameraCtrl.shake(intensity, duration);
  }

  public handleVfxEvents(events: VfxEventItem[]): void {
    for (const ev of events) {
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
          break;
        case 'chain':
          this.pools.spawnChain(ev.x ?? 0, ev.z ?? 0, ev.x2 ?? 0, ev.z2 ?? 0, ev.color ?? 0xa855f7);
          audioManager.playSfx('lightning', 0.65);
          break;
        case 'bolt_sky':
          this.pools.spawnSkyBolt(ev.x ?? 0, ev.z ?? 0, 0xe879f9);
          this.cameraCtrl.shake(0.28, 0.22);
          audioManager.playSfx('lightning', 0.9);
          break;
        case 'scorch':
          this.pools.spawnScorch(ev.x ?? 0, ev.z ?? 0, ev.r ?? 1.6);
          break;
        case 'boom':
          this.pools.spawnRing(ev.x ?? 0, ev.z ?? 0, ev.r ?? 1.5, ev.color ?? 0xf97316, 0.38);
          this.pools.spawnParticles(ev.x ?? 0, ev.z ?? 0, 'fire_01.png', 5, 1.2, ev.color ?? 0xf97316, 0.45, 0.9);
          if ((ev.r ?? 1) >= 2.2) this.cameraCtrl.shake(0.18, 0.16);
          break;
        case 'sonic':
          this.pools.spawnRing(ev.x ?? 0, ev.z ?? 0, ev.r ?? 3.5, ev.color ?? 0x22d3ee, 0.52);
          this.pools.spawnParticles(ev.x ?? 0, ev.z ?? 0, 'circle_02.png', 3, 1.4, ev.color ?? 0x22d3ee, 0.45, 1.1);
          break;
        case 'dmg': {
          const col =
            ev.kind === 'magic' ? '#c084fc' : ev.kind === 'true' ? '#ffffff' : '#fb923c';
          this.pools.spawnDamageNumber(ev.x ?? 0, ev.z ?? 0, `${ev.val ?? 0}`, col);
          break;
        }
        case 'heal':
          this.pools.spawnDamageNumber(ev.x ?? 0, ev.z ?? 0, `+${ev.val ?? 0}`, '#4ade80');
          this.pools.spawnParticles(ev.x ?? 0, ev.z ?? 0, 'light_01.png', 3, 0.8, 0x4ade80, 0.5, 0.7);
          break;
        case 'gold':
          this.pools.spawnDamageNumber(ev.x ?? 0, ev.z ?? 0, `+${ev.val ?? 0}G`, '#facc15');
          break;
        case 'bounty':
          this.pools.spawnParticles(ev.x ?? 10.5, ev.z ?? 7.5, 'star_07.png', 18, 2.8, 0xfacc15, 0.8, 1.2);
          this.pools.spawnDamageNumber(ev.x ?? 10.5, ev.z ?? 7.5, `THƯỞNG +${ev.val ?? 0}G!`, '#fde047');
          audioManager.playSfx('coop_synergy', 0.9);
          break;
        case 'gate_shield':
          if (ev.kind === 'repair' || ev.kind === 'shield') {
            this.pools.spawnRing(20, 8, 2.4, ev.kind === 'shield' ? 0x38bdf8 : 0x4ade80, 0.65);
            audioManager.playSfx('gate_repair', 0.85);
          } else {
            this.pools.spawnRing(20, 8, 2.6, 0x38bdf8, 0.55);
            this.cameraCtrl.shake(0.28, 0.2);
            audioManager.playSfx('boss_shield_break', 0.65);
          }
          break;
        case 'ult':
          this.pools.spawnRing(ev.x ?? 0, ev.z ?? 0, ev.r ?? 3.8, ev.kind === 'carrot_rain' ? 0xf97316 : 0xa855f7, 0.72);
          this.pools.spawnParticles(
            ev.x ?? 0,
            ev.z ?? 0,
            ev.kind === 'carrot_rain' ? 'fire_01.png' : 'magic_04.png',
            18,
            2.9,
            ev.kind === 'carrot_rain' ? 0xf97316 : 0x38bdf8,
            0.78,
            1.45,
          );
          this.cameraCtrl.shake(0.4, 0.35);
          audioManager.playSfx(ev.kind === 'carrot_rain' ? 'ult_carrot_meteor' : 'ult_unicorn_storm', 0.95);
          break;
        case 'sync_ult':
          this.pools.spawnRing(ev.x ?? 0, ev.z ?? 0, ev.r ?? 5.2, 0xfacc15, 1.05);
          this.pools.spawnParticles(ev.x ?? 0, ev.z ?? 0, 'star_07.png', 28, 4.0, 0xfacc15, 1.05, 1.8);
          this.cameraCtrl.shake(0.65, 0.55);
          audioManager.playSfx('ult_sync_zoo', 1.0);
          break;
        case 'overclock':
          this.pools.spawnRing(ev.x ?? 0, ev.z ?? 0, 2.0, 0xfacc15, 0.55);
          this.pools.spawnParticles(ev.x ?? 0, ev.z ?? 0, 'star_07.png', 14, 1.5, 0xfde047, 0.7, 1.0);
          this.pools.spawnDamageNumber(ev.x ?? 0, ev.z ?? 0, `+${ev.val ?? 1}`, '#fde047');
          audioManager.playSfx('build_upgrade_legend', 0.85);
          break;
        case 'levelup': {
          const isLegend = ev.kind === '5A' || ev.kind === '5B';
          const isT4 = ev.kind === '4A' || ev.kind === '4B';
          const isT3 = ev.kind === '3A' || ev.kind === '3B';
          const count = isLegend ? 22 : isT4 ? 14 : 8;
          this.pools.spawnParticles(
            ev.x ?? 0,
            ev.z ?? 0,
            'star_07.png',
            count,
            isLegend ? 2.2 : 1.1,
            isLegend ? 0xfacc15 : isT4 ? 0x7dd3fc : 0xfef08a,
            isLegend ? 0.9 : 0.6,
            isLegend ? 1.3 : 0.85,
          );
          if (isLegend) {
            this.pools.spawnRing(ev.x ?? 0, ev.z ?? 0, 2.8, 0xfacc15, 0.85);
            this.cameraCtrl.shake(0.28, 0.25);
            audioManager.playSfx('build_upgrade_legend', 0.95);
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

  public setBuildGhost(
    slotIdx: number | null,
    towerType: TowerType | null,
    affordable: boolean,
    existingTowers: TowerNetState[],
    you: 1 | 2,
    isSolo: boolean,
  ): void {
    this.towerRenderer.setBuildGhost(slotIdx, towerType, affordable, existingTowers, you, isSolo);
  }

  public setRallyHighlights(slotIdx: number | null): void {
    this.towerRenderer.showRallyHighlights(slotIdx);
  }

  public setUltraLight(enabled: boolean): void {
    if (this.ultraLight === enabled) return;
    this.ultraLight = enabled;
    this.renderer.setPixelRatio(enabled ? 1.0 : Math.min(window.devicePixelRatio, 1.5));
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
