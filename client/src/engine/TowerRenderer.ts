import * as THREE from 'three';
import {
  BUILD_SLOTS,
  RALLY_RADIUS,
  SYNERGY_DEFS,
  SYNERGY_RADIUS,
  TOWER_DEFS,
  TOWER_MOD_DEFS,
  getAllRoadCells,
  getTowerBranch,
  getTowerTier,
  gridDist,
  gridToWorld,
  matchSynergyPair,
  type MeleeTuple,
  type SynergyLink,
  type TowerLevel,
  type TowerLockTuple,
  type TowerNetState,
  type TowerType,
} from '@zoo/shared';
import type { AssetManager } from './AssetManager';

interface TowerVisual {
  key: string;
  slotIdx: number;
  group: THREE.Group;
  turret: THREE.Group;
  floater: THREE.Object3D | null;
  satellites: THREE.Group | null;
  crown: THREE.Object3D | null;
  apexRing: THREE.Mesh | null;
  goldHalo: THREE.Mesh | null;
  modOrb: THREE.Mesh | null;
  buffRing: THREE.Mesh;
  ocSprite: THREE.Sprite | null;
  flag: THREE.Group | null;
  lockSprite: THREE.Sprite;
  lockExcl: THREE.Sprite;
  type: TowerType;
  targetYaw: number;
  recoil: number;
  baseTurretY: number;
}

interface SynergyVisual {
  beam: THREE.Mesh;
  bead: THREE.Mesh;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  phase: number;
}

interface MeleeVisual {
  group: THREE.Group;
  unitKind: 0 | 1;
  hpBg: THREE.Mesh;
  hpFill: THREE.Mesh;
  targetX: number;
  targetZ: number;
}

const MAX_PREVIEW_BEAMS = 8;

export class TowerRenderer {
  private root = new THREE.Group();
  private synergyGroup = new THREE.Group();
  private previewGroup = new THREE.Group();
  private rallyHighlightGroup = new THREE.Group();
  private meleeGroup = new THREE.Group();

  private towers = new Map<number, TowerVisual>();
  private synergyVisuals: SynergyVisual[] = [];
  private meleeVisuals = new Map<number, MeleeVisual>();
  private assets: AssetManager;
  private rangeCircle: THREE.Mesh;
  private rangeMat: THREE.MeshBasicMaterial;
  private ghostMesh: THREE.Group | null = null;
  private ghostKey = '';
  private previewBeamPool: THREE.Mesh[] = [];
  private roadHighlightMeshes: THREE.Mesh[] = [];
  private unitGeoCache = {
    beam: new THREE.PlaneGeometry(1, 0.38),
    bead: new THREE.SphereGeometry(0.18, 8, 6),
    modOrb: new THREE.OctahedronGeometry(0.24, 0),
    buffRing: new THREE.RingGeometry(0.98, 1.12, 24),
  };

  constructor(scene: THREE.Scene, assets: AssetManager) {
    this.assets = assets;
    scene.add(this.root);
    this.root.add(this.synergyGroup);
    this.root.add(this.previewGroup);
    this.root.add(this.rallyHighlightGroup);
    this.root.add(this.meleeGroup);

    this.rangeMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.rangeCircle = new THREE.Mesh(new THREE.RingGeometry(0.94, 1.0, 44), this.rangeMat);
    this.rangeCircle.rotation.x = -Math.PI / 2;
    this.rangeCircle.position.y = 0.14;
    this.rangeCircle.visible = false;
    this.previewGroup.add(this.rangeCircle);

    // Preallocated Zero-GC preview synergy beams
    for (let i = 0; i < MAX_PREVIEW_BEAMS; i++) {
      const m = new THREE.Mesh(
        this.unitGeoCache.beam,
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      this.previewGroup.add(m);
      this.previewBeamPool.push(m);
    }

    const roadCells = getAllRoadCells();
    const hMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    for (const c of roadCells) {
      const w = gridToWorld(c.gx, c.gz);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), hMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(w.x, 0.13, w.z);
      m.visible = false;
      m.userData = { gx: c.gx, gz: c.gz };
      this.rallyHighlightGroup.add(m);
      this.roadHighlightMeshes.push(m);
    }
  }

