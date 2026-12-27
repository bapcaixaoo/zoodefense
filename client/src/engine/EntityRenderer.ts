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

interface SwarmEnemy {
  id: number;
  typeIdx: number;
  lane: 0 | 1;
  prevProg: number;
  targetProg: number;
  hp: number;
  maxHp: number;
  statusMask: number;
  hitFlashTimer: number;
  bobPhase: number;
  scale: number;
  heightOffset: number;
  lateralOffset: number;
  wx: number;
  wz: number;
  dustTimer: number;
}

interface BossVisual {
  id: number;
  typeIdx: number;
  lane: 0 | 1;
  bossNum: 1 | 2 | 3 | 4;
  group: THREE.Group;
  model: THREE.Group;
  saw: THREE.Object3D | null;
  ufo: THREE.Group | null;
  haloRing: THREE.Mesh;
  physRings: THREE.Group;
  magicRings: THREE.Group;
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
  dustTimer: number;
}

const MAX_PER_SPECIES = 140;
const MAX_SHADOWS = 260;
const MAX_HP_BARS = 180;
const MAX_FROZEN = 110;

const COLOR_NORMAL = new THREE.Color(0xffffff);
const COLOR_FLASH = new THREE.Color(0xfffbe6);
const COLOR_FREEZE = new THREE.Color(0x7dd3fc);
const COLOR_BURN = new THREE.Color(0xfb923c);
const COLOR_SLOW = new THREE.Color(0xbae6fd);
const COLOR_BUFF = new THREE.Color(0xfde047);

export class EntityRenderer {
  private root = new THREE.Group();
  private assets: AssetManager;
  private swarm = new Map<number, SwarmEnemy>();
  private bosses = new Map<number, BossVisual>();
  private maxHpCache = new Map<number, number>();
  private aliveScratch = new Set<number>();
  private lastSnapTime = performance.now();
  private onDust?: (gx: number, gz: number) => void;
  private onDeath?: (gx: number, gz: number, isBoss: boolean) => void;

  // 8 InstancedMesh pools — 1 draw call per enemy species (ZERO clone/GC on spawn!)
  private speciesMeshes: Array<THREE.InstancedMesh | null> = new Array(8).fill(null);
  private speciesHeights: number[] = new Array(8).fill(0.9);
  private speciesCounts = new Int32Array(8);
  private initializedSpecies = false;

  private shadowMesh: THREE.InstancedMesh;
  private hpBgMesh: THREE.InstancedMesh;
  private hpFillMesh: THREE.InstancedMesh;
  private frozenIceMesh: THREE.InstancedMesh;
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

