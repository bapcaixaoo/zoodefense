import * as THREE from 'three';
import {
  ENEMY_DEFS,
  STATUS_BURN,
  STATUS_FREEZE,
  STATUS_LION_BUFF,
  STATUS_RAM,
  STATUS_SLOW,
  STATUS_SPICY,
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
  bossNum?: 1 | 2 | 3 | 4;
  group: THREE.Group;
  model: THREE.Group;
  saw: THREE.Object3D | null;
  ufo: THREE.Group | null;
  halo: THREE.Sprite | null;
  physDome: THREE.Group | null;
  magicDome: THREE.Group | null;
  laserBeam: THREE.Mesh | null;
  clonedMats: THREE.MeshStandardMaterial[];
  prevProg: number;
  targetProg: number;
  hp: number;
  maxHp: number;
  shieldPhys: number;
  shieldMagic: number;
  statusMask: number;
  hitFlashTimer: number;
  bobPhase: number;
  heightOffset: number;
  wx: number;
  wz: number;
  scale: number;
  dustTimer: number;
}

const MAX_SHADOWS = 180;
const MAX_HP_BARS = 140;

export class EntityRenderer {
  private root = new THREE.Group();
  private assets: AssetManager;
  private visuals = new Map<number, EnemyVisual>();
  private maxHpCache = new Map<number, number>();
  private lastSnapTime = performance.now();
  private onDust?: (gx: number, gz: number) => void;
  private onDeath?: (gx: number, gz: number, isBoss: boolean) => void;

  private shadowMesh: THREE.InstancedMesh;
  private hpBgMesh: THREE.InstancedMesh;
  private hpFillMesh: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();
  private lastBossPos: { x: number; z: number } | null = null;

