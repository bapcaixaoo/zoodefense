import * as THREE from 'three';
import {
  worldToGrid,
  type EnemyTuple,
  type MeleeTuple,
  type PingKind,
  type PuddleTuple,
  type SynergyLink,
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
  onClickSlot: (slotIdx: number) => void;
  onClickGround: (gx: number, gz: number, altKey: boolean) => void;
}

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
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
    this.renderer.shadowMap.enabled = false; // Crucial for iGPU 60 FPS
    this.renderer.setPixelRatio(ultraLight ? 1.0 : Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87ceeb);
    this.scene.fog = new THREE.FogExp2(0xbae6fd, 0.0085);

    // Bright readable toy lighting (zero shadow map cost)
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x3f6212, 1.15);
    this.scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xfffbeb, 1.1);
    dir.position.set(16, 30, 14);
    this.scene.add(dir);

    this.cameraCtrl = new CameraController(w / Math.max(1, h), this.renderer.domElement);
    this.towerRenderer = new TowerRenderer(this.scene, this.assets);
    this.entityRenderer = new EntityRenderer(this.scene, this.assets);
    this.pools = new InstancedPools(this.scene, this.assets);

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
      this.cameraCtrl.clearKeys();
    } else if (!this.disposed && this.rafId === null) {
      this.lastFrameTime = performance.now();
      this.startLoop();
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    audioManager.unlock();
    if (e.button !== 0) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.cameraCtrl.camera);

    // Alt + Click always pings ground directly
    if (e.altKey && this.groundPlane) {
      const gHits = this.raycaster.intersectObject(this.groundPlane, false);
      if (gHits.length > 0) {
        const pt = worldToGrid(gHits[0].point.x, gHits[0].point.z);
        this.callbacks.onClickGround(pt.gx, pt.gz, true);
      }
      return;
    }

    // Check build slots first
    if (this.slotMeshes.length > 0) {
      const sHits = this.raycaster.intersectObjects(this.slotMeshes, false);
      if (sHits.length > 0) {
        const slotIdx = sHits[0].object.userData.slotIdx as number;
        if (typeof slotIdx === 'number') {
          this.callbacks.onClickSlot(slotIdx);
          return;
        }
      }
    }

    // Fallback to ground click (Rally Point / Ultimate / Ping)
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
      this.towerRenderer.update(dt, this.cameraCtrl.camera);
      this.entityRenderer.update(
        dt,
        this.cameraCtrl.camera,
        this.towerRenderer.getTowerWorldPositions(),
      );
      this.pools.update(dt);
      this.renderer.render(this.scene, this.cameraCtrl.camera);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  // Public bridges called directly from WsClient (bypass React reconciler)
  public applySnapshot(
    enemies: EnemyTuple[],
    melee: MeleeTuple[],
    puddles: PuddleTuple[],
    locks: TowerLockTuple[],
    syncWin: { gx: number; gz: number; ultKind: string } | null,
  ): void {
    this.entityRenderer.applySnapshot(enemies);
    this.towerRenderer.syncMelee(melee);
    this.towerRenderer.syncLocks(locks);
    this.pools.syncPuddles(puddles);
    this.pools.updateSyncWindow(syncWin?.gx ?? 10.5, syncWin?.gz ?? 7.5, !!syncWin, syncWin?.ultKind);
  }

  public syncTowers(towers: TowerNetState[], synergies: SynergyLink[]): void {
    this.towerRenderer.syncTowers(towers, synergies);
  }

  public handleVfxEvents(events: VfxEventItem[]): void {
    for (const ev of events) {
      switch (ev.k) {
        case 'proj':
          this.pools.spawnProjectile(ev.x ?? 0, ev.z ?? 0, ev.x2 ?? 0, ev.z2 ?? 0, ev.kind ?? 'arrow');
          if (ev.kind === 'cannonball' || ev.kind === 'pumpkin') audioManager.play('explosionCrunch_000.ogg', 0.4);
          else if (ev.kind === 'pot' || ev.kind === 'cake') audioManager.play('metalPot1.ogg', 0.35);
          break;
        case 'chain':
          this.pools.spawnChain(ev.x ?? 0, ev.z ?? 0, ev.x2 ?? 0, ev.z2 ?? 0, ev.color ?? 0xa855f7);
          audioManager.play('laserSmall_001.ogg', 0.32);
          break;
        case 'boom':
          this.pools.spawnRing(ev.x ?? 0, ev.z ?? 0, ev.r ?? 1.5, ev.color ?? 0xf97316, 0.38);
          this.pools.spawnParticles(ev.x ?? 0, ev.z ?? 0, 'fire_01.png', 5, 1.2, ev.color ?? 0xf97316, 0.45, 0.9);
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
          audioManager.play('handleCoins.ogg', 0.65);
          break;
        case 'ult':
          this.pools.spawnRing(ev.x ?? 0, ev.z ?? 0, ev.r ?? 3.8, ev.kind === 'carrot_rain' ? 0xf97316 : 0xa855f7, 0.7);
          this.pools.spawnParticles(ev.x ?? 0, ev.z ?? 0, ev.kind === 'carrot_rain' ? 'fire_01.png' : 'magic_04.png', 16, 2.8, ev.kind === 'carrot_rain' ? 0xf97316 : 0x38bdf8, 0.75, 1.4);
          audioManager.play('impactPunch_heavy_001.ogg', 0.8);
          break;
        case 'sync_ult':
          this.pools.spawnRing(ev.x ?? 0, ev.z ?? 0, ev.r ?? 5.0, 0xfacc15, 1.0);
          this.pools.spawnParticles(ev.x ?? 0, ev.z ?? 0, 'star_07.png', 24, 3.6, 0xfacc15, 1.0, 1.7);
          audioManager.play('lowFrequency_explosion_000.ogg', 0.9);
          audioManager.play('power_up.ogg', 0.8);
          break;
        case 'levelup':
          this.pools.spawnParticles(ev.x ?? 0, ev.z ?? 0, 'star_07.png', 7, 1.0, 0xfacc15, 0.55, 0.8);
          if (ev.kind === 'build') audioManager.play('confirmation_001.ogg', 0.65);
          else audioManager.play('power_up.ogg', 0.65);
          break;
      }
    }
  }

  public spawnPing(gx: number, gz: number, kind: PingKind): void {
    this.pools.spawnPing(gx, gz, kind);
    audioManager.play('bong_001.ogg', 0.7);
  }

  public setRangePreview(slotIdx: number | null, towerType?: TowerType, level: '1' | '2' | '3A' | '3B' = '1'): void {
    this.towerRenderer.showRangePreview(slotIdx, towerType, level);
  }

  public setRallyHighlights(slotIdx: number | null): void {
    this.towerRenderer.showRallyHighlights(slotIdx);
  }

  public setKey(code: string, down: boolean): void {
    this.cameraCtrl.setKey(code, down);
  }

  public clearKeys(): void {
    this.cameraCtrl.clearKeys();
  }

  public setCameraPreset(n: 1 | 2 | 3): void {
    this.cameraCtrl.setPreset(n);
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
    this.cameraCtrl.dispose();
    this.assets.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
