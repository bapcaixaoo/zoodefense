import * as THREE from 'three';
import {
  ENEMY_DEFS,
  STATUS_FREEZE,
  STATUS_RAM,
  gridToWorld,
  sampleLaneGrid,
  type EnemyTuple,
} from '@zoo/shared';
import type { AssetManager } from './AssetManager';

interface EnemyVisual {
  id: number;
  typeIdx: number;
  lane: 0 | 1;
  isBoss: boolean;
  group: THREE.Group;
  model: THREE.Group;
  ufo: THREE.Group | null;
  halo: THREE.Sprite | null;
  physDome: THREE.Mesh | null;
  magicDome: THREE.Mesh | null;
  prevProg: number;
  targetProg: number;
  hp: number;
  maxHp: number;
  shieldPhys: number;
  shieldMagic: number;
  statusMask: number;
  bobPhase: number;
  wx: number;
  wz: number;
  scale: number;
}

const MAX_SHADOWS = 160;
const MAX_HP_BARS = 120;

export class EntityRenderer {
  private root = new THREE.Group();
  private assets: AssetManager;
  private visuals = new Map<number, EnemyVisual>();
  private maxHpCache = new Map<number, number>();
  private lastSnapTime = performance.now();

  // Batched InstancedMesh Blob Shadows & Normal Enemy HP Bars (2 draw calls total!)
  private shadowMesh: THREE.InstancedMesh;
  private hpBgMesh: THREE.InstancedMesh;
  private hpFillMesh: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();