    // Blob shadow atlas texture (created ONCE)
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
      new THREE.PlaneGeometry(1.4, 1.4),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
      MAX_SHADOWS,
    );
    this.shadowMesh.frustumCulled = false;
    this.shadowMesh.count = 0;
    this.root.add(this.shadowMesh);

    this.hpBgMesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.76, 0.12),
      new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }),
      MAX_HP_BARS,
    );
    this.hpFillMesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.72, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }),
      MAX_HP_BARS,
    );
    this.hpBgMesh.frustumCulled = false;
    this.hpFillMesh.frustumCulled = false;
    this.hpBgMesh.count = 0;
    this.hpFillMesh.count = 0;
    this.root.add(this.hpBgMesh);
    this.root.add(this.hpFillMesh);

    // Faceted translucent cyan Ice Cage wrapping frozen enemies!
    this.frozenIceMesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.58, 0),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      MAX_FROZEN,
    );
    this.frozenIceMesh.frustumCulled = false;
    this.frozenIceMesh.count = 0;
    this.root.add(this.frozenIceMesh);
  }

  /**
   * Called once after AssetManager.preloadCore() completes so all 8 enemy species
   * are merged into single-draw-call InstancedMeshes!
   */
  public initSpeciesPools(): void {
    if (this.initializedSpecies) return;
    this.initializedSpecies = true;
    for (let typeIdx = 0; typeIdx < 8; typeIdx++) {
      const def = ENEMY_DEFS[typeIdx];
      const url = `/assets/models/cube-pets/${def.model}`;
      const merged = this.assets.getMergedEnemyAsset(url);
      if (!merged) continue;
      const im = new THREE.InstancedMesh(merged.geometry, merged.material, MAX_PER_SPECIES);
      im.frustumCulled = false;
      im.count = 0;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      // Pre-init color buffer so setColorAt never fails
      for (let i = 0; i < MAX_PER_SPECIES; i++) im.setColorAt(i, COLOR_NORMAL);
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      this.speciesMeshes[typeIdx] = im;
      this.speciesHeights[typeIdx] = Math.max(0.5, merged.size.y * def.scale);
      this.root.add(im);
    }
  }

  private getBossModelUrl(typeIdx: number): string {
    const def = ENEMY_DEFS[typeIdx] ?? ENEMY_DEFS[8];
    if (typeIdx === 10) return `/assets/models/holiday/${def.model}`;
    return `/assets/models/mini-characters/${def.model}`;
  }

  private normalizeAndGroundBoss(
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
    const size = new THREE.Vector3(2.2, 2.8, 2.0);
    const center = new THREE.Vector3(0, 1.4, 0);
    if (!finalBox.isEmpty()) {
      finalBox.getSize(size);
      finalBox.getCenter(center);
    }
    return { size, center };
  }

  private cloneBossMaterialsForFlash(obj: THREE.Object3D): THREE.MeshStandardMaterial[] {
    const cloned: THREE.MeshStandardMaterial[] = [];
    const seen = new Map<THREE.Material, THREE.MeshStandardMaterial>();
    obj.traverse((child) => {
      child.frustumCulled = false;
      child.visible = true;
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        const applyClone = (m: THREE.Material): THREE.Material => {
          if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            let cm = seen.get(m);
            if (!cm) {
              cm = (m as THREE.MeshStandardMaterial).clone();
              // Force 100% opaque visible material on every Boss mesh!
              cm.transparent = false;
              cm.opacity = 1;
              cm.alphaTest = 0;
              cm.depthWrite = true;
              cm.depthTest = true;
              cm.side = THREE.DoubleSide;
              seen.set(m, cm);
              cloned.push(cm);
            }
            return cm;
          }
          return m;
        };
        mesh.material = Array.isArray(mesh.material)
          ? mesh.material.map(applyClone)
          : applyClone(mesh.material);
      }
    });
    return cloned;
  }

  /**
   * Crisp orbiting thin glowing energy rings (Gold = Phys Shield, Purple = Magic Shield).
   * NEVER covers or clouds the Boss's human/locomotive 3D model!
   */
  private makeShieldRings(radius: number, centerY: number, color: number): THREE.Group {
    const g = new THREE.Group();
    g.position.y = centerY;

    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const ringA = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.085, 8, 36), mat);
    ringA.rotation.x = Math.PI * 0.42;
    ringA.rotation.y = 0.28;
    ringA.frustumCulled = false;
    g.add(ringA);

    const ringB = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.94, 0.065, 8, 36), mat);
    ringB.rotation.x = -Math.PI * 0.36;
    ringB.rotation.y = -0.35;
    ringB.frustumCulled = false;
    g.add(ringB);

    const waistRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.05, 0.075, 8, 36), mat);
    waistRing.rotation.x = Math.PI / 2;
    waistRing.position.y = -centerY * 0.35;
    waistRing.frustumCulled = false;
    g.add(waistRing);

    g.visible = false;
    return g;
  }

  private createBossVisual(id: number, typeIdx: number, lane: 0 | 1, prog01: number): BossVisual {
    const def = ENEMY_DEFS[typeIdx] ?? ENEMY_DEFS[8];
    const bossNum = (def.bossNum ?? 1) as 1 | 2 | 3 | 4;
    const group = new THREE.Group();
    const model = new THREE.Group();
    group.add(model);

    let saw: THREE.Object3D | null = null;
    let ufo: THREE.Group | null = null;
    let laserBeam: THREE.Mesh | null = null;
    let boundsSize = new THREE.Vector3(2.2, 2.8, 2.0);
    let clonedMats: THREE.MeshStandardMaterial[] = [];

    const url = this.getBossModelUrl(typeIdx);
    const meshClone = this.assets.getClone(url);
    if (meshClone) {
      // Boss 3 (train-locomotive.glb) front nose points along +X -> rotate -PI/2 to face +Z
      const rotY = bossNum === 3 ? -Math.PI / 2 : 0;
      const norm = this.normalizeAndGroundBoss(meshClone, def.scale, rotY);
      boundsSize = norm.size;
      model.add(meshClone);
      clonedMats = this.cloneBossMaterialsForFlash(meshClone);
    } else {
      console.error(`[EntityRenderer] CRITICAL: Boss ${bossNum} model missing at ${url}`);
    }

    // Dynamic Box3-fitted iconic weapons & accessories
    if (bossNum === 1) {
      const s = this.assets.getClone('/assets/models/platformer/saw.glb');
      if (s) {
        s.position.set(-boundsSize.x * 0.44, boundsSize.y * 0.46, boundsSize.z * 0.52);
        s.scale.setScalar(1.65);
        s.traverse((c) => (c.frustumCulled = false));
        model.add(s);
        saw = s;
      }
    } else if (bossNum === 2) {
      const gun = this.assets.getClone('/assets/models/blaster/blaster-m.glb');
      if (gun) {
        gun.position.set(-boundsSize.x * 0.43, boundsSize.y * 0.48, boundsSize.z * 0.48);
        gun.rotation.y = Math.PI;
        gun.scale.setScalar(2.05);
        gun.traverse((c) => (c.frustumCulled = false));
        model.add(gun);
      }
      const scope = this.assets.getClone('/assets/models/blaster/scope-large-a.glb');
      if (scope) {
        scope.position.set(-boundsSize.x * 0.43, boundsSize.y * 0.62, boundsSize.z * 0.48);
        scope.rotation.y = Math.PI;
        scope.scale.setScalar(1.7);
        scope.traverse((c) => (c.frustumCulled = false));
        model.add(scope);
      }
    } else if (bossNum === 3) {
      const s = this.assets.getClone('/assets/models/platformer/saw.glb');
      if (s) {
        s.position.set(0, boundsSize.y * 0.34, boundsSize.z * 0.56);
        s.rotation.x = Math.PI / 2;
        s.scale.setScalar(1.85);
        s.traverse((c) => (c.frustumCulled = false));
        model.add(s);
        saw = s;
      }
    } else if (bossNum === 4) {
      const cannon = this.assets.getClone('/assets/models/tower-defense/weapon-cannon.glb');
      if (cannon) {
        cannon.position.set(-boundsSize.x * 0.44, boundsSize.y * 0.72, boundsSize.z * 0.3);
        cannon.scale.setScalar(1.6);
        cannon.traverse((c) => (c.frustumCulled = false));
        model.add(cannon);
      }
      const br = this.assets.getClone('/assets/models/blaster/blaster-r.glb');
      if (br) {
        br.position.set(boundsSize.x * 0.48, boundsSize.y * 0.5, boundsSize.z * 0.42);
        br.rotation.y = Math.PI;
        br.scale.setScalar(2.15);
        br.traverse((c) => (c.frustumCulled = false));
        model.add(br);
      }
      ufo = this.assets.getClone('/assets/models/tower-defense/enemy-ufo-d.glb');
      if (ufo) {
        ufo.scale.setScalar(1.6);
        ufo.position.set(2.2, boundsSize.y + 1.25, 0);
        ufo.traverse((c) => (c.frustumCulled = false));
        group.add(ufo);

        laserBeam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.22, 3.6, 8),
          new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        laserBeam.position.set(0, -1.8, 0);
        laserBeam.frustumCulled = false;
        laserBeam.visible = false;
        ufo.add(laserBeam);
      }
    }

    // Crisp flat glowing ground halo ring beneath Boss feet (never obscures body!)
    const haloColor = bossNum === 4 ? 0xa855f7 : bossNum === 3 ? 0xf97316 : 0xf43f5e;
    const baseR = Math.max(boundsSize.x, boundsSize.z) * 0.72 + 0.5;
    const haloRing = new THREE.Mesh(
      new THREE.RingGeometry(baseR, baseR + 0.34, 32),
      new THREE.MeshBasicMaterial({
        color: haloColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    haloRing.rotation.x = -Math.PI / 2;
    haloRing.position.y = 0.14;
    haloRing.frustumCulled = false;
    group.add(haloRing);

    // Thin orbiting energy shield rings (NO opaque/cloudy sphere obscuring the model!)
    const ringR = Math.max(boundsSize.x, boundsSize.z) * 0.68 + 0.45;
    const ringY = boundsSize.y * 0.54;
    const physRings = this.makeShieldRings(ringR, ringY, 0xfacc15);
    const magicRings = this.makeShieldRings(ringR + 0.32, ringY, 0xa855f7);
    group.add(physRings);
    group.add(magicRings);

    const pos = sampleLaneGrid(lane, prog01);
    const w = gridToWorld(pos.gx, pos.gz);
    group.position.set(w.x, 0.08, w.z);
    group.rotation.y = pos.yaw;
    this.root.add(group);

    return {
      id,
      typeIdx,
      lane,
      bossNum,
      group,
      model,
      saw,
      ufo,
      haloRing,
      physRings,
      magicRings,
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
      bobPhase: 0,
      heightOffset: boundsSize.y,
      wx: w.x,
      wz: w.z,
      dustTimer: 0.25,
    };
  }

  public applySnapshot(enemies: EnemyTuple[]): void {
    this.lastSnapTime = performance.now();
    this.aliveScratch.clear();
    this.lastBossPos = null;

    for (let i = 0; i < enemies.length; i++) {
      const [id, typeIdx, lane, prog10k, hp, sp, sm, status] = enemies[i];
      this.aliveScratch.add(id);
      const prog01 = prog10k * 0.0001;
      const prevMax = this.maxHpCache.get(id) ?? hp;
      if (hp > prevMax) this.maxHpCache.set(id, hp);
      const maxHp = Math.max(1, this.maxHpCache.get(id) ?? hp);

      if (typeIdx >= 8) {
        let vis = this.bosses.get(id);
        if (!vis) {
          vis = this.createBossVisual(id, typeIdx, lane, prog01);
          this.bosses.set(id, vis);
          vis.hp = hp;
        } else if (hp < vis.hp) {
          vis.hitFlashTimer = 0.08;
        }
        vis.prevProg = vis.targetProg;
        vis.targetProg = prog01;
        vis.hp = hp;
        vis.maxHp = maxHp;
        vis.shieldPhys = sp;
        vis.shieldMagic = sm;
        vis.statusMask = status;
        this.lastBossPos = { x: vis.wx, z: vis.wz };
      } else {
        let se = this.swarm.get(id);
        if (!se) {
          const def = ENEMY_DEFS[typeIdx] ?? ENEMY_DEFS[0];
          se = {
            id,
            typeIdx,
            lane,
            prevProg: prog01,
            targetProg: prog01,
            hp,
            maxHp,
            statusMask: status,
            hitFlashTimer: 0,
            bobPhase: (id * 1.7) % (Math.PI * 2),
            scale: def.scale,
            heightOffset: this.speciesHeights[typeIdx] ?? 0.9,
            lateralOffset: ((id % 5) - 2) * 0.34,
            wx: 0,
            wz: 0,
            dustTimer: 0.4 + (id % 5) * 0.12,
          };
          this.swarm.set(id, se);
        } else {
          if (hp < se.hp) se.hitFlashTimer = 0.08;
          se.prevProg = se.targetProg;
          se.targetProg = prog01;
          se.hp = hp;
          se.maxHp = maxHp;
          se.statusMask = status;
        }
      }
    }

    for (const [id, se] of this.swarm) {
      if (!this.aliveScratch.has(id)) {
        if (se.targetProg < 0.99 && this.onDeath) {
          const sample = sampleLaneGrid(se.lane, se.targetProg);
          this.onDeath(sample.gx, sample.gz, false);
        }
        this.swarm.delete(id);
        this.maxHpCache.delete(id);
      }
    }

    for (const [id, vis] of this.bosses) {
      if (!this.aliveScratch.has(id)) {
        if (vis.targetProg < 0.99 && this.onDeath) {
          const sample = sampleLaneGrid(vis.lane, vis.targetProg);
          this.onDeath(sample.gx, sample.gz, true);
        }
        for (const m of vis.clonedMats) m.dispose();
        this.root.remove(vis.group);
        this.bosses.delete(id);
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
    const tInterp = Math.min(1, (performance.now() - this.lastSnapTime) * 0.01);
    const nowSec = performance.now() * 0.001;

    this.speciesCounts.fill(0);
    let shIdx = 0;
    let hpIdx = 0;
    let iceIdx = 0;

    // Tower blob shadows
    for (let i = 0; i < extraShadows.length && shIdx < MAX_SHADOWS; i++) {
      const s = extraShadows[i];
      this.dummy.position.set(s.x, 0.085, s.z);
      this.dummy.rotation.set(-Math.PI / 2, 0, 0);
      this.dummy.scale.set(s.scale, s.scale, 1);
      this.dummy.updateMatrix();
      this.shadowMesh.setMatrixAt(shIdx++, this.dummy.matrix);
    }

    // 1. Update ALL normal enemies via 8 single-draw-call InstancedMeshes (ZERO allocation!)
    for (const se of this.swarm.values()) {
      const mesh = this.speciesMeshes[se.typeIdx];
      if (!mesh) continue;
      const idx = this.speciesCounts[se.typeIdx];
      if (idx >= MAX_PER_SPECIES) continue;

      const prog = se.prevProg + (se.targetProg - se.prevProg) * tInterp;
      const sample = sampleLaneGrid(se.lane, prog);
      const w = gridToWorld(sample.gx, sample.gz);
      // Slight lateral swarm spread perpendicular to travel yaw
      const cosY = Math.cos(sample.yaw);
      const sinY = Math.sin(sample.yaw);
      const wx = w.x + cosY * se.lateralOffset;
      const wz = w.z - sinY * se.lateralOffset;
      se.wx = wx;
      se.wz = wz;

      const isFrozen = (se.statusMask & STATUS_FREEZE) !== 0;
      const isSlow = (se.statusMask & STATUS_SLOW) !== 0;
      const isBurn = (se.statusMask & (STATUS_BURN | STATUS_SPICY)) !== 0;
      const isBuff = (se.statusMask & STATUS_LION_BUFF) !== 0;

      let hopY = 0;
      let waddleZ = 0;
      if (!isFrozen) {
        se.bobPhase += dt * 11.0;
        hopY = Math.abs(Math.sin(se.bobPhase)) * 0.09;
        waddleZ = Math.sin(se.bobPhase * 0.5) * 0.09;
        if (!ultraLight && this.onDust) {
          se.dustTimer -= dt;
          if (se.dustTimer <= 0) {
            se.dustTimer = 0.85;
            this.onDust(sample.gx, sample.gz);
          }
        }
      }

      this.dummy.position.set(wx, 0.08 + hopY, wz);
      this.dummy.rotation.set(0, sample.yaw, waddleZ);
      this.dummy.scale.setScalar(se.scale);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(idx, this.dummy.matrix);

      if (se.hitFlashTimer > 0) {
        se.hitFlashTimer = Math.max(0, se.hitFlashTimer - dt);
        mesh.setColorAt(idx, COLOR_FLASH);
      } else if (isFrozen) {
        mesh.setColorAt(idx, COLOR_FREEZE);
      } else if (isBurn) {
        mesh.setColorAt(idx, COLOR_BURN);
      } else if (isSlow) {
        mesh.setColorAt(idx, COLOR_SLOW);
      } else if (isBuff) {
        mesh.setColorAt(idx, COLOR_BUFF);
      } else {
        mesh.setColorAt(idx, COLOR_NORMAL);
      }
      this.speciesCounts[se.typeIdx] = idx + 1;

      if (isFrozen && iceIdx < MAX_FROZEN) {
        this.dummy.position.set(wx, 0.08 + se.heightOffset * 0.52, wz);
        this.dummy.rotation.set(0.25, se.id * 0.8, 0.15);
        const iceSc = Math.max(0.75, se.scale * 1.45);
        this.dummy.scale.set(iceSc, iceSc * 1.15, iceSc);
        this.dummy.updateMatrix();
        this.frozenIceMesh.setMatrixAt(iceIdx++, this.dummy.matrix);
      }

      if (shIdx < MAX_SHADOWS) {
        const shSc = Math.max(0.48, se.scale * 0.85);
        this.dummy.position.set(wx, 0.09, wz);
        this.dummy.rotation.set(-Math.PI / 2, 0, 0);
        this.dummy.scale.set(shSc, shSc, 1);
        this.dummy.updateMatrix();
        this.shadowMesh.setMatrixAt(shIdx++, this.dummy.matrix);
      }

      if (se.hp < se.maxHp && hpIdx < MAX_HP_BARS) {
        const ratio = Math.max(0.03, Math.min(1, se.hp / se.maxHp));
        this.dummy.position.set(wx, se.heightOffset + 0.36, wz);
        this.dummy.quaternion.copy(camera.quaternion);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.hpBgMesh.setMatrixAt(hpIdx, this.dummy.matrix);

        this.dummy.scale.set(ratio, 1, 1);
        this.dummy.translateX(-(1 - ratio) * 0.36);
        this.dummy.updateMatrix();
        this.hpFillMesh.setMatrixAt(hpIdx, this.dummy.matrix);
        hpIdx++;
      }
    }

    for (let t = 0; t < 8; t++) {
      const m = this.speciesMeshes[t];
      if (!m) continue;
      m.count = this.speciesCounts[t];
      if (m.count > 0) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    }

    // 2. Update 4 imposing opaque Bosses
    for (const vis of this.bosses.values()) {
      const prog = vis.prevProg + (vis.targetProg - vis.prevProg) * tInterp;
      const sample = sampleLaneGrid(vis.lane, prog);
      const w = gridToWorld(sample.gx, sample.gz);
      vis.wx = w.x;
      vis.wz = w.z;

      const isFrozen = (vis.statusMask & STATUS_FREEZE) !== 0;
      const isSlow = (vis.statusMask & STATUS_SLOW) !== 0;
      const isBurn = (vis.statusMask & (STATUS_BURN | STATUS_SPICY)) !== 0;
      const isRam = (vis.statusMask & STATUS_RAM) !== 0;

      vis.group.position.set(w.x, 0.08, w.z);
      vis.group.rotation.y = sample.yaw;

      const rate = 5.0 * (isRam ? 1.8 : 1.0);
      vis.bobPhase += dt * rate;
      vis.model.position.y = Math.abs(Math.sin(vis.bobPhase)) * 0.16;

      if (!ultraLight && this.onDust) {
        vis.dustTimer -= dt;
        if (vis.dustTimer <= 0) {
          vis.dustTimer = 0.25;
          this.onDust(sample.gx, sample.gz);
        }
      }

      if (vis.hitFlashTimer > 0) {
        vis.hitFlashTimer = Math.max(0, vis.hitFlashTimer - dt);
        for (const m of vis.clonedMats) {
          m.emissive.setHex(0xffffff);
          m.emissiveIntensity = 0.65;
        }
      } else if (isFrozen) {
        for (const m of vis.clonedMats) {
          m.emissive.setHex(0x38bdf8);
          m.emissiveIntensity = 0.35;
        }
      } else if (isBurn) {
        for (const m of vis.clonedMats) {
          m.emissive.setHex(0xf97316);
          m.emissiveIntensity = 0.24;
        }
      } else if (isSlow) {
        for (const m of vis.clonedMats) {
          m.emissive.setHex(0x7dd3fc);
          m.emissiveIntensity = 0.14;
        }
      } else {
        for (const m of vis.clonedMats) {
          m.emissiveIntensity = 0;
        }
      }

      if (vis.saw) {
        if (vis.bossNum === 3) vis.saw.rotation.y += dt * (isRam ? 16 : 8.5);
        else vis.saw.rotation.z += dt * 9.5;
      }

      if (vis.ufo) {
        const ang = nowSec * 1.9;
        vis.ufo.position.set(
          Math.cos(ang) * 2.15,
          vis.heightOffset + 1.25 + Math.sin(nowSec * 3.2) * 0.22,
          Math.sin(ang) * 2.15,
        );
        vis.ufo.rotation.y = -ang;
        if (vis.laserBeam) {
          vis.laserBeam.visible = Math.sin(nowSec * 1.4) > 0.72;
        }
      }

      const pulse = 0.96 + Math.sin(nowSec * 4.5) * 0.06;
      vis.haloRing.scale.set(pulse, pulse, 1);

      vis.physRings.visible = vis.shieldPhys > 0;
      if (vis.physRings.visible) vis.physRings.rotation.y += dt * 1.6;
      vis.magicRings.visible = vis.shieldMagic > 0;
      if (vis.magicRings.visible) vis.magicRings.rotation.y -= dt * 1.8;

      if (shIdx < MAX_SHADOWS) {
        this.dummy.position.set(w.x, 0.09, w.z);
        this.dummy.rotation.set(-Math.PI / 2, 0, 0);
        this.dummy.scale.set(3.4, 3.4, 1);
        this.dummy.updateMatrix();
        this.shadowMesh.setMatrixAt(shIdx++, this.dummy.matrix);
      }
    }

    this.shadowMesh.count = shIdx;
    this.shadowMesh.instanceMatrix.needsUpdate = true;
    this.hpBgMesh.count = hpIdx;
    this.hpBgMesh.instanceMatrix.needsUpdate = true;
    this.hpFillMesh.count = hpIdx;
    this.hpFillMesh.instanceMatrix.needsUpdate = true;
    this.frozenIceMesh.count = iceIdx;
    this.frozenIceMesh.instanceMatrix.needsUpdate = true;
  }
}