  private addModel(
    parent: THREE.Object3D,
    url: string,
    x = 0,
    y = 0,
    z = 0,
    scale = 1,
    rotY = 0,
  ): THREE.Group | null {
    const c = this.assets.getClone(url);
    if (!c) return null;
    c.position.set(x, y, z);
    c.scale.set(scale, scale, scale);
    c.rotation.y = rotY;
    parent.add(c);
    return c;
  }

  private makeOverclockSprite(oc: number): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 128, 64);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(14, 10, 100, 44, 18);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#facc15';
    ctx.stroke();
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(`+${oc}`, 64, 33);
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(1.3, 0.65, 1);
    sp.position.set(0, 3.65, 0);
    sp.renderOrder = 15;
    return sp;
  }

  private buildTowerVisual(t: TowerNetState): TowerVisual {
    const slot = BUILD_SLOTS[t.slotIdx];
    const w = gridToWorld(slot.gx, slot.gz);
    const group = new THREE.Group();
    group.position.set(w.x, 0.08, w.z);

    // Owner ring (P1 Blue #3b82f6, P2 Orange #f59e0b)
    const ownerColor = t.owner === 1 ? 0x3b82f6 : 0xf59e0b;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 0.94, 24),
      new THREE.MeshBasicMaterial({ color: ownerColor, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    group.add(ring);

    // Subtle Elephant / Chef buff aura indicator ring beneath buffed towers
    const buffRing = new THREE.Mesh(
      this.unitGeoCache.buffRing,
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    buffRing.rotation.x = -Math.PI / 2;
    buffRing.position.y = 0.06;
    buffRing.visible = false;
    group.add(buffRing);

    const turret = new THREE.Group();
    group.add(turret);
    let floater: THREE.Object3D | null = null;
    const tier = getTowerTier(t.level);
    const branch = getTowerBranch(t.level);
    const isA = branch === 'A';
    const isB = branch === 'B';

    switch (t.type) {
      case 'bunny':
        this.addModel(group, '/assets/models/tower-defense/tower-round-bottom-a.glb', 0, 0, 0, 1.35);
        this.addModel(group, '/assets/models/tower-defense/tower-round-top-a.glb', 0, 0.65, 0, 1.25);
        this.addModel(turret, '/assets/models/cube-pets/animal-bunny.glb', 0, 1.15, 0, 0.85);
        if (isA) {
          this.addModel(turret, '/assets/models/tower-defense/weapon-ballista.glb', 0, 1.28, 0.45, 0.95);
        } else if (isB) {
          this.addModel(turret, '/assets/models/blaster/blaster-d.glb', 0.25, 1.38, 0.35, 1.14);
          this.addModel(turret, '/assets/models/blaster/scope-large-a.glb', 0.25, 1.56, 0.35, 1.14);
        } else {
          this.addModel(turret, '/assets/models/mini-forest/weapon-bow.glb', 0.28, 1.35, 0.32, 1.0);
        }
        break;

      case 'squirrel':
        this.addModel(group, '/assets/models/tower-defense/tower-square-bottom-a.glb', 0, 0, 0, 1.35);
        this.addModel(group, '/assets/models/tower-defense/tower-square-top-a.glb', 0, 0.65, 0, 1.25);
        this.addModel(turret, '/assets/models/cube-pets/animal-squirrel.glb', 0, 1.15, -0.15, 0.85);
        if (isA) {
          this.addModel(turret, '/assets/models/tower-defense/weapon-catapult.glb', 0, 1.25, 0.3, 0.98);
        } else if (isB) {
          this.addModel(turret, '/assets/models/tower-defense/weapon-turret.glb', 0, 1.25, 0.35, 0.98);
        } else {
          this.addModel(turret, '/assets/models/tower-defense/weapon-cannon.glb', 0, 1.25, 0.32, 0.92);
        }
        break;

      case 'unicorn':
        this.addModel(group, '/assets/models/tower-defense/tower-round-bottom-b.glb', 0, 0, 0, 1.35);
        this.addModel(group, '/assets/models/tower-defense/tower-round-middle-b.glb', 0, 0.55, 0, 1.25);
        this.addModel(group, '/assets/models/tower-defense/tower-round-crystals.glb', 0, 0.95, 0, 1.15);
        this.addModel(turret, '/assets/models/cube-pets/animal-unicorn.glb', 0, 1.25, 0, 0.85);
        floater = this.addModel(
          group,
          '/assets/models/tower-defense/detail-crystal-large.glb',
          0,
          2.35,
          0,
          tier >= 6 ? 1.15 : tier >= 4 ? 0.95 : tier === 3 ? 0.85 : 0.65,
        );
        break;

      case 'deer':
        this.addModel(group, '/assets/models/tower-defense/tower-round-bottom-c.glb', 0, 0, 0, 1.35);
        this.addModel(group, '/assets/models/tower-defense/snow-detail-crystal.glb', 0.4, 0.6, 0.3, 0.8);
        this.addModel(turret, '/assets/models/cube-pets/animal-deer.glb', 0, 1.1, 0, 0.88);
        floater = this.addModel(
          group,
          '/assets/models/holiday/snowflake-a.glb',
          0,
          2.3,
          0,
          tier >= 6 ? 1.18 : tier >= 4 ? 1.0 : tier === 3 ? 0.9 : 0.7,
        );
        break;

      case 'barracks':
        this.addModel(group, '/assets/models/mini-forest/tent.glb', 0, 0, 0, 1.25);
        this.addModel(group, '/assets/models/mini-dungeon/banner.glb', -0.58, 0, 0.35, 1.1);
        break;

      case 'chef':
        this.addModel(group, '/assets/models/mini-forest/building-platform.glb', 0, 0, 0, 1.15);
        this.addModel(group, '/assets/models/holiday/floor-wood.glb', 0, 0.4, 0, 0.85);
        this.addModel(turret, '/assets/models/cube-pets/animal-panda.glb', 0, 0.65, -0.1, 0.92);
        this.addModel(turret, '/assets/models/food/pot-stew.glb', 0.38, 0.78, 0.32, 0.85);
        this.addModel(turret, '/assets/models/food/frying-pan.glb', -0.4, 0.85, 0.32, 0.9);
        break;

      case 'farm':
        this.addModel(group, '/assets/models/nature/crops_dirtDoubleRow.glb', 0, 0.02, 0.25, 1.05);
        if (tier === 1) {
          this.addModel(group, '/assets/models/nature/crop_carrot.glb', -0.35, 0.05, 0.35, 1.0);
          this.addModel(group, '/assets/models/nature/crop_carrot.glb', 0.35, 0.05, 0.35, 1.0);
        } else if (tier === 2) {
          this.addModel(group, '/assets/models/nature/crops_cornStageD.glb', -0.35, 0.05, 0.35, 0.95);
          this.addModel(group, '/assets/models/nature/crops_cornStageD.glb', 0.35, 0.05, 0.35, 0.95);
        } else {
          this.addModel(group, '/assets/models/nature/crop_pumpkin.glb', -0.35, 0.05, 0.35, 0.98);
          this.addModel(group, '/assets/models/nature/crop_pumpkin.glb', 0.35, 0.05, 0.35, 0.98);
        }
        this.addModel(turret, '/assets/models/cube-pets/animal-cow.glb', 0, 0.1, -0.3, 0.85);
        floater = this.addModel(
          group,
          '/assets/models/platformer/coin-gold.glb',
          0,
          1.85,
          0,
          tier >= 6 ? 1.25 : tier >= 4 ? 1.05 : tier === 3 ? 0.92 : 0.72,
        );
        break;

      case 'elephant':
        this.addModel(group, '/assets/models/nature/stump_squareDetailedWide.glb', 0, 0, 0, 1.35);
        this.addModel(group, '/assets/models/mini-dungeon/barrel.glb', 0.52, 0.1, 0.28, 0.75);
        this.addModel(group, '/assets/models/mini-dungeon/barrel.glb', -0.52, 0.1, 0.28, 0.75);
        this.addModel(turret, '/assets/models/cube-pets/animal-elephant.glb', 0, 0.45, 0, 0.98);
        floater = this.addModel(
          group,
          '/assets/models/platformer/star.glb',
          0,
          2.25,
          0,
          tier >= 6 ? 1.22 : tier >= 4 ? 1.05 : tier === 3 ? 0.92 : 0.7,
        );
        break;
    }

    let satellites: THREE.Group | null = null;
    let crown: THREE.Object3D | null = null;
    let apexRing: THREE.Mesh | null = null;
    let goldHalo: THREE.Mesh | null = null;
    let modOrb: THREE.Mesh | null = null;

    if (tier >= 2) {
      const badgeColor =
        tier === 2
          ? 0x38bdf8
          : tier === 3
            ? isA
              ? 0xfacc15
              : 0xf43f5e
            : tier === 4
              ? 0x7dd3fc
              : tier === 5
                ? 0xfde047
                : 0xf43f5e;
      const badge = new THREE.Mesh(
        new THREE.TorusGeometry(0.66, tier >= 5 ? 0.085 : 0.06, 6, 22),
        new THREE.MeshBasicMaterial({ color: badgeColor }),
      );
      badge.rotation.x = Math.PI / 2;
      badge.position.y = 0.24;
      group.add(badge);
    }

    if (tier >= 4) {
      satellites = new THREE.Group();
      satellites.position.y = 1.5;
      const cryUrl =
        tier >= 5
          ? '/assets/models/tower-defense/detail-crystal-large.glb'
          : '/assets/models/tower-defense/snow-detail-crystal.glb';
      const satCount = tier >= 6 ? 3 : 2;
      for (let i = 0; i < satCount; i++) {
        const ang = (i * Math.PI * 2) / satCount;
        this.addModel(
          satellites,
          cryUrl,
          Math.cos(ang) * 0.98,
          0,
          Math.sin(ang) * 0.98,
          tier >= 6 ? 0.5 : 0.42,
        );
      }
      group.add(satellites);

      const auraRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, tier >= 6 ? 0.06 : 0.045, 6, 28),
        new THREE.MeshBasicMaterial({
          color: tier >= 6 ? 0xfb7185 : tier === 5 ? 0xfacc15 : 0xe0f2fe,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
        }),
      );
      auraRing.rotation.x = Math.PI / 2;
      auraRing.position.y = 0.52;
      group.add(auraRing);
    }

    if (tier >= 5) {
      goldHalo = new THREE.Mesh(
        new THREE.RingGeometry(0.95, tier >= 6 ? 1.52 : 1.35, 32),
        new THREE.MeshBasicMaterial({
          color: tier >= 6 ? 0xf43f5e : 0xfacc15,
          transparent: true,
          opacity: 0.52,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      goldHalo.rotation.x = -Math.PI / 2;
      goldHalo.position.y = 0.09;
      group.add(goldHalo);

      crown = this.addModel(group, '/assets/models/platformer/star.glb', 0, 2.85, 0, tier >= 6 ? 0.98 : 0.82);
    }

    // Tier 6 Apex tilted crimson-gold orbit ring!
    if (tier >= 6) {
      apexRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.12, 0.075, 8, 32),
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      apexRing.position.y = 1.65;
      apexRing.rotation.x = Math.PI * 0.34;
      group.add(apexRing);
    }

    // Tower Mod Rune orbiting octahedral crystal!
    if (t.mod) {
      modOrb = new THREE.Mesh(
        this.unitGeoCache.modOrb,
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(TOWER_MOD_DEFS[t.mod].color),
        }),
      );
      modOrb.position.set(0.82, 2.35, 0);
      group.add(modOrb);
    }

    const ocSprite = t.overclock > 0 ? this.makeOverclockSprite(t.overclock) : null;
    if (ocSprite) group.add(ocSprite);

    let flag: THREE.Group | null = null;
    if (t.type === 'barracks') {
      flag = this.assets.getClone('/assets/models/mini-forest/flag.glb');
      if (flag) {
        const rw = gridToWorld(t.rallyGx, t.rallyGz);
        flag.position.set(rw.x, 0.08, rw.z);
        flag.scale.set(1.2, 1.2, 1.2);
        this.root.add(flag);
      }
    }

    const lockSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.assets.getParticleTexture('twirl_01.png'),
        transparent: true,
        color: 0x38bdf8,
        depthTest: false,
      }),
    );
    lockSprite.position.y = 1.65;
    lockSprite.scale.set(1.95, 1.95, 1);
    lockSprite.visible = false;
    group.add(lockSprite);

    const lockExcl = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.assets.getEmoteTexture('emote_exclamation.png'),
        transparent: true,
        depthTest: false,
      }),
    );
    lockExcl.position.y = 2.95;
    lockExcl.scale.set(1.1, 1.1, 1);
    lockExcl.visible = false;
    group.add(lockExcl);

    this.root.add(group);
    return {
      key: `${t.type}_${t.level}_${t.owner}_${t.overclock}_${t.mod ?? ''}`,
      slotIdx: t.slotIdx,
      group,
      turret,
      floater,
      satellites,
      crown,
      apexRing,
      goldHalo,
      modOrb,
      buffRing,
      ocSprite,
      flag,
      lockSprite,
      lockExcl,
      type: t.type,
      targetYaw: 0,
      recoil: 0,
      baseTurretY: turret.position.y,
    };
  }

  public triggerRecoil(slotIdx: number): void {
    const vis = this.towers.get(slotIdx);
    if (vis) vis.recoil = 1.0;
  }

  public syncTowers(list: TowerNetState[], synergies: SynergyLink[]): void {
    const alive = new Set<number>();
    for (const t of list) {
      alive.add(t.slotIdx);
      const key = `${t.type}_${t.level}_${t.owner}_${t.overclock}_${t.mod ?? ''}`;
      const existing = this.towers.get(t.slotIdx);
      if (!existing || existing.key !== key) {
        if (existing) {
          this.root.remove(existing.group);
          if (existing.flag) this.root.remove(existing.flag);
        }
        const vis = this.buildTowerVisual(t);
        this.towers.set(t.slotIdx, vis);
      }
      const vis = this.towers.get(t.slotIdx)!;
      if (vis.flag) {
        const rw = gridToWorld(t.rallyGx, t.rallyGz);
        vis.flag.position.set(rw.x, 0.08, rw.z);
      }
      if (t.lastTargetX !== undefined && t.lastTargetZ !== undefined) {
        const s = BUILD_SLOTS[t.slotIdx];
        vis.targetYaw = Math.atan2(t.lastTargetX - s.gx, t.lastTargetZ - s.gz);
      }
    }

    for (const [idx, vis] of this.towers) {
      if (!alive.has(idx)) {
        this.root.remove(vis.group);
        if (vis.flag) this.root.remove(vis.flag);
        this.towers.delete(idx);
      }
    }

    // Update Elephant / Chef 5B-6B buff aura rings beneath allies
    for (const vis of this.towers.values()) vis.buffRing.visible = false;
    for (const src of list) {
      if (src.type !== 'elephant' && !(src.type === 'chef' && (src.level === '5B' || src.level === '6B'))) {
        continue;
      }
      const ss = BUILD_SLOTS[src.slotIdx];
      const rad =
        src.type === 'elephant'
          ? (TOWER_DEFS.elephant.levels[src.level].range ?? 3.8)
          : src.level === '6B'
            ? 4.8
            : 4.2;
      for (const other of list) {
        if (other.slotIdx === src.slotIdx || other.type === 'farm' || other.type === 'barracks') continue;
        const os = BUILD_SLOTS[other.slotIdx];
        if (gridDist(ss, os) <= rad) {
          const ov = this.towers.get(other.slotIdx);
          if (ov) ov.buffRing.visible = true;
        }
      }
    }

    // Rebuild bold dual-layer Synergy links with sliding energy beads
    for (const sv of this.synergyVisuals) {
      this.synergyGroup.remove(sv.beam);
      this.synergyGroup.remove(sv.bead);
      (sv.beam.material as THREE.Material).dispose();
      (sv.bead.material as THREE.Material).dispose();
    }
    this.synergyVisuals = [];

    for (let i = 0; i < synergies.length; i++) {
      const syn = synergies[i];
      const sa = BUILD_SLOTS[syn.slotA];
      const sb = BUILD_SLOTS[syn.slotB];
      if (!sa || !sb) continue;
      const wa = gridToWorld(sa.gx, sa.gz);
      const wb = gridToWorld(sb.gx, sb.gz);
      const dist = Math.hypot(wb.x - wa.x, wb.z - wa.z);
      const col = new THREE.Color(SYNERGY_DEFS[syn.id].color);

      const beam = new THREE.Mesh(
        this.unitGeoCache.beam,
        new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      beam.rotation.x = -Math.PI / 2;
      beam.rotation.z = -Math.atan2(wb.z - wa.z, wb.x - wa.x);
      beam.scale.set(dist, 1.0, 1.0);
      beam.position.set((wa.x + wb.x) * 0.5, 0.16, (wa.z + wb.z) * 0.5);

      const bead = new THREE.Mesh(
        this.unitGeoCache.bead,
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      bead.position.set(wa.x, 0.25, wa.z);

      this.synergyGroup.add(beam);
      this.synergyGroup.add(bead);
      this.synergyVisuals.push({
        beam,
        bead,
        ax: wa.x,
        az: wa.z,
        bx: wb.x,
        bz: wb.z,
        phase: i * 0.37,
      });
    }
  }

  public syncLocks(locks: TowerLockTuple[]): void {
    const map = new Map<number, TowerLockTuple>();
    for (const l of locks) map.set(l[0], l);
    for (const [idx, vis] of this.towers) {
      const lk = map.get(idx);
      if (lk) {
        vis.lockSprite.visible = true;
        vis.lockExcl.visible = true;
        (vis.lockSprite.material as THREE.SpriteMaterial).color.setHex(
          lk[1] === 1 ? 0x38bdf8 : lk[1] === 0 ? 0xfbbf24 : 0x94a3b8,
        );
      } else {
        vis.lockSprite.visible = false;
        vis.lockExcl.visible = false;
      }
    }
  }

  public syncMelee(melee: MeleeTuple[]): void {
    const alive = new Set<number>();
    for (const [id, , owner, unitKind, gx100, gz100, hp, maxHp, , stateMask] of melee) {
      alive.add(id);
      const isDead = (stateMask & 1) !== 0;
      let vis = this.meleeVisuals.get(id);
      if (!vis || vis.unitKind !== unitKind) {
        if (vis) this.meleeGroup.remove(vis.group);
        const g = new THREE.Group();
        const url =
          unitKind === 1
            ? '/assets/models/cube-pets/animal-goat.glb'
            : '/assets/models/cube-pets/animal-buffalo.glb';
        this.addModel(g, url, 0, 0, 0, 0.72);
        if (unitKind === 1) {
          this.addModel(g, '/assets/models/mini-characters/weapon-spear.glb', 0.25, 0.35, 0.1, 0.85, Math.PI / 2);
        } else {
          this.addModel(g, '/assets/models/mini-characters/weapon-sword.glb', 0.24, 0.3, 0.1, 0.78);
          this.addModel(g, '/assets/models/mini-characters/shield-round.glb', -0.24, 0.3, 0.1, 0.75);
        }
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.32, 0.42, 14),
          new THREE.MeshBasicMaterial({ color: owner === 1 ? 0x3b82f6 : 0xf59e0b, side: THREE.DoubleSide }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.05;
        g.add(ring);

        const hpBg = new THREE.Mesh(
          new THREE.PlaneGeometry(0.75, 0.11),
          new THREE.MeshBasicMaterial({ color: 0x0f172a }),
        );
        hpBg.position.y = 1.18;
        g.add(hpBg);
        const hpFill = new THREE.Mesh(
          new THREE.PlaneGeometry(0.71, 0.07),
          new THREE.MeshBasicMaterial({ color: 0x22c55e }),
        );
        hpFill.position.set(0, 1.18, 0.01);
        g.add(hpFill);

        this.meleeGroup.add(g);
        const w = gridToWorld(gx100 / 100, gz100 / 100);
        g.position.set(w.x, 0.08, w.z);
        vis = { group: g, unitKind, hpBg, hpFill, targetX: w.x, targetZ: w.z };
        this.meleeVisuals.set(id, vis);
      }
      const w = gridToWorld(gx100 / 100, gz100 / 100);
      vis.targetX = w.x;
      vis.targetZ = w.z;
      vis.group.visible = !isDead;
      const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
      vis.hpFill.scale.x = Math.max(0.01, ratio);
      vis.hpFill.position.x = -(1 - ratio) * 0.355;
      vis.hpBg.visible = ratio < 0.99;
      vis.hpFill.visible = ratio < 0.99;
    }

    for (const [id, vis] of this.meleeVisuals) {
      if (!alive.has(id)) {
        this.meleeGroup.remove(vis.group);
        this.meleeVisuals.delete(id);
      }
    }
  }

  public showRangePreview(
    slotIdx: number | null,
    towerType?: TowerType,
    level: TowerLevel = '1',
    colorHex = 0x38bdf8,
  ): void {
    if (slotIdx === null) {
      this.rangeCircle.visible = false;
      return;
    }
    const slot = BUILD_SLOTS[slotIdx];
    if (!slot) {
      this.rangeCircle.visible = false;
      return;
    }
    const rangeCells = towerType ? (TOWER_DEFS[towerType].levels[level].range ?? 4.6) : 4.6;
    const w = gridToWorld(slot.gx, slot.gz);
    this.rangeCircle.position.set(w.x, 0.14, w.z);
    const r = rangeCells * 2.0;
    this.rangeCircle.scale.set(r, r, 1);
    this.rangeMat.color.setHex(colorHex);
    this.rangeCircle.visible = true;
  }

  /**
   * Zero-GC build ghost + potential synergy preview lines (reuses preallocated beams!).
   */
  public setBuildGhost(
    slotIdx: number | null,
    towerType: TowerType | null,
    affordable: boolean,
    existingTowers: TowerNetState[],
    you: 1 | 2,
    isSolo: boolean,
  ): void {
    for (let i = 0; i < this.previewBeamPool.length; i++) {
      this.previewBeamPool[i].visible = false;
    }

    const occupied = slotIdx !== null && existingTowers.some((t) => t.slotIdx === slotIdx);
    if (slotIdx === null || !towerType || occupied) {
      if (this.ghostMesh) this.ghostMesh.visible = false;
      return;
    }

    const slot = BUILD_SLOTS[slotIdx];
    if (!slot) return;
    const w = gridToWorld(slot.gx, slot.gz);

    const key = `${towerType}_${affordable ? 1 : 0}`;
    if (!this.ghostMesh || this.ghostKey !== key) {
      if (this.ghostMesh) this.previewGroup.remove(this.ghostMesh);
      const g = new THREE.Group();
      const petMap: Record<TowerType, string> = {
        bunny: 'animal-bunny.glb',
        squirrel: 'animal-squirrel.glb',
        unicorn: 'animal-unicorn.glb',
        deer: 'animal-deer.glb',
        barracks: 'animal-buffalo.glb',
        chef: 'animal-panda.glb',
        farm: 'animal-cow.glb',
        elephant: 'animal-elephant.glb',
      };
      const base = this.assets.getClone(`/assets/models/cube-pets/${petMap[towerType]}`);
      if (base) {
        base.scale.setScalar(0.95);
        base.position.y = 0.7;
        base.traverse((c) => {
          if ((c as THREE.Mesh).isMesh) {
            const m = c as THREE.Mesh;
            m.material = new THREE.MeshBasicMaterial({
              color: affordable ? 0x38bdf8 : 0xf43f5e,
              transparent: true,
              opacity: 0.56,
              depthWrite: false,
            });
          }
        });
        g.add(base);
      }
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.88, 0.88, 0.14, 20),
        new THREE.MeshBasicMaterial({
          color: affordable ? 0x22c55e : 0xef4444,
          transparent: true,
          opacity: 0.38,
          depthWrite: false,
        }),
      );
      pad.position.y = 0.08;
      g.add(pad);
      this.previewGroup.add(g);
      this.ghostMesh = g;
      this.ghostKey = key;
    }

    this.ghostMesh.position.set(w.x, 0.08, w.z);
    this.ghostMesh.visible = true;
    this.showRangePreview(slotIdx, towerType, '1', affordable ? 0x38bdf8 : 0xf43f5e);

    let bIdx = 0;
    for (let i = 0; i < existingTowers.length && bIdx < MAX_PREVIEW_BEAMS; i++) {
      const other = existingTowers[i];
      if (isSolo ? other.type === towerType : other.owner === you) continue;
      const os = BUILD_SLOTS[other.slotIdx];
      if (!os || gridDist(slot, os) > SYNERGY_RADIUS) continue;
      const synId = matchSynergyPair(towerType, other.type);
      if (!synId) continue;
      const ow = gridToWorld(os.gx, os.gz);
      const dist = Math.hypot(ow.x - w.x, ow.z - w.z);
      const beam = this.previewBeamPool[bIdx++];
      (beam.material as THREE.MeshBasicMaterial).color.set(SYNERGY_DEFS[synId].color);
      beam.rotation.z = -Math.atan2(ow.z - w.z, ow.x - w.x);
      beam.scale.set(dist, 0.9, 1.0);
      beam.position.set((w.x + ow.x) * 0.5, 0.22, (w.z + ow.z) * 0.5);
      beam.visible = true;
    }
  }

  public showRallyHighlights(slotIdx: number | null): void {
    if (slotIdx === null) {
      for (const m of this.roadHighlightMeshes) m.visible = false;
      return;
    }
    const slot = BUILD_SLOTS[slotIdx];
    if (!slot) return;
    for (const m of this.roadHighlightMeshes) {
      const d = Math.hypot(m.userData.gx - slot.gx, m.userData.gz - slot.gz);
      m.visible = d <= RALLY_RADIUS;
    }
  }

  public update(dt: number, camera: THREE.Camera): void {
    const t = performance.now() * 0.001;
    for (const vis of this.towers.values()) {
      const diff = Math.atan2(
        Math.sin(vis.targetYaw - vis.turret.rotation.y),
        Math.cos(vis.targetYaw - vis.turret.rotation.y),
      );
      vis.turret.rotation.y += diff * Math.min(1, dt * 11);

      if (vis.recoil > 0) {
        vis.recoil = Math.max(0, vis.recoil - dt * 6.5);
        const kick = Math.sin(vis.recoil * Math.PI);
        vis.turret.scale.set(1 + kick * 0.14, 1 - kick * 0.12, 1 + kick * 0.14);
        vis.turret.position.y = vis.baseTurretY - kick * 0.08;
      } else {
        const breath = Math.sin(t * 2.8 + vis.slotIdx) * 0.025;
        vis.turret.scale.set(1 - breath * 0.5, 1 + breath, 1 - breath * 0.5);
        vis.turret.position.y = vis.baseTurretY;
      }

      if (vis.floater) {
        vis.floater.rotation.y += dt * 1.9;
        vis.floater.position.y += Math.sin(t * 3.1 + vis.slotIdx) * 0.0025;
      }
      if (vis.satellites) vis.satellites.rotation.y += dt * 2.4;
      if (vis.crown) {
        vis.crown.rotation.y -= dt * 2.6;
        vis.crown.position.y = 2.85 + Math.sin(t * 3.5 + vis.slotIdx) * 0.11;
      }
      if (vis.apexRing) {
        vis.apexRing.rotation.z += dt * 2.2;
        vis.apexRing.rotation.y += dt * 1.3;
      }
      if (vis.goldHalo) {
        const pulse = 0.96 + Math.sin(t * 3.2 + vis.slotIdx) * 0.07;
        vis.goldHalo.scale.set(pulse, pulse, 1);
      }
      if (vis.buffRing.visible) {
        const bp = 0.96 + Math.sin(t * 4.0 + vis.slotIdx) * 0.06;
        vis.buffRing.scale.set(bp, bp, 1);
      }
      if (vis.modOrb) {
        const ang = t * 2.6 + vis.slotIdx;
        vis.modOrb.position.set(Math.cos(ang) * 0.92, 2.32 + Math.sin(t * 3.8) * 0.08, Math.sin(ang) * 0.92);
        vis.modOrb.rotation.y += dt * 3.0;
      }
      if (vis.ocSprite) {
        vis.ocSprite.position.y = 3.65 + Math.sin(t * 4.0 + vis.slotIdx) * 0.08;
      }
      if (vis.flag) {
        vis.flag.rotation.z = Math.sin(t * 3.4 + vis.slotIdx) * 0.06;
      }
      if (vis.lockSprite.visible) {
        vis.lockSprite.material.rotation += dt * 3.0;
      }
    }

    // Animate sliding energy beads along Co-op Synergy links!
    for (let i = 0; i < this.synergyVisuals.length; i++) {
      const sv = this.synergyVisuals[i];
      const u = (t * 0.85 + sv.phase) % 1;
      const bounce = u < 0.5 ? u * 2 : (1 - u) * 2;
      sv.bead.position.set(
        sv.ax + (sv.bx - sv.ax) * bounce,
        0.26,
        sv.az + (sv.bz - sv.az) * bounce,
      );
    }

    for (const vis of this.meleeVisuals.values()) {
      vis.group.position.x += (vis.targetX - vis.group.position.x) * Math.min(1, dt * 12);
      vis.group.position.z += (vis.targetZ - vis.group.position.z) * Math.min(1, dt * 12);
      vis.hpBg.quaternion.copy(camera.quaternion);
      vis.hpFill.quaternion.copy(camera.quaternion);
    }
  }

  public getTowerWorldPositions(): Array<{ x: number; z: number; scale: number }> {
    const arr: Array<{ x: number; z: number; scale: number }> = [];
    for (const vis of this.towers.values()) {
      arr.push({ x: vis.group.position.x, z: vis.group.position.z, scale: 1.45 });
    }
    return arr;
  }
}
