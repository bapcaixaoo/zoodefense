import * as THREE from 'three';
import {
  BUILD_SLOTS,
  RALLY_RADIUS,
  SYNERGY_DEFS,
  TOWER_DEFS,
  getAllRoadCells,
  gridToWorld,
  type MeleeTuple,
  type SynergyLink,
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
  flag: THREE.Group | null;
  lockSprite: THREE.Sprite;
  lockExcl: THREE.Sprite;
  type: TowerType;
  targetYaw: number;
}

interface MeleeVisual {
  group: THREE.Group;
  unitKind: 0 | 1;
  hpBg: THREE.Mesh;
  hpFill: THREE.Mesh;
  targetX: number;
  targetZ: number;
}

export class TowerRenderer {
  private root = new THREE.Group();
  private synergyGroup = new THREE.Group();
  private previewGroup = new THREE.Group();
  private rallyHighlightGroup = new THREE.Group();
  private meleeGroup = new THREE.Group();

  private towers = new Map<number, TowerVisual>();
  private meleeVisuals = new Map<number, MeleeVisual>();
  private assets: AssetManager;
  private rangeCircle: THREE.Mesh;
  private rangeMat: THREE.MeshBasicMaterial;
  private roadHighlightMeshes: THREE.Mesh[] = [];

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
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.rangeCircle = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.0, 36), this.rangeMat);
    this.rangeCircle.rotation.x = -Math.PI / 2;
    this.rangeCircle.position.y = 0.14;
    this.rangeCircle.visible = false;
    this.previewGroup.add(this.rangeCircle);

    // Prebuild road highlight tiles for Rally Point mode
    const roadCells = getAllRoadCells();
    const hMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.42,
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

  private addModel(parent: THREE.Object3D, url: string, x = 0, y = 0, z = 0, scale = 1, rotY = 0): THREE.Group | null {
    const c = this.assets.getClone(url);
    if (!c) return null;
    c.position.set(x, y, z);
    c.scale.set(scale, scale, scale);
    c.rotation.y = rotY;
    parent.add(c);
    return c;
  }

  private buildTowerVisual(t: TowerNetState): TowerVisual {
    const slot = BUILD_SLOTS[t.slotIdx];
    const w = gridToWorld(slot.gx, slot.gz);
    const group = new THREE.Group();
    group.position.set(w.x, 0.08, w.z);

    // Owner ring (P1 Blue #3b82f6, P2 Orange #f59e0b)
    const ownerColor = t.owner === 1 ? 0x3b82f6 : 0xf59e0b;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 0.94, 20),
      new THREE.MeshBasicMaterial({ color: ownerColor, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    group.add(ring);

    const turret = new THREE.Group();
    group.add(turret);
    let floater: THREE.Object3D | null = null;
    const lvl = t.level;

    // Assemble exact Kenney models per design.md Section 3
    switch (t.type) {
      case 'bunny':
        this.addModel(group, '/assets/models/tower-defense/tower-round-bottom-a.glb', 0, 0, 0, 1.35);
        this.addModel(group, '/assets/models/tower-defense/tower-round-top-a.glb', 0, 0.65, 0, 1.25);
        this.addModel(turret, '/assets/models/cube-pets/animal-bunny.glb', 0, 1.15, 0, 0.85);
        if (lvl === '3A') {
          this.addModel(turret, '/assets/models/tower-defense/weapon-ballista.glb', 0, 1.28, 0.45, 0.9);
        } else if (lvl === '3B') {
          this.addModel(turret, '/assets/models/blaster/blaster-d.glb', 0.25, 1.38, 0.35, 1.1);
          this.addModel(turret, '/assets/models/blaster/scope-large-a.glb', 0.25, 1.56, 0.35, 1.1);
        } else {
          this.addModel(turret, '/assets/models/mini-forest/weapon-bow.glb', 0.28, 1.35, 0.32, 1.0);
        }
        break;

      case 'squirrel':
        this.addModel(group, '/assets/models/tower-defense/tower-square-bottom-a.glb', 0, 0, 0, 1.35);
        this.addModel(group, '/assets/models/tower-defense/tower-square-top-a.glb', 0, 0.65, 0, 1.25);
        this.addModel(turret, '/assets/models/cube-pets/animal-squirrel.glb', 0, 1.15, -0.15, 0.85);
        if (lvl === '3A') {
          this.addModel(turret, '/assets/models/tower-defense/weapon-catapult.glb', 0, 1.25, 0.3, 0.95);
        } else if (lvl === '3B') {
          this.addModel(turret, '/assets/models/tower-defense/weapon-turret.glb', 0, 1.25, 0.35, 0.95);
        } else {
          this.addModel(turret, '/assets/models/tower-defense/weapon-cannon.glb', 0, 1.25, 0.32, 0.9);
        }
        break;

      case 'unicorn':
        this.addModel(group, '/assets/models/tower-defense/tower-round-bottom-b.glb', 0, 0, 0, 1.35);
        this.addModel(group, '/assets/models/tower-defense/tower-round-middle-b.glb', 0, 0.55, 0, 1.25);
        this.addModel(group, '/assets/models/tower-defense/tower-round-crystals.glb', 0, 0.95, 0, 1.15);
        this.addModel(turret, '/assets/models/cube-pets/animal-unicorn.glb', 0, 1.25, 0, 0.85);
        floater = this.addModel(group, '/assets/models/tower-defense/detail-crystal-large.glb', 0, 2.35, 0, lvl.startsWith('3') ? 0.9 : 0.65);
        break;

      case 'deer':
        this.addModel(group, '/assets/models/tower-defense/tower-round-bottom-c.glb', 0, 0, 0, 1.35);
        this.addModel(group, '/assets/models/tower-defense/snow-detail-crystal.glb', 0.4, 0.6, 0.3, 0.8);
        this.addModel(turret, '/assets/models/cube-pets/animal-deer.glb', 0, 1.1, 0, 0.88);
        floater = this.addModel(group, '/assets/models/holiday/snowflake-a.glb', 0, 2.3, 0, lvl.startsWith('3') ? 0.95 : 0.7);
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
        if (lvl === '1') {
          this.addModel(group, '/assets/models/nature/crop_carrot.glb', -0.35, 0.05, 0.35, 1.0);
          this.addModel(group, '/assets/models/nature/crop_carrot.glb', 0.35, 0.05, 0.35, 1.0);
        } else if (lvl === '2') {
          this.addModel(group, '/assets/models/nature/crops_cornStageD.glb', -0.35, 0.05, 0.35, 0.95);
          this.addModel(group, '/assets/models/nature/crops_cornStageD.glb', 0.35, 0.05, 0.35, 0.95);
        } else {
          this.addModel(group, '/assets/models/nature/crop_pumpkin.glb', -0.35, 0.05, 0.35, 0.95);
          this.addModel(group, '/assets/models/nature/crop_pumpkin.glb', 0.35, 0.05, 0.35, 0.95);
        }
        this.addModel(turret, '/assets/models/cube-pets/animal-cow.glb', 0, 0.1, -0.3, 0.85);
        floater = this.addModel(group, '/assets/models/platformer/coin-gold.glb', 0, 1.85, 0, lvl.startsWith('3') ? 0.95 : 0.72);
        break;

      case 'elephant':
        this.addModel(group, '/assets/models/nature/stump_squareDetailedWide.glb', 0, 0, 0, 1.35);
        this.addModel(group, '/assets/models/mini-dungeon/barrel.glb', 0.52, 0.1, 0.28, 0.75);
        this.addModel(group, '/assets/models/mini-dungeon/barrel.glb', -0.52, 0.1, 0.28, 0.75);
        this.addModel(turret, '/assets/models/cube-pets/animal-elephant.glb', 0, 0.45, 0, 0.98);
        floater = this.addModel(group, '/assets/models/platformer/star.glb', 0, 2.25, 0, lvl.startsWith('3') ? 0.95 : 0.7);
        break;
    }

    // Small level badge dot ring on upgraded towers
    if (lvl !== '1') {
      const badgeColor = lvl === '2' ? 0x38bdf8 : lvl === '3A' ? 0xfacc15 : 0xf43f5e;
      const badge = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.055, 6, 16),
        new THREE.MeshBasicMaterial({ color: badgeColor }),
      );
      badge.rotation.x = Math.PI / 2;
      badge.position.y = 0.25;
      group.add(badge);
    }

    // Rally Flag for Barracks (placed in root so world coords match directly)
    let flag: THREE.Group | null = null;
    if (t.type === 'barracks') {
      flag = this.assets.getClone('/assets/models/mini-forest/flag.glb');
      if (flag) {
        const rw = gridToWorld(t.rallyGx, t.rallyGz);
        flag.position.set(rw.x, 0.08, rw.z);
        flag.scale.set(1.1, 1.1, 1.1);
        this.root.add(flag);
      }
    }

    // Lock / Freeze overlay sprites (hidden by default)
    const lockSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.assets.getParticleTexture('twirl_01.png'),
        transparent: true,
        color: 0x38bdf8,
        depthTest: false,
      }),
    );
    lockSprite.position.y = 1.6;
    lockSprite.scale.set(1.8, 1.8, 1);
    lockSprite.visible = false;
    group.add(lockSprite);

    const lockExcl = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.assets.getEmoteTexture('emote_exclamation.png'),
        transparent: true,
        depthTest: false,
      }),
    );
    lockExcl.position.y = 2.7;
    lockExcl.scale.set(1.0, 1.0, 1);
    lockExcl.visible = false;
    group.add(lockExcl);

    this.root.add(group);
    return {
      key: `${t.type}_${t.level}_${t.owner}`,
      slotIdx: t.slotIdx,
      group,
      turret,
      floater,
      flag,
      lockSprite,
      lockExcl,
      type: t.type,
      targetYaw: 0,
    };
  }

  public syncTowers(list: TowerNetState[], synergies: SynergyLink[]): void {
    const alive = new Set<number>();
    for (const t of list) {
      alive.add(t.slotIdx);
      const key = `${t.type}_${t.level}_${t.owner}`;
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

    // Rebuild Synergy ground beams
    while (this.synergyGroup.children.length > 0) {
      const ch = this.synergyGroup.children.pop() as THREE.Mesh;
      ch.geometry?.dispose();
      (ch.material as THREE.Material)?.dispose();
    }
    for (const syn of synergies) {
      const sa = BUILD_SLOTS[syn.slotA];
      const sb = BUILD_SLOTS[syn.slotB];
      if (!sa || !sb) continue;
      const wa = gridToWorld(sa.gx, sa.gz);
      const wb = gridToWorld(sb.gx, sb.gz);
      const dist = Math.hypot(wb.x - wa.x, wb.z - wa.z);
      const col = new THREE.Color(SYNERGY_DEFS[syn.id].color);
      const beam = new THREE.Mesh(
        new THREE.PlaneGeometry(dist, 0.24),
        new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      beam.rotation.x = -Math.PI / 2;
      beam.rotation.z = -Math.atan2(wb.z - wa.z, wb.x - wa.x);
      beam.position.set((wa.x + wb.x) * 0.5, 0.14, (wa.z + wb.z) * 0.5);
      this.synergyGroup.add(beam);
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
        this.addModel(g, url, 0, 0, 0, 0.68);
        if (unitKind === 1) {
          this.addModel(g, '/assets/models/mini-characters/weapon-spear.glb', 0.25, 0.35, 0.1, 0.85, Math.PI / 2);
        } else {
          this.addModel(g, '/assets/models/mini-characters/weapon-sword.glb', 0.24, 0.3, 0.1, 0.78);
          this.addModel(g, '/assets/models/mini-characters/shield-round.glb', -0.24, 0.3, 0.1, 0.75);
        }
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.32, 0.42, 12),
          new THREE.MeshBasicMaterial({ color: owner === 1 ? 0x3b82f6 : 0xf59e0b, side: THREE.DoubleSide }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.05;
        g.add(ring);

        const hpBg = new THREE.Mesh(
          new THREE.PlaneGeometry(0.75, 0.11),
          new THREE.MeshBasicMaterial({ color: 0x0f172a }),
        );
        hpBg.position.y = 1.15;
        g.add(hpBg);
        const hpFill = new THREE.Mesh(
          new THREE.PlaneGeometry(0.71, 0.07),
          new THREE.MeshBasicMaterial({ color: 0x22c55e }),
        );
        hpFill.position.set(0, 1.15, 0.01);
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

  public showRangePreview(slotIdx: number | null, towerType?: TowerType, level: '1' | '2' | '3A' | '3B' = '1'): void {
    if (slotIdx === null) {
      this.rangeCircle.visible = false;
      return;
    }
    const slot = BUILD_SLOTS[slotIdx];
    if (!slot) {
      this.rangeCircle.visible = false;
      return;
    }
    const rangeCells = towerType ? (TOWER_DEFS[towerType].levels[level].range ?? 4.5) : 4.5;
    const w = gridToWorld(slot.gx, slot.gz);
    this.rangeCircle.position.set(w.x, 0.14, w.z);
    const r = rangeCells * 2.0;
    this.rangeCircle.scale.set(r, r, 1);
    this.rangeCircle.visible = true;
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
      // Smooth turret rotation toward target
      const diff = Math.atan2(
        Math.sin(vis.targetYaw - vis.turret.rotation.y),
        Math.cos(vis.targetYaw - vis.turret.rotation.y),
      );
      vis.turret.rotation.y += diff * Math.min(1, dt * 10);

      // Gentle float & spin for crystal/snowflake/coin/star props
      if (vis.floater) {
        vis.floater.rotation.y += dt * 1.8;
        vis.floater.position.y += Math.sin(t * 3 + vis.slotIdx) * 0.003;
      }
      if (vis.lockSprite.visible) {
        vis.lockSprite.material.rotation += dt * 3.0;
      }
    }

    // Smooth melee interpolation + billboard HP bar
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
      arr.push({ x: vis.group.position.x, z: vis.group.position.z, scale: 1.4 });
    }
    return arr;
  }
}