  constructor(
    scene: THREE.Scene,
    assets: AssetManager,
    callbacks?: {
      onDust?: (gx: number, gz: number) => void;
      onDeath?: (gx: number, gz: number, isBoss: boolean) => void;
    },
  ) {
    this.assets = assets;
    this.onDust = callbacks?.onDust;
    this.onDeath = callbacks?.onDeath;
    scene.add(this.root);

    const sc = document.createElement('canvas');
    sc.width = 64;
    sc.height = 64;
    const ctx = sc.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(15,23,42,0.52)');
    grad.addColorStop(1, 'rgba(15,23,42,0)');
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

  /**
   * Scales, rotates, grounds (min.y === 0), and centers X/Z using real Box3 bounds
   * so EVERY enemy and ALL 4 Bosses stand flush on the road and face +Z cleanly.
   */
  private normalizeAndGround(
    obj: THREE.Object3D,
    scale: number,
    rotY = 0,
  ): { size: THREE.Vector3; center: THREE.Vector3 } {
    obj.position.set(0, 0, 0);
    obj.rotation.set(0, rotY, 0);
    obj.scale.setScalar(scale);
    obj.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(obj);
    if (!box.isEmpty()) {
      const center = new THREE.Vector3();
      box.getCenter(center);
      obj.position.x -= center.x;
      obj.position.z -= center.z;
      obj.position.y -= box.min.y;
      obj.updateMatrixWorld(true);
    }

    const finalBox = new THREE.Box3().setFromObject(obj);
    const size = new THREE.Vector3(1, 1, 1);
    const center = new THREE.Vector3(0, 0.5, 0);
    if (!finalBox.isEmpty()) {
      finalBox.getSize(size);
      finalBox.getCenter(center);
    }
    return { size, center };
  }

  private cloneMaterialsForFlash(obj: THREE.Object3D, disableCulling: boolean): THREE.MeshStandardMaterial[] {
    const cloned: THREE.MeshStandardMaterial[] = [];
    const seen = new Map<THREE.Material, THREE.MeshStandardMaterial>();
    obj.traverse((child) => {
      if (disableCulling) {
        child.frustumCulled = false;
      }
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => {
            if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
              let cm = seen.get(m);
              if (!cm) {
                cm = (m as THREE.MeshStandardMaterial).clone();
                seen.set(m, cm);
                cloned.push(cm);
              }
              return cm;
            }
            return m;
          });
        } else if (mesh.material && (mesh.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          let cm = seen.get(mesh.material);
          if (!cm) {
            cm = (mesh.material as THREE.MeshStandardMaterial).clone();
            seen.set(mesh.material, cm);
            cloned.push(cm);
          }
          mesh.material = cm;
        }
      }
    });
    return cloned;
  }

  private makeShieldDome(radius: number, centerY: number, color: number): THREE.Group {
    const g = new THREE.Group();
    g.position.y = centerY;

    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 18, 12),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    shell.frustumCulled = false;
    g.add(shell);

    const wire = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.02, 14, 10),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.28,
        wireframe: true,
        depthWrite: false,
      }),
    );
    wire.frustumCulled = false;
    g.add(wire);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.03, 0.08, 8, 32),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.frustumCulled = false;
    g.add(ring);

    g.visible = false;
    return g;
  }

  private createVisual(id: number, typeIdx: number, lane: 0 | 1, prog01: number): EnemyVisual {
    const def = ENEMY_DEFS[typeIdx] ?? ENEMY_DEFS[0];
    const group = new THREE.Group();
    const model = new THREE.Group();
    group.add(model);

    let saw: THREE.Object3D | null = null;
    let ufo: THREE.Group | null = null;
    let halo: THREE.Sprite | null = null;
    let physDome: THREE.Group | null = null;
    let magicDome: THREE.Group | null = null;
    let laserBeam: THREE.Mesh | null = null;
    let boundsSize = new THREE.Vector3(1.0, 1.0, 1.0);
    let clonedMats: THREE.MeshStandardMaterial[] = [];

    const meshClone = this.assets.getClone(this.getModelUrl(typeIdx));
    if (meshClone) {
      // Boss 3 (train-locomotive.glb) has its front nose along +X -> rotate -PI/2 so nose faces +Z!
      const rotY = def.bossNum === 3 ? -Math.PI / 2 : 0;
      const bossScale =
        def.bossNum === 1
          ? 3.0
          : def.bossNum === 2
            ? 3.2
            : def.bossNum === 3
              ? 4.6
              : def.bossNum === 4
                ? 3.6
                : def.scale;
      const norm = this.normalizeAndGround(meshClone, bossScale, rotY);
      boundsSize = norm.size;
      model.add(meshClone);
      clonedMats = this.cloneMaterialsForFlash(meshClone, def.isBoss);
    } else {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.9 * def.scale, 0.9 * def.scale, 0.9 * def.scale),
        new THREE.MeshStandardMaterial({ color: def.isBoss ? 0xdc2626 : 0x7c2d12, roughness: 0.7 }),
      );
      box.position.y = 0.45 * def.scale;
      model.add(box);
      clonedMats = [box.material as THREE.MeshStandardMaterial];
      boundsSize.setScalar(0.9 * def.scale);
    }

    if (def.isBoss) {
      // Assemble exact accessories fitted dynamically to each Boss's real Box3 size
      if (def.bossNum === 1) {
        const s = this.assets.getClone('/assets/models/platformer/saw.glb');
        if (s) {
          s.position.set(-boundsSize.x * 0.44, boundsSize.y * 0.46, boundsSize.z * 0.52);
          s.scale.setScalar(1.45);
          s.traverse((c) => (c.frustumCulled = false));
          model.add(s);
          saw = s;
        }
      } else if (def.bossNum === 2) {
        const gun = this.assets.getClone('/assets/models/blaster/blaster-m.glb');
        if (gun) {
          gun.position.set(-boundsSize.x * 0.43, boundsSize.y * 0.48, boundsSize.z * 0.48);
          gun.rotation.y = Math.PI; // barrel faces +Z
          gun.scale.setScalar(1.9);
          gun.traverse((c) => (c.frustumCulled = false));
          model.add(gun);
        }
        const scope = this.assets.getClone('/assets/models/blaster/scope-large-a.glb');
        if (scope) {
          scope.position.set(-boundsSize.x * 0.43, boundsSize.y * 0.62, boundsSize.z * 0.48);
          scope.rotation.y = Math.PI;
          scope.scale.setScalar(1.55);
          scope.traverse((c) => (c.frustumCulled = false));
          model.add(scope);
        }
      } else if (def.bossNum === 3) {
        const s = this.assets.getClone('/assets/models/platformer/saw.glb');
        if (s) {
          s.position.set(0, boundsSize.y * 0.34, boundsSize.z * 0.54);
          s.rotation.x = Math.PI / 2;
          s.scale.setScalar(1.65);
          s.traverse((c) => (c.frustumCulled = false));
          model.add(s);
          saw = s;
        }
      } else if (def.bossNum === 4) {
        const cannon = this.assets.getClone('/assets/models/tower-defense/weapon-cannon.glb');
        if (cannon) {
          cannon.position.set(-boundsSize.x * 0.44, boundsSize.y * 0.72, boundsSize.z * 0.3);
          cannon.scale.setScalar(1.45);
          cannon.traverse((c) => (c.frustumCulled = false));
          model.add(cannon);
        }
        const br = this.assets.getClone('/assets/models/blaster/blaster-r.glb');
        if (br) {
          br.position.set(boundsSize.x * 0.48, boundsSize.y * 0.5, boundsSize.z * 0.42);
          br.rotation.y = Math.PI;
          br.scale.setScalar(2.0);
          br.traverse((c) => (c.frustumCulled = false));
          model.add(br);
        }
        ufo = this.assets.getClone('/assets/models/tower-defense/enemy-ufo-d.glb');
        if (ufo) {
          ufo.scale.setScalar(1.45);
          ufo.position.set(1.9, boundsSize.y + 1.15, 0);
          ufo.traverse((c) => (c.frustumCulled = false));
          group.add(ufo);

          // Drone freeze laser indicator beam
          laserBeam = new THREE.Mesh(
            new THREE.CylinderGeometry(0.05, 0.14, 3.2, 8),
            new THREE.MeshBasicMaterial({
              color: 0x38bdf8,
              transparent: true,
              opacity: 0.65,
              depthWrite: false,
            }),
          );
          laserBeam.position.set(0, -1.6, 0);
          laserBeam.frustumCulled = false;
          laserBeam.visible = false;
          ufo.add(laserBeam);
        }
      }

      halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.assets.getParticleTexture('magic_04.png'),
          transparent: true,
          color: def.bossNum === 4 ? 0xa855f7 : def.bossNum === 3 ? 0xf97316 : 0xf43f5e,
          opacity: 0.78,
          depthWrite: false,
        }),
      );
      halo.position.y = 0.22;
      const haloSize = Math.max(boundsSize.x, boundsSize.z) * 1.9 + 1.2;
      halo.scale.set(haloSize, haloSize, 1);
      halo.frustumCulled = false;
      group.add(halo);

      // Dynamic Box3-fitted Gold Physical & Purple Magic Shield Domes
      const domeR = Math.max(boundsSize.x, boundsSize.y, boundsSize.z) * 0.62 + 0.3;
      const domeY = boundsSize.y * 0.52;
      physDome = this.makeShieldDome(domeR, domeY, 0xfacc15);
      magicDome = this.makeShieldDome(domeR + 0.26, domeY, 0xa855f7);
      group.add(physDome);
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
      bossNum: def.bossNum,
      group,
      model,
      saw,
      ufo,
      halo,
      physDome,
      magicDome,
      laserBeam,
      clonedMats,
      prevProg: prog01,
      targetProg: prog01,
      hp: def.baseHp,
      maxHp: def.baseHp,
      shieldPhys: 0,
      shieldMagic: 0,
      statusMask: 0,
      hitFlashTimer: 0,
      bobPhase: Math.random() * Math.PI * 2,
      heightOffset: boundsSize.y,
      wx: w.x,
      wz: w.z,
      scale: def.scale,
      dustTimer: Math.random() * 0.4,
    };
  }

  public applySnapshot(enemies: EnemyTuple[]): void {
    this.lastSnapTime = performance.now();
    const alive = new Set<number>();
    this.lastBossPos = null;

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
        vis.hp = hp;
      } else if (hp < vis.hp) {
        vis.hitFlashTimer = 0.08; // crisp 80ms white flash on hit!
      }
      vis.prevProg = vis.targetProg;
      vis.targetProg = prog01;
      vis.hp = hp;
      vis.maxHp = maxHp;
      vis.shieldPhys = sp;
      vis.shieldMagic = sm;
      vis.statusMask = status;
      if (vis.isBoss) {
        this.lastBossPos = { x: vis.wx, z: vis.wz };
      }
    }

    for (const [id, vis] of this.visuals) {
      if (!alive.has(id)) {
        const sample = sampleLaneGrid(vis.lane, vis.targetProg);
        if (vis.targetProg < 0.99) {
          this.onDeath?.(sample.gx, sample.gz, vis.isBoss);
        }
        for (const m of vis.clonedMats) m.dispose();
        this.root.remove(vis.group);
        this.visuals.delete(id);
        this.maxHpCache.delete(id);
      }
    }
  }

  public getBossWorldPos(): { x: number; z: number } | null {
    return this.lastBossPos;
  }

  public update(
    dt: number,
    camera: THREE.Camera,
    extraShadows: Array<{ x: number; z: number; scale: number }>,
    ultraLight = false,
  ): void {
    const tInterp = Math.min(1, (performance.now() - this.lastSnapTime) / 100);
    const nowSec = performance.now() * 0.001;

    let shIdx = 0;
    let hpIdx = 0;

    for (const s of extraShadows) {
      if (shIdx >= MAX_SHADOWS) break;
      this.dummy.position.set(s.x, 0.085, s.z);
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
      const isSlow = (vis.statusMask & STATUS_SLOW) !== 0;
      const isBurn = (vis.statusMask & (STATUS_BURN | STATUS_SPICY)) !== 0;
      const isBuff = (vis.statusMask & STATUS_LION_BUFF) !== 0;
      const isRam = (vis.statusMask & STATUS_RAM) !== 0;

      vis.group.position.set(w.x, 0.08, w.z);
      vis.group.rotation.y = sample.yaw;

      if (!isFrozen) {
        const rate = (vis.isBoss ? 5.2 : 10.5) * (isRam ? 1.8 : 1.0);
        vis.bobPhase += dt * rate;
        vis.model.position.y = Math.abs(Math.sin(vis.bobPhase)) * (vis.isBoss ? 0.14 : 0.11);
        if (!vis.isBoss) {
          vis.model.rotation.z = Math.sin(vis.bobPhase * 0.5) * 0.08;
        }
        if (!ultraLight && this.onDust) {
          vis.dustTimer -= dt;
          if (vis.dustTimer <= 0) {
            vis.dustTimer = vis.isBoss ? 0.25 : 0.65;
            this.onDust(sample.gx, sample.gz);
          }
        }
      }

      // Hit flash + status tint via cloned lightweight emissive
      if (vis.hitFlashTimer > 0) {
        vis.hitFlashTimer = Math.max(0, vis.hitFlashTimer - dt);
        for (const m of vis.clonedMats) {
          m.emissive.setHex(0xffffff);
          m.emissiveIntensity = 0.68;
        }
      } else if (isFrozen) {
        for (const m of vis.clonedMats) {
          m.emissive.setHex(0x38bdf8);
          m.emissiveIntensity = 0.42;
        }
      } else if (isBurn) {
        for (const m of vis.clonedMats) {
          m.emissive.setHex(0xf97316);
          m.emissiveIntensity = 0.28;
        }
      } else if (isSlow) {
        for (const m of vis.clonedMats) {
          m.emissive.setHex(0x7dd3fc);
          m.emissiveIntensity = 0.16;
        }
      } else if (isBuff) {
        for (const m of vis.clonedMats) {
          m.emissive.setHex(0xfacc15);
          m.emissiveIntensity = 0.22;
        }
      } else {
        for (const m of vis.clonedMats) {
          m.emissiveIntensity = 0;
        }
      }

      if (vis.saw) {
        if (vis.bossNum === 3) vis.saw.rotation.y += dt * (isRam ? 14 : 7.5);
        else vis.saw.rotation.z += dt * 8.5;
      }

      if (vis.ufo) {
        const ang = nowSec * 1.9;
        vis.ufo.position.set(
          Math.cos(ang) * 1.95,
          vis.heightOffset + 1.15 + Math.sin(nowSec * 3.2) * 0.22,
          Math.sin(ang) * 1.95,
        );
        vis.ufo.rotation.y = -ang;
        if (vis.laserBeam) {
          vis.laserBeam.visible = Math.sin(nowSec * 1.4) > 0.72;
        }
      }

      if (vis.halo) {
        vis.halo.material.rotation += dt * 0.85;
      }

      if (vis.physDome) {
        vis.physDome.visible = vis.shieldPhys > 0;
        if (vis.physDome.visible) vis.physDome.rotation.y += dt * 1.3;
      }
      if (vis.magicDome) {
        vis.magicDome.visible = vis.shieldMagic > 0;
        if (vis.magicDome.visible) vis.magicDome.rotation.y -= dt * 1.5;
      }

      if (shIdx < MAX_SHADOWS) {
        const shScale = vis.isBoss ? 2.8 : Math.max(0.75, vis.scale * 0.82);
        this.dummy.position.set(w.x, 0.09, w.z);
        this.dummy.rotation.set(-Math.PI / 2, 0, 0);
        this.dummy.scale.set(shScale, shScale, 1);
        this.dummy.updateMatrix();
        this.shadowMesh.setMatrixAt(shIdx++, this.dummy.matrix);
      }

      if (!vis.isBoss && vis.hp < vis.maxHp && hpIdx < MAX_HP_BARS) {
        const ratio = Math.max(0.02, Math.min(1, vis.hp / vis.maxHp));
        this.dummy.position.set(w.x, vis.heightOffset + 0.42, w.z);
        this.dummy.quaternion.copy(camera.quaternion);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.hpBgMesh.setMatrixAt(hpIdx, this.dummy.matrix);

        this.dummy.scale.set(ratio, 1, 1);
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