  constructor(scene: THREE.Scene, assets: AssetManager) {
    this.assets = assets;
    scene.add(this.root);

    // Soft radial blob shadow texture
    const sc = document.createElement('canvas');
    sc.width = 64;
    sc.height = 64;
    const ctx = sc.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(0,0,0,0.48)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const shadowTex = new THREE.CanvasTexture(sc);

    this.shadowMesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1.5, 1.5),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
      MAX_SHADOWS,
    );
    this.shadowMesh.frustumCulled = false;
    this.root.add(this.shadowMesh);

    this.hpBgMesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.95, 0.14),
      new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }),
      MAX_HP_BARS,
    );
    this.hpFillMesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.91, 0.09),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }),
      MAX_HP_BARS,
    );
    this.hpBgMesh.frustumCulled = false;
    this.hpFillMesh.frustumCulled = false;
    this.root.add(this.hpBgMesh);
    this.root.add(this.hpFillMesh);
  }

  private getModelUrl(typeIdx: number): string {
    const def = ENEMY_DEFS[typeIdx] ?? ENEMY_DEFS[0];
    if (typeIdx <= 7) return `/assets/models/cube-pets/${def.model}`;
    if (typeIdx === 10) return `/assets/models/holiday/${def.model}`;
    return `/assets/models/mini-characters/${def.model}`;
  }

  private createVisual(id: number, typeIdx: number, lane: 0 | 1, prog01: number): EnemyVisual {
    const def = ENEMY_DEFS[typeIdx] ?? ENEMY_DEFS[0];
    const group = new THREE.Group();
    const model = new THREE.Group();
    group.add(model);

    const meshClone = this.assets.getClone(this.getModelUrl(typeIdx));
    if (meshClone) {
      meshClone.scale.set(def.scale, def.scale, def.scale);
      model.add(meshClone);
    } else {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.9 * def.scale, 0.9 * def.scale, 0.9 * def.scale),
        new THREE.MeshLambertMaterial({ color: def.isBoss ? 0xdc2626 : 0x7c2d12 }),
      );
      box.position.y = 0.45 * def.scale;
      model.add(box);
    }

    // Boss accessories & aura per design.md Section 4.2
    let ufo: THREE.Group | null = null;
    let halo: THREE.Sprite | null = null;
    let physDome: THREE.Mesh | null = null;
    let magicDome: THREE.Mesh | null = null;

    if (def.isBoss) {
      if (def.bossNum === 1) {
        const saw = this.assets.getClone('/assets/models/platformer/saw.glb');
        if (saw) {
          saw.position.set(1.1, 1.4, 0.8);
          saw.scale.set(1.5, 1.5, 1.5);
          model.add(saw);
        }
      } else if (def.bossNum === 2) {
        const gun = this.assets.getClone('/assets/models/blaster/blaster-m.glb');
        if (gun) {
          gun.position.set(0.9, 1.6, 0.8);
          gun.scale.set(2.0, 2.0, 2.0);
          model.add(gun);
        }
        const scope = this.assets.getClone('/assets/models/blaster/scope-large-a.glb');
        if (scope) {
          scope.position.set(0.9, 2.0, 0.8);
          scope.scale.set(1.8, 1.8, 1.8);
          model.add(scope);
        }
      } else if (def.bossNum === 3) {
        const saw = this.assets.getClone('/assets/models/platformer/saw.glb');
        if (saw) {
          saw.position.set(0, 0.9, 2.2);
          saw.rotation.z = Math.PI / 2;
          saw.scale.set(1.9, 1.9, 1.9);
          model.add(saw);
        }
      } else if (def.bossNum === 4) {
        const cannon = this.assets.getClone('/assets/models/tower-defense/weapon-cannon.glb');
        if (cannon) {
          cannon.position.set(1.2, 2.2, 0.5);
          cannon.scale.set(1.6, 1.6, 1.6);
          model.add(cannon);
        }
        const br = this.assets.getClone('/assets/models/blaster/blaster-r.glb');
        if (br) {
          br.position.set(-1.2, 2.2, 0.5);
          br.scale.set(2.0, 2.0, 2.0);
          model.add(br);
        }
        ufo = this.assets.getClone('/assets/models/tower-defense/enemy-ufo-d.glb');
        if (ufo) {
          ufo.scale.set(1.4, 1.4, 1.4);
          ufo.position.set(1.6, 4.4, 0);
          group.add(ufo);
        }
      }

      halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.assets.getParticleTexture('magic_04.png'),
          transparent: true,
          color: 0xf43f5e,
          opacity: 0.72,
          depthWrite: false,
        }),
      );
      halo.position.y = 0.25;
      halo.scale.set(4.5, 4.5, 1);
      group.add(halo);

      // Gold Physical Shield Dome
      physDome = new THREE.Mesh(
        new THREE.SphereGeometry(2.1, 16, 12),
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.24,
          wireframe: true,
          depthWrite: false,
        }),
      );
      physDome.position.y = 1.6;
      physDome.visible = false;
      group.add(physDome);

      // Purple Magic Shield Dome
      magicDome = new THREE.Mesh(
        new THREE.SphereGeometry(2.35, 16, 12),
        new THREE.MeshBasicMaterial({
          color: 0xa855f7,
          transparent: true,
          opacity: 0.24,
          wireframe: true,
          depthWrite: false,
        }),
      );
      magicDome.position.y = 1.6;
      magicDome.visible = false;
      group.add(magicDome);
    }

    const pos = sampleLaneGrid(lane, prog01);
    const w = gridToWorld(pos.gx, pos.gz);
    group.position.set(w.x, 0.08, w.z);
    group.rotation.y = pos.yaw;
    this.root.add(group);

    return {
      id,
      typeIdx,
      lane,
      isBoss: def.isBoss,
      group,
      model,
      ufo,
      halo,
      physDome,
      magicDome,
      prevProg: prog01,
      targetProg: prog01,
      hp: def.baseHp,
      maxHp: def.baseHp,
      shieldPhys: 0,
      shieldMagic: 0,
      statusMask: 0,
      bobPhase: Math.random() * Math.PI * 2,
      wx: w.x,
      wz: w.z,
      scale: def.scale,
    };
  }

  public applySnapshot(enemies: EnemyTuple[]): void {
    this.lastSnapTime = performance.now();
    const alive = new Set<number>();
    for (const [id, typeIdx, lane, prog10k, hp, sp, sm, status] of enemies) {
      alive.add(id);
      const prog01 = prog10k / 10000;
      const prevMax = this.maxHpCache.get(id) ?? hp;
      if (hp > prevMax) this.maxHpCache.set(id, hp);
      const maxHp = Math.max(1, this.maxHpCache.get(id) ?? hp);

      let vis = this.visuals.get(id);
      if (!vis) {
        vis = this.createVisual(id, typeIdx, lane, prog01);
        this.visuals.set(id, vis);
      }
      vis.prevProg = vis.targetProg;
      vis.targetProg = prog01;
      vis.hp = hp;
      vis.maxHp = maxHp;
      vis.shieldPhys = sp;
      vis.shieldMagic = sm;
      vis.statusMask = status;
    }

    for (const [id, vis] of this.visuals) {
      if (!alive.has(id)) {
        this.root.remove(vis.group);
        this.visuals.delete(id);
        this.maxHpCache.delete(id);
      }
    }
  }

  public update(
    dt: number,
    camera: THREE.Camera,
    extraShadows: Array<{ x: number; z: number; scale: number }>,
  ): void {
    const tInterp = Math.min(1, (performance.now() - this.lastSnapTime) / 100);
    const nowSec = performance.now() * 0.001;

    let shIdx = 0;
    let hpIdx = 0;

    // Tower blob shadows first
    for (const s of extraShadows) {
      if (shIdx >= MAX_SHADOWS) break;
      this.dummy.position.set(s.x, 0.08, s.z);
      this.dummy.rotation.set(-Math.PI / 2, 0, 0);
      this.dummy.scale.set(s.scale, s.scale, 1);
      this.dummy.updateMatrix();
      this.shadowMesh.setMatrixAt(shIdx++, this.dummy.matrix);
    }

    for (const vis of this.visuals.values()) {
      const prog = vis.prevProg + (vis.targetProg - vis.prevProg) * tInterp;
      const sample = sampleLaneGrid(vis.lane, prog);
      const w = gridToWorld(sample.gx, sample.gz);
      vis.wx = w.x;
      vis.wz = w.z;

      const isFrozen = (vis.statusMask & STATUS_FREEZE) !== 0;
      const isRam = (vis.statusMask & STATUS_RAM) !== 0;
      vis.group.position.set(w.x, 0.08, w.z);
      vis.group.rotation.y = sample.yaw;

      if (!isFrozen) {
        vis.bobPhase += dt * (vis.isBoss ? 5.5 : 10.5) * (isRam ? 1.8 : 1.0);
        vis.model.position.y = Math.abs(Math.sin(vis.bobPhase)) * (vis.isBoss ? 0.16 : 0.12);
      }

      if (vis.ufo) {
        const ang = nowSec * 1.9;
        vis.ufo.position.set(Math.cos(ang) * 1.8, 4.4 + Math.sin(nowSec * 3) * 0.2, Math.sin(ang) * 1.8);
        vis.ufo.rotation.y = -ang;
      }
      if (vis.physDome) {
        vis.physDome.visible = vis.shieldPhys > 0;
        if (vis.physDome.visible) vis.physDome.rotation.y += dt * 1.2;
      }
      if (vis.magicDome) {
        vis.magicDome.visible = vis.shieldMagic > 0;
        if (vis.magicDome.visible) vis.magicDome.rotation.y -= dt * 1.4;
      }

      // Enemy blob shadow
      if (shIdx < MAX_SHADOWS) {
        const shScale = vis.isBoss ? 2.4 : Math.max(0.7, vis.scale * 0.78);
        this.dummy.position.set(w.x, 0.09, w.z);
        this.dummy.rotation.set(-Math.PI / 2, 0, 0);
        this.dummy.scale.set(shScale, shScale, 1);
        this.dummy.updateMatrix();
        this.shadowMesh.setMatrixAt(shIdx++, this.dummy.matrix);
      }

      // Normal enemy HP bar (hidden when full HP)
      if (!vis.isBoss && vis.hp < vis.maxHp && hpIdx < MAX_HP_BARS) {
        const ratio = Math.max(0.02, Math.min(1, vis.hp / vis.maxHp));
        this.dummy.position.set(w.x, 1.35 * vis.scale * 0.8 + 0.35, w.z);
        this.dummy.quaternion.copy(camera.quaternion);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.hpBgMesh.setMatrixAt(hpIdx, this.dummy.matrix);

        this.dummy.scale.set(ratio, 1, 1);
        this.dummy.position.y += 0.0;
        this.dummy.translateX(-(1 - ratio) * 0.455);
        this.dummy.updateMatrix();
        this.hpFillMesh.setMatrixAt(hpIdx, this.dummy.matrix);
        hpIdx++;
      }
    }

    this.shadowMesh.count = shIdx;
    this.shadowMesh.instanceMatrix.needsUpdate = true;
    this.hpBgMesh.count = hpIdx;
    this.hpBgMesh.instanceMatrix.needsUpdate = true;
    this.hpFillMesh.count = hpIdx;
    this.hpFillMesh.instanceMatrix.needsUpdate = true;
  }
}
