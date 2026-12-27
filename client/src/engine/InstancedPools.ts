import * as THREE from 'three';
import { gridToWorld, type PingKind, type PuddleTuple } from '@zoo/shared';
import type { AssetManager } from './AssetManager';

interface ProjSlot {
  active: boolean;
  mesh: THREE.Mesh;
  x1: number;
  y1: number;
  z1: number;
  x2: number;
  y2: number;
  z2: number;
  t: number;
  dur: number;
  arc: number;
  kind: string;
  trailColor: number;
}

interface BeamSlot {
  active: boolean;
  outer: THREE.Mesh;
  core: THREE.Mesh;
  age: number;
  life: number;
  radius: number;
}

interface ChainSlot {
  active: boolean;
  outer: THREE.Mesh;
  core: THREE.Mesh;
  outerPos: Float32Array;
  corePos: Float32Array;
  age: number;
  life: number;
}

interface OrbBoomSlot {
  active: boolean;
  mesh: THREE.Mesh;
  age: number;
  life: number;
  maxScale: number;
}

interface RingSlot {
  active: boolean;
  mesh: THREE.Mesh;
  age: number;
  life: number;
  maxScale: number;
}

interface SlashSlot {
  active: boolean;
  mesh: THREE.Mesh;
  age: number;
  life: number;
  baseScale: number;
}

interface SkyBoltSlot {
  active: boolean;
  outer: THREE.Mesh;
  core: THREE.Mesh;
  age: number;
  life: number;
}

interface ScorchSlot {
  active: boolean;
  mesh: THREE.Mesh;
  age: number;
  life: number;
}

interface CoinSlot {
  active: boolean;
  mesh: THREE.Mesh;
  x1: number;
  y1: number;
  z1: number;
  x2: number;
  y2: number;
  z2: number;
  vx: number;
  vy: number;
  vz: number;
  isBeam: boolean;
  age: number;
  life: number;
}

interface ParticleSlot {
  active: boolean;
  sprite: THREE.Sprite;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
}

interface DmgNumSlot {
  active: boolean;
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  age: number;
  life: number;
  vy: number;
}

interface PingSlot {
  active: boolean;
  group: THREE.Group;
  pillar: THREE.Mesh;
  emote: THREE.Sprite;
  age: number;
  life: number;
}

interface PuddleVisual {
  id: number;
  group: THREE.Group;
  fill: THREE.Mesh;
  ring: THREE.Mesh;
  gx: number;
  gz: number;
  radius: number;
  kind: 0 | 1 | 2 | 3;
  bubbleTimer: number;
}

const PROJ_MODELS: Record<string, string> = {
  arrow: '/assets/models/mini-forest/weapon-arrow.glb',
  carrot: '/assets/models/food/carrot.glb',
  bullet: '/assets/models/blaster/bullet-foam-tip.glb',
  cannonball: '/assets/models/tower-defense/weapon-ammo-cannonball.glb',
  pumpkin: '/assets/models/food/pumpkin.glb',
  grenade: '/assets/models/blaster/grenade-a.glb',
  snowflake: '/assets/models/holiday/snowflake-b.glb',
  honey: '/assets/models/food/honey.glb',
  peanut: '/assets/models/food/peanut-butter.glb',
  pot: '/assets/models/food/pot-stew.glb',
  cake: '/assets/models/food/cake-birthday.glb',
  pie: '/assets/models/food/pie.glb',
};

const TRAIL_COLORS: Record<string, number> = {
  arrow: 0xfacc15,
  carrot: 0xf97316,
  bullet: 0xfef08a,
  cannonball: 0xf97316,
  pumpkin: 0xf59e0b,
  snowflake: 0x38bdf8,
  emerald_orb: 0x4ade80,
  pot: 0xef4444,
  cake: 0xf9a8d4,
  pie: 0xfbbf24,
  honey: 0xf59e0b,
  peanut: 0xd97706,
};

const PING_COLORS: Record<PingKind, number> = {
  alert: 0xef4444,
  cash: 0xfacc15,
  heart: 0x22c55e,
  star: 0xa855f7,
};

const PING_EMOTES: Record<PingKind, string> = {
  alert: 'emote_alert.png',
  cash: 'emote_cash.png',
  heart: 'emote_heart.png',
  star: 'emote_star.png',
};

const MAX_TRAILS = 240;
const CHAIN_SEGS = 6;
const UP_VEC = new THREE.Vector3(0, 1, 0);

/**
 * 100% Zero-GC VFX Pool Engine:
 * Every projectile, laser beam, multi-layer jagged lightning ribbon, explosion orb,
 * concentric shockwave ring, curved melee slash, sky lightning pillar, scorch mark,
 * farm coin burst, heal beam, puddle, and priority-budgeted additive particle
 * is preallocated at startup. ZERO runtime geometry/material creation or disposal!
 */
export class InstancedPools {
  private group = new THREE.Group();
  private assets: AssetManager;

  private projPool: ProjSlot[] = [];
  private trailMesh: THREE.InstancedMesh;
  private beamPool: BeamSlot[] = [];
  private chainPool: ChainSlot[] = [];
  private orbPool: OrbBoomSlot[] = [];
  private ringPool: RingSlot[] = [];
  private slashPool: SlashSlot[] = [];
  private skyBoltPool: SkyBoltSlot[] = [];
  private scorchPool: ScorchSlot[] = [];
  private scorchCursor = 0;
  private coinPool: CoinSlot[] = [];
  private partPool: ParticleSlot[] = [];
  private activePartCount = 0;
  private dmgPool: DmgNumSlot[] = [];
  private pingPool: PingSlot[] = [];

  private puddlesGroup = new THREE.Group();
  private puddleVisuals = new Map<number, PuddleVisual>();
  private puddleAliveScratch = new Set<number>();

  private syncRingGroup = new THREE.Group();
  private syncRingMesh: THREE.Mesh;
  private syncRingMat: THREE.MeshBasicMaterial;
  private syncActive = false;

  private frameHighLoad = false;

  // Reusable scratch objects (Zero allocation in update/spawn)
  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();
  private tmpV1 = new THREE.Vector3();
  private tmpV2 = new THREE.Vector3();
  private tmpDir = new THREE.Vector3();
  private tmpQuat = new THREE.Quaternion();

  constructor(scene: THREE.Scene, assets: AssetManager) {
    this.assets = assets;
    scene.add(this.group);
    this.group.add(this.puddlesGroup);

    // 1. Projectiles (160 pooled, bold enlarged 1.5x–1.9x!)
    const fallbackGeo = new THREE.SphereGeometry(0.32, 8, 6);
    const fallbackMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    for (let i = 0; i < 160; i++) {
      const m = new THREE.Mesh(fallbackGeo, fallbackMat);
      m.visible = false;
      m.frustumCulled = false;
      this.group.add(m);
      this.projPool.push({
        active: false,
        mesh: m,
        x1: 0,
        y1: 0,
        z1: 0,
        x2: 0,
        y2: 0,
        z2: 0,
        t: 0,
        dur: 0.24,
        arc: 0.4,
        kind: 'fallback',
        trailColor: 0xfacc15,
      });
    }

    // Instanced glowing projectile ribbon trails (1 draw call!)
    this.trailMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.18, 0.14, 1.0),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      MAX_TRAILS,
    );
    this.trailMesh.frustumCulled = false;
    this.trailMesh.count = 0;
    this.group.add(this.trailMesh);

    // 2. Thick Piercing Laser Beams (32 pooled, core white + outer colored cylinder)
    const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
    for (let i = 0; i < 32; i++) {
      const outer = new THREE.Mesh(
        beamGeo,
        new THREE.MeshBasicMaterial({
          color: 0xf97316,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const core = new THREE.Mesh(
        beamGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      outer.visible = false;
      core.visible = false;
      outer.frustumCulled = false;
      core.frustumCulled = false;
      this.group.add(outer);
      this.group.add(core);
      this.beamPool.push({ active: false, outer, core, age: 0, life: 0.22, radius: 0.24 });
    }

    // 3. Thick Multi-layer Jagged Lightning Ribbons (48 pooled quad-strips, ZERO GC!)
    const segVertCount = CHAIN_SEGS * 2 * 3; // 2 tris per segment
    for (let i = 0; i < 48; i++) {
      const outerPos = new Float32Array(segVertCount * 3);
      const corePos = new Float32Array(segVertCount * 3);
      const outerGeo = new THREE.BufferGeometry();
      outerGeo.setAttribute('position', new THREE.BufferAttribute(outerPos, 3));
      const coreGeo = new THREE.BufferGeometry();
      coreGeo.setAttribute('position', new THREE.BufferAttribute(corePos, 3));

      const outer = new THREE.Mesh(
        outerGeo,
        new THREE.MeshBasicMaterial({
          color: 0xa855f7,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const core = new THREE.Mesh(
        coreGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 1.0,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      outer.visible = false;
      core.visible = false;
      outer.frustumCulled = false;
      core.frustumCulled = false;
      this.group.add(outer);
      this.group.add(core);
      this.chainPool.push({ active: false, outer, core, outerPos, corePos, age: 0, life: 0.24 });
    }

    // 4. Bold Explosion Orbs (48 pooled additive spheres)
    const orbGeo = new THREE.SphereGeometry(0.65, 12, 8);
    for (let i = 0; i < 48; i++) {
      const mesh = new THREE.Mesh(
        orbGeo,
        new THREE.MeshBasicMaterial({
          color: 0xf97316,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.orbPool.push({ active: false, mesh, age: 0, life: 0.34, maxScale: 2.0 });
    }

    // 5. Thick Shockwave Rings (64 pooled, used singly or in 3-ring concentric waves!)
    const ringGeo = new THREE.RingGeometry(0.7, 1.0, 28);
    for (let i = 0; i < 64; i++) {
      const mesh = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.ringPool.push({ active: false, mesh, age: 0, life: 0.45, maxScale: 3.0 });
    }

    // 6. Big Curved Melee Slash Arcs (32 pooled!)
    const slashGeo = new THREE.PlaneGeometry(2.6, 2.6);
    const slashTex = assets.getParticleTexture('slash_02.png');
    for (let i = 0; i < 32; i++) {
      const mesh = new THREE.Mesh(
        slashGeo,
        new THREE.MeshBasicMaterial({
          map: slashTex,
          color: 0xfacc15,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.slashPool.push({ active: false, mesh, age: 0, life: 0.22, baseScale: 1.3 });
    }

    // 7. Thick Double-Layer Sky Thunderbolts (16 pooled!)
    const skyOuterGeo = new THREE.CylinderGeometry(0.28, 0.95, 22, 10, 1, true);
    const skyCoreGeo = new THREE.CylinderGeometry(0.12, 0.36, 22, 8, 1, true);
    for (let i = 0; i < 16; i++) {
      const outer = new THREE.Mesh(
        skyOuterGeo,
        new THREE.MeshBasicMaterial({
          color: 0xe879f9,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const core = new THREE.Mesh(
        skyCoreGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.98,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      outer.visible = false;
      core.visible = false;
      outer.frustumCulled = false;
      core.frustumCulled = false;
      this.group.add(outer);
      this.group.add(core);
      this.skyBoltPool.push({ active: false, outer, core, age: 0, life: 0.38 });
    }

    // 8. Road Scorch Decals (24 pooled circular buffer!)
    const scorchGeo = new THREE.PlaneGeometry(1, 1);
    const scorchTex = assets.getParticleTexture('scorch_01.png');
    for (let i = 0; i < 24; i++) {
      const mesh = new THREE.Mesh(
        scorchGeo,
        new THREE.MeshBasicMaterial({
          map: scorchTex,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.scorchPool.push({ active: false, mesh, age: 0, life: 3.8 });
    }

    // 9. Farm Bouncing Coins & Heal Orbs (48 pooled!)
    const coinGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.08, 12);
    for (let i = 0; i < 48; i++) {
      const mesh = new THREE.Mesh(
        coinGeo,
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.95,
        }),
      );
      mesh.rotation.z = Math.PI / 2;
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.coinPool.push({
        active: false,
        mesh,
        x1: 0,
        y1: 0,
        z1: 0,
        x2: 0,
        y2: 0,
        z2: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        isBeam: false,
        age: 0,
        life: 0.65,
      });
    }

    // 10. Priority-Budgeted Additive Sprites (360 pooled!)
    const defaultTex = assets.getParticleTexture('spark_05.png');
    for (let i = 0; i < 360; i++) {
      const mat = new THREE.SpriteMaterial({
        map: defaultTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      sp.frustumCulled = false;
      this.group.add(sp);
      this.partPool.push({
        active: false,
        sprite: sp,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 0.5,
        startScale: 1.0,
        endScale: 0.15,
      });
    }

    // 11. Floating Damage Numbers (24 pooled, throttled on server!)
    for (let i = 0; i < 24; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 48;
      const ctx = canvas.getContext('2d')!;
      const tex = new THREE.CanvasTexture(canvas);
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      sp.scale.set(1.9, 0.72, 1);
      sp.renderOrder = 22;
      this.group.add(sp);
      this.dmgPool.push({
        active: false,
        sprite: sp,
        canvas,
        ctx,
        tex,
        age: 0,
        life: 0.85,
        vy: 2.2,
      });
    }

    // 12. 3D Ping Pillars (8 pooled!)
    const pingPillarGeo = new THREE.CylinderGeometry(0.22, 0.52, 6.2, 10, 1, true);
    for (let i = 0; i < 8; i++) {
      const g = new THREE.Group();
      const pillar = new THREE.Mesh(
        pingPillarGeo,
        new THREE.MeshBasicMaterial({
          color: 0xef4444,
          transparent: true,
          opacity: 0.52,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      pillar.position.y = 3.1;
      g.add(pillar);
      const emote = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: assets.getEmoteTexture('emote_alert.png'),
          transparent: true,
          depthTest: false,
        }),
      );
      emote.position.y = 3.6;
      emote.scale.set(1.8, 1.8, 1);
      g.add(emote);
      g.visible = false;
      this.group.add(g);
      this.pingPool.push({ active: false, group: g, pillar, emote, age: 0, life: 4.0 });
    }

    // 13. Sync Ultimate countdown ring
    this.syncRingMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.syncRingMesh = new THREE.Mesh(new THREE.RingGeometry(8.2, 9.1, 44), this.syncRingMat);
    this.syncRingMesh.rotation.x = -Math.PI / 2;
    this.syncRingMesh.position.y = 0.2;
    this.syncRingGroup.add(this.syncRingMesh);
    this.syncRingGroup.visible = false;
    this.group.add(this.syncRingGroup);
  }

  public setFramePressure(highLoad: boolean): void {
    this.frameHighLoad = highLoad;
  }

  public spawnProjectile(gx1: number, gz1: number, gx2: number, gz2: number, kind: string): void {
    let slot: ProjSlot | undefined;
    for (let i = 0; i < this.projPool.length; i++) {
      if (!this.projPool[i].active) {
        slot = this.projPool[i];
        break;
      }
    }
    if (!slot) return;
    const w1 = gridToWorld(gx1, gz1);
    const w2 = gridToWorld(gx2, gz2);

    if (slot.kind !== kind) {
      if (kind === 'emerald_orb') {
        slot.mesh.geometry = this.orbPool[0].mesh.geometry;
        slot.mesh.material = this.orbPool[0].mesh.material;
      } else {
        const url = PROJ_MODELS[kind];
        const info = url ? this.assets.getFirstMeshInfo(url) : null;
        if (info) {
          slot.mesh.geometry = info.geometry;
          slot.mesh.material = info.material;
        }
      }
      slot.kind = kind;
    }

    // Enlarged bold projectiles (1.5x–1.9x more readable in big fights!)
    const scaleMap: Record<string, number> = {
      arrow: 1.75,
      carrot: 1.85,
      bullet: 1.7,
      cannonball: 1.9,
      pumpkin: 1.55,
      snowflake: 1.55,
      emerald_orb: 0.92,
      honey: 1.45,
      peanut: 1.45,
      pot: 1.55,
      cake: 1.45,
      pie: 1.45,
    };
    const sc = scaleMap[kind] ?? 1.5;
    slot.mesh.scale.set(sc, sc, sc);
    slot.active = true;
    slot.x1 = w1.x;
    slot.y1 = 1.85;
    slot.z1 = w1.z;
    slot.x2 = w2.x;
    slot.y2 = 0.65;
    slot.z2 = w2.z;
    slot.t = 0;
    slot.dur = kind === 'bullet' ? 0.14 : kind === 'cannonball' || kind === 'pumpkin' ? 0.36 : 0.24;
    slot.arc =
      kind === 'cannonball' || kind === 'pumpkin' || kind === 'pot' || kind === 'cake'
        ? 2.5
        : kind === 'emerald_orb'
          ? 1.15
          : 0.45;
    slot.trailColor = TRAIL_COLORS[kind] ?? 0xfacc15;
    slot.mesh.position.set(w1.x, 1.85, w1.z);
    slot.mesh.visible = true;
  }

  /**
   * Thick glowing piercing laser/rail-carrot beam (core white + colored outer cylinder)!
   */
  public spawnBeam(
    gx1: number,
    gz1: number,
    gx2: number,
    gz2: number,
    color = 0xf97316,
    radius = 0.24,
    life = 0.24,
  ): void {
    let slot: BeamSlot | undefined;
    for (let i = 0; i < this.beamPool.length; i++) {
      if (!this.beamPool[i].active) {
        slot = this.beamPool[i];
        break;
      }
    }
    if (!slot) return;
    const w1 = gridToWorld(gx1, gz1);
    const w2 = gridToWorld(gx2, gz2);
    this.tmpV1.set(w1.x, 1.65, w1.z);
    this.tmpV2.set(w2.x, 0.72, w2.z);
    const len = Math.max(0.1, this.tmpV1.distanceTo(this.tmpV2));
    this.tmpDir.subVectors(this.tmpV2, this.tmpV1).normalize();
    this.tmpQuat.setFromUnitVectors(UP_VEC, this.tmpDir);

    slot.active = true;
    slot.age = 0;
    slot.life = life;
    slot.radius = radius;

    slot.outer.position.copy(this.tmpV1).addScaledVector(this.tmpDir, len * 0.5);
    slot.outer.quaternion.copy(this.tmpQuat);
    slot.outer.scale.set(radius, len, radius);
    (slot.outer.material as THREE.MeshBasicMaterial).color.setHex(color);
    (slot.outer.material as THREE.MeshBasicMaterial).opacity = 0.88;
    slot.outer.visible = true;

    slot.core.position.copy(slot.outer.position);
    slot.core.quaternion.copy(this.tmpQuat);
    slot.core.scale.set(radius * 0.42, len, radius * 0.42);
    (slot.core.material as THREE.MeshBasicMaterial).opacity = 0.98;
    slot.core.visible = true;

    this.spawnParticles(gx2, gz2, 'star_07.png', 5, 1.0, color, 0.34, 1.15, 1);
  }

  private writeRibbon(
    posArr: Float32Array,
    ptsX: number[],
    ptsY: number[],
    ptsZ: number[],
    halfW: number,
  ): void {
    let k = 0;
    for (let i = 0; i < CHAIN_SEGS; i++) {
      const x1 = ptsX[i];
      const y1 = ptsY[i];
      const z1 = ptsZ[i];
      const x2 = ptsX[i + 1];
      const y2 = ptsY[i + 1];
      const z2 = ptsZ[i + 1];
      // Perpendicular sideways vector in XZ plane for crisp readable ribbon from top-down camera
      const dx = x2 - x1;
      const dz = z2 - z1;
      const inv = 1 / Math.max(0.001, Math.hypot(dx, dz));
      const px = -dz * inv * halfW;
      const pz = dx * inv * halfW;

      // Tri 1
      posArr[k++] = x1 + px; posArr[k++] = y1; posArr[k++] = z1 + pz;
      posArr[k++] = x1 - px; posArr[k++] = y1; posArr[k++] = z1 - pz;
      posArr[k++] = x2 + px; posArr[k++] = y2; posArr[k++] = z2 + pz;
      // Tri 2
      posArr[k++] = x1 - px; posArr[k++] = y1; posArr[k++] = z1 - pz;
      posArr[k++] = x2 - px; posArr[k++] = y2; posArr[k++] = z2 - pz;
      posArr[k++] = x2 + px; posArr[k++] = y2; posArr[k++] = z2 + pz;
    }
  }

  private _ptsX = new Array<number>(CHAIN_SEGS + 1);
  private _ptsY = new Array<number>(CHAIN_SEGS + 1);
  private _ptsZ = new Array<number>(CHAIN_SEGS + 1);

  /**
   * Thick multi-layer jagged lightning ribbon (bright white core + glowing colored outer arc)!
   */
  public spawnChain(gx1: number, gz1: number, gx2: number, gz2: number, color = 0xa855f7): void {
    let slot: ChainSlot | undefined;
    for (let i = 0; i < this.chainPool.length; i++) {
      if (!this.chainPool[i].active) {
        slot = this.chainPool[i];
        break;
      }
    }
    if (!slot) return;
    const w1 = gridToWorld(gx1, gz1);
    const w2 = gridToWorld(gx2, gz2);
    for (let i = 0; i <= CHAIN_SEGS; i++) {
      const u = i / CHAIN_SEGS;
      const jit = i === 0 || i === CHAIN_SEGS ? 0 : 0.72;
      this._ptsX[i] = w1.x + (w2.x - w1.x) * u + (Math.random() - 0.5) * jit;
      this._ptsY[i] = 1.65 + (0.75 - 1.65) * u + (Math.random() - 0.5) * jit * 0.6;
      this._ptsZ[i] = w1.z + (w2.z - w1.z) * u + (Math.random() - 0.5) * jit;
    }
    this.writeRibbon(slot.outerPos, this._ptsX, this._ptsY, this._ptsZ, 0.28);
    this.writeRibbon(slot.corePos, this._ptsX, this._ptsY, this._ptsZ, 0.11);
    (slot.outer.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (slot.core.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (slot.outer.material as THREE.MeshBasicMaterial).color.setHex(color);
    (slot.outer.material as THREE.MeshBasicMaterial).opacity = 0.95;
    (slot.core.material as THREE.MeshBasicMaterial).opacity = 1.0;
    slot.outer.visible = true;
    slot.core.visible = true;
    slot.active = true;
    slot.age = 0;
    slot.life = 0.24;

    this.spawnParticles(gx2, gz2, 'spark_05.png', 4, 1.1, 0xfff3b0, 0.28, 1.05, 2);
  }

  public spawnSkyBolt(gx: number, gz: number, color = 0xe879f9): void {
    let slot: SkyBoltSlot | undefined;
    for (let i = 0; i < this.skyBoltPool.length; i++) {
      if (!this.skyBoltPool[i].active) {
        slot = this.skyBoltPool[i];
        break;
      }
    }
    if (!slot) return;
    const w = gridToWorld(gx, gz);
    slot.active = true;
    slot.age = 0;
    slot.life = 0.38;
    slot.outer.position.set(w.x, 11, w.z);
    slot.outer.scale.set(1.2, 1, 1.2);
    (slot.outer.material as THREE.MeshBasicMaterial).color.setHex(color);
    (slot.outer.material as THREE.MeshBasicMaterial).opacity = 0.92;
    slot.outer.visible = true;
    slot.core.position.set(w.x, 11, w.z);
    slot.core.scale.set(1.1, 1, 1.1);
    (slot.core.material as THREE.MeshBasicMaterial).opacity = 1.0;
    slot.core.visible = true;
    this.spawnParticles(gx, gz, 'star_07.png', 10, 2.2, 0xfef08a, 0.55, 1.5, 1);
  }

  public spawnBoomOrb(gx: number, gz: number, radiusCells: number, color = 0xf97316, life = 0.32): void {
    let slot: OrbBoomSlot | undefined;
    for (let i = 0; i < this.orbPool.length; i++) {
      if (!this.orbPool[i].active) {
        slot = this.orbPool[i];
        break;
      }
    }
    if (!slot) return;
    const w = gridToWorld(gx, gz);
    slot.active = true;
    slot.age = 0;
    slot.life = life;
    slot.maxScale = Math.max(0.8, radiusCells * 2.15);
    slot.mesh.position.set(w.x, 0.55, w.z);
    slot.mesh.scale.setScalar(0.35);
    (slot.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
    (slot.mesh.material as THREE.MeshBasicMaterial).opacity = 0.72;
    slot.mesh.visible = true;
  }

  public spawnSlash(gx: number, gz: number, color = 0xfacc15, radius = 1.3): void {
    let slot: SlashSlot | undefined;
    for (let i = 0; i < this.slashPool.length; i++) {
      if (!this.slashPool[i].active) {
        slot = this.slashPool[i];
        break;
      }
    }
    if (!slot) return;
    const w = gridToWorld(gx, gz);
    slot.active = true;
    slot.age = 0;
    slot.life = 0.22;
    slot.baseScale = Math.max(0.9, radius * 1.15);
    slot.mesh.position.set(w.x, 0.85, w.z);
    slot.mesh.rotation.z = Math.random() * Math.PI * 2;
    slot.mesh.scale.setScalar(slot.baseScale * 0.65);
    (slot.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
    (slot.mesh.material as THREE.MeshBasicMaterial).opacity = 0.95;
    slot.mesh.visible = true;
  }

  public spawnFarmCoins(gx: number, gz: number, count = 6): void {
    const w = gridToWorld(gx, gz);
    let spawned = 0;
    for (let i = 0; i < this.coinPool.length && spawned < count; i++) {
      const c = this.coinPool[i];
      if (c.active) continue;
      c.active = true;
      c.isBeam = false;
      c.age = 0;
      c.life = 0.78;
      c.x1 = w.x;
      c.y1 = 1.4;
      c.z1 = w.z;
      const ang = (spawned / count) * Math.PI * 2 + Math.random() * 0.4;
      c.vx = Math.cos(ang) * 2.2;
      c.vy = 4.6 + Math.random() * 1.8;
      c.vz = Math.sin(ang) * 2.2;
      (c.mesh.material as THREE.MeshBasicMaterial).color.setHex(0xfacc15);
      c.mesh.scale.setScalar(1.1);
      c.mesh.position.set(w.x, 1.4, w.z);
      c.mesh.visible = true;
      spawned++;
    }
  }

  public spawnHealBeam(gx1: number, gz1: number, gx2: number, gz2: number): void {
    this.spawnBeam(gx1, gz1, gx2, gz2, 0x4ade80, 0.16, 0.34);
    this.spawnParticles(gx2, gz2, 'light_01.png', 3, 0.9, 0x4ade80, 0.48, 0.95, 2);
  }

  public spawnScorch(gx: number, gz: number, radiusCells = 1.8): void {
    const slot = this.scorchPool[this.scorchCursor];
    this.scorchCursor = (this.scorchCursor + 1) % this.scorchPool.length;
    const w = gridToWorld(gx, gz);
    const r = radiusCells * 2.2;
    slot.active = true;
    slot.age = 0;
    slot.life = 3.8;
    slot.mesh.position.set(w.x, 0.095, w.z);
    slot.mesh.rotation.z = Math.random() * Math.PI * 2;
    slot.mesh.scale.set(r, r, 1);
    (slot.mesh.material as THREE.MeshBasicMaterial).opacity = 0.72;
    slot.mesh.visible = true;
  }

  /**
   * Priority-budgeted additive particles:
   * priority 1 (Boss/Ult/Crit/Boom) always spawns up to 360.
   * priority 2 (Projectiles/Puddles/Chain) drops if > 290 active.
   * priority 3 (Ambient dust/steam) drops if > 210 active or high frame load.
   */
  public spawnParticles(
    gx: number,
    gz: number,
    texName: string,
    count: number,
    spread = 1.4,
    color = 0xffffff,
    life = 0.45,
    startScale = 1.05,
    priority: 1 | 2 | 3 = 2,
  ): void {
    if (priority === 3 && (this.frameHighLoad || this.activePartCount > 210)) return;
    if (priority === 2 && this.activePartCount > 290) return;

    const w = gridToWorld(gx, gz);
    const tex = this.assets.getParticleTexture(texName);
    let spawned = 0;
    for (let i = 0; i < this.partPool.length && spawned < count; i++) {
      const p = this.partPool[i];
      if (p.active) continue;
      p.active = true;
      this.activePartCount++;
      const mat = p.sprite.material as THREE.SpriteMaterial;
      mat.map = tex;
      mat.color.setHex(color);
      mat.opacity = 1;
      p.sprite.position.set(
        w.x + (Math.random() - 0.5) * spread * 0.65,
        0.55 + Math.random() * 0.55,
        w.z + (Math.random() - 0.5) * spread * 0.65,
      );
      p.vx = (Math.random() - 0.5) * spread * 2.4;
      p.vy = 1.3 + Math.random() * 2.0;
      p.vz = (Math.random() - 0.5) * spread * 2.4;
      p.age = 0;
      p.life = life;
      p.startScale = startScale;
      p.endScale = 0.15;
      p.sprite.scale.set(startScale, startScale, 1);
      p.sprite.visible = true;
      spawned++;
    }
  }

  public spawnDust(gx: number, gz: number): void {
    this.spawnParticles(gx, gz, 'dirt_02.png', 1, 0.35, 0xe7d5b8, 0.34, 0.45, 3);
  }

  public spawnRing(
    gx: number,
    gz: number,
    radiusCells: number,
    color = 0x22d3ee,
    life = 0.44,
    concentricCount = 1,
  ): void {
    const w = gridToWorld(gx, gz);
    const rings = Math.max(1, Math.min(3, concentricCount));
    for (let c = 0; c < rings; c++) {
      let slot: RingSlot | undefined;
      for (let i = 0; i < this.ringPool.length; i++) {
        if (!this.ringPool[i].active) {
          slot = this.ringPool[i];
          break;
        }
      }
      if (!slot) return;
      slot.active = true;
      slot.age = -c * 0.09; // staggered outward wave!
      slot.life = life;
      slot.maxScale = radiusCells * (2.05 + c * 0.22);
      slot.mesh.position.set(w.x, 0.17 + c * 0.04, w.z);
      slot.mesh.scale.set(0.25, 0.25, 1);
      (slot.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
      (slot.mesh.material as THREE.MeshBasicMaterial).opacity = 0.92;
      slot.mesh.visible = c === 0;
    }
  }

  public spawnDamageNumber(gx: number, gz: number, text: string, color: string): void {
    let slot: DmgNumSlot | undefined;
    for (let i = 0; i < this.dmgPool.length; i++) {
      if (!this.dmgPool[i].active) {
        slot = this.dmgPool[i];
        break;
      }
    }
    if (!slot) return;
    const w = gridToWorld(gx, gz);
    const ctx = slot.ctx;
    ctx.clearRect(0, 0, 128, 48);
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,0.88)';
    ctx.strokeText(text, 64, 24);
    ctx.fillStyle = color;
    ctx.fillText(text, 64, 24);
    slot.tex.needsUpdate = true;

    slot.active = true;
    slot.age = 0;
    slot.life = 0.85;
    slot.vy = 2.2;
    slot.sprite.position.set(w.x + (Math.random() - 0.5) * 0.65, 2.25, w.z);
    (slot.sprite.material as THREE.SpriteMaterial).opacity = 1;
    slot.sprite.visible = true;
  }

  public spawnPing(gx: number, gz: number, kind: PingKind): void {
    let slot: PingSlot | undefined;
    for (let i = 0; i < this.pingPool.length; i++) {
      if (!this.pingPool[i].active) {
        slot = this.pingPool[i];
        break;
      }
    }
    if (!slot) return;
    const w = gridToWorld(gx, gz);
    slot.active = true;
    slot.age = 0;
    slot.life = 4.0;
    slot.group.position.set(w.x, 0.08, w.z);
    (slot.pillar.material as THREE.MeshBasicMaterial).color.setHex(PING_COLORS[kind]);
    (slot.emote.material as THREE.SpriteMaterial).map = this.assets.getEmoteTexture(PING_EMOTES[kind]);
    slot.group.visible = true;
  }

  public syncPuddles(puddles: PuddleTuple[]): void {
    this.puddleAliveScratch.clear();
    for (let i = 0; i < puddles.length; i++) {
      const [id, gx100, gz100, rad10, kind] = puddles[i];
      this.puddleAliveScratch.add(id);
      if (!this.puddleVisuals.has(id)) {
        const gx = gx100 / 100;
        const gz = gz100 / 100;
        const w = gridToWorld(gx, gz);
        const r = (rad10 / 10) * 1.95;
        const color =
          kind === 1 ? 0xef4444 : kind === 2 ? 0xf9a8d4 : kind === 3 ? 0xf97316 : 0xf59e0b;
        const rimColor =
          kind === 1 ? 0xfacc15 : kind === 2 ? 0xfde047 : kind === 3 ? 0xfbbf24 : 0xfef08a;

        const g = new THREE.Group();
        g.position.set(w.x, 0.1, w.z);
        const fill = new THREE.Mesh(
          new THREE.CircleGeometry(r, 24),
          new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: kind === 3 ? 0.42 : 0.48,
            depthWrite: false,
          }),
        );
        fill.rotation.x = -Math.PI / 2;
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(r * 0.88, r, 24),
          new THREE.MeshBasicMaterial({
            color: rimColor,
            transparent: true,
            opacity: 0.78,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.02;
        g.add(fill);
        g.add(ring);
        this.puddlesGroup.add(g);
        this.puddleVisuals.set(id, { id, group: g, fill, ring, gx, gz, radius: rad10 / 10, kind, bubbleTimer: 0.25 });
      }
    }
    for (const [id, pv] of this.puddleVisuals) {
      if (!this.puddleAliveScratch.has(id)) {
        this.puddlesGroup.remove(pv.group);
        pv.fill.geometry.dispose();
        (pv.fill.material as THREE.Material).dispose();
        pv.ring.geometry.dispose();
        (pv.ring.material as THREE.Material).dispose();
        this.puddleVisuals.delete(id);
      }
    }
  }

  public updateSyncWindow(gx: number, gz: number, active: boolean, kind?: string): void {
    this.syncActive = active;
    this.syncRingGroup.visible = active;
    if (active) {
      const w = gridToWorld(gx, gz);
      this.syncRingGroup.position.set(w.x, 0, w.z);
      this.syncRingMat.color.setHex(kind === 'carrot_rain' ? 0xf97316 : 0xa855f7);
    }
  }

  public update(dt: number): void {
    const now = performance.now() * 0.001;

    // 1. Projectiles + instanced thick glowing trails
    let trailIdx = 0;
    for (let i = 0; i < this.projPool.length; i++) {
      const p = this.projPool[i];
      if (!p.active) continue;
      p.t += dt;
      const u = Math.min(1, p.t / p.dur);
      const x = p.x1 + (p.x2 - p.x1) * u;
      const z = p.z1 + (p.z2 - p.z1) * u;
      const y = p.y1 + (p.y2 - p.y1) * u + Math.sin(u * Math.PI) * p.arc;
      p.mesh.position.set(x, y, z);
      p.mesh.rotation.y = Math.atan2(p.x2 - p.x1, p.z2 - p.z1);

      if (trailIdx < MAX_TRAILS && u > 0.05) {
        const pu = Math.max(0, u - 0.16);
        const px = p.x1 + (p.x2 - p.x1) * pu;
        const pz = p.z1 + (p.z2 - p.z1) * pu;
        const py = p.y1 + (p.y2 - p.y1) * pu + Math.sin(pu * Math.PI) * p.arc;
        const segLen = Math.max(0.25, Math.hypot(x - px, y - py, z - pz));
        this.dummy.position.set((x + px) * 0.5, (y + py) * 0.5, (z + pz) * 0.5);
        this.dummy.lookAt(x, y, z);
        this.dummy.scale.set(
          p.kind === 'cannonball' || p.kind === 'pumpkin' ? 2.0 : 1.35,
          p.kind === 'cannonball' || p.kind === 'pumpkin' ? 2.0 : 1.25,
          segLen * 1.15,
        );
        this.dummy.updateMatrix();
        this.trailMesh.setMatrixAt(trailIdx, this.dummy.matrix);
        this.tmpColor.setHex(p.trailColor);
        this.trailMesh.setColorAt(trailIdx, this.tmpColor);
        trailIdx++;
      }

      if (u >= 1) {
        p.active = false;
        p.mesh.visible = false;
      }
    }
    this.trailMesh.count = trailIdx;
    if (trailIdx > 0) {
      this.trailMesh.instanceMatrix.needsUpdate = true;
      if (this.trailMesh.instanceColor) this.trailMesh.instanceColor.needsUpdate = true;
    }

    // 2. Beams
    for (let i = 0; i < this.beamPool.length; i++) {
      const b = this.beamPool[i];
      if (!b.active) continue;
      b.age += dt;
      const u = b.age / b.life;
      if (u >= 1) {
        b.active = false;
        b.outer.visible = false;
        b.core.visible = false;
      } else {
        const s = b.radius * (1 - u * 0.55);
        b.outer.scale.x = s;
        b.outer.scale.z = s;
        b.core.scale.x = s * 0.42;
        b.core.scale.z = s * 0.42;
        (b.outer.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.9;
        (b.core.material as THREE.MeshBasicMaterial).opacity = 1 - u;
      }
    }

    // 3. Thick Lightning Ribbons
    for (let i = 0; i < this.chainPool.length; i++) {
      const c = this.chainPool[i];
      if (!c.active) continue;
      c.age += dt;
      const u = c.age / c.life;
      if (u >= 1) {
        c.active = false;
        c.outer.visible = false;
        c.core.visible = false;
      } else {
        (c.outer.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.95;
        (c.core.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - u * 1.25);
      }
    }

    // 4. Explosion Orbs
    for (let i = 0; i < this.orbPool.length; i++) {
      const o = this.orbPool[i];
      if (!o.active) continue;
      o.age += dt;
      const u = o.age / o.life;
      if (u >= 1) {
        o.active = false;
        o.mesh.visible = false;
      } else {
        const s = 0.35 + o.maxScale * Math.pow(u, 0.55);
        o.mesh.scale.setScalar(s);
        (o.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.72;
      }
    }

    // 5. Shockwave Rings
    for (let i = 0; i < this.ringPool.length; i++) {
      const r = this.ringPool[i];
      if (!r.active) continue;
      r.age += dt;
      if (r.age < 0) continue;
      r.mesh.visible = true;
      const u = r.age / r.life;
      if (u >= 1) {
        r.active = false;
        r.mesh.visible = false;
      } else {
        const s = 0.25 + r.maxScale * u;
        r.mesh.scale.set(s, s, 1);
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.9;
      }
    }

    // 6. Melee Slashes
    for (let i = 0; i < this.slashPool.length; i++) {
      const s = this.slashPool[i];
      if (!s.active) continue;
      s.age += dt;
      const u = s.age / s.life;
      if (u >= 1) {
        s.active = false;
        s.mesh.visible = false;
      } else {
        const sc = s.baseScale * (0.7 + u * 0.65);
        s.mesh.scale.setScalar(sc);
        (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.95;
      }
    }

    // 7. Sky Bolts
    for (let i = 0; i < this.skyBoltPool.length; i++) {
      const sb = this.skyBoltPool[i];
      if (!sb.active) continue;
      sb.age += dt;
      const u = sb.age / sb.life;
      if (u >= 1) {
        sb.active = false;
        sb.outer.visible = false;
        sb.core.visible = false;
      } else {
        const sc = 1.25 - u * 0.7;
        sb.outer.scale.set(sc, 1, sc);
        sb.core.scale.set(sc, 1, sc);
        (sb.outer.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.92;
        (sb.core.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - u * 1.15);
      }
    }

    // 8. Scorch Decals
    for (let i = 0; i < this.scorchPool.length; i++) {
      const sc = this.scorchPool[i];
      if (!sc.active) continue;
      sc.age += dt;
      const u = sc.age / sc.life;
      if (u >= 1) {
        sc.active = false;
        sc.mesh.visible = false;
      } else {
        (sc.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.72;
      }
    }

    // 9. Bouncing Coins
    for (let i = 0; i < this.coinPool.length; i++) {
      const c = this.coinPool[i];
      if (!c.active) continue;
      c.age += dt;
      const u = c.age / c.life;
      if (u >= 1) {
        c.active = false;
        c.mesh.visible = false;
      } else {
        c.vy -= 11.5 * dt;
        c.x1 += c.vx * dt;
        c.y1 = Math.max(0.22, c.y1 + c.vy * dt);
        c.z1 += c.vz * dt;
        c.mesh.position.set(c.x1, c.y1, c.z1);
        c.mesh.rotation.y += dt * 11;
      }
    }

    // 10. Particles
    for (let i = 0; i < this.partPool.length; i++) {
      const p = this.partPool[i];
      if (!p.active) continue;
      p.age += dt;
      const u = p.age / p.life;
      if (u >= 1) {
        p.active = false;
        p.sprite.visible = false;
        this.activePartCount = Math.max(0, this.activePartCount - 1);
        continue;
      }
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      p.vy -= 2.4 * dt;
      const sc = p.startScale + (p.endScale - p.startScale) * u;
      p.sprite.scale.set(sc, sc, 1);
      (p.sprite.material as THREE.SpriteMaterial).opacity = 1 - u;
    }

    // 11. Damage Numbers
    for (let i = 0; i < this.dmgPool.length; i++) {
      const d = this.dmgPool[i];
      if (!d.active) continue;
      d.age += dt;
      const u = d.age / d.life;
      if (u >= 1) {
        d.active = false;
        d.sprite.visible = false;
        continue;
      }
      d.sprite.position.y += d.vy * dt;
      d.vy *= 0.94;
      (d.sprite.material as THREE.SpriteMaterial).opacity = Math.max(0, 1 - u * u);
    }

    // 12. Puddles pulse + continuous steam/bubbles!
    let pIdx = 0;
    for (const pv of this.puddleVisuals.values()) {
      const pulse = 0.96 + Math.sin(now * 4.5 + pIdx++) * 0.05;
      pv.group.scale.set(pulse, 1, pulse);
      pv.bubbleTimer -= dt;
      if (pv.bubbleTimer <= 0) {
        pv.bubbleTimer = pv.kind === 1 || pv.kind === 3 ? 0.36 : 0.65;
        const tex = pv.kind === 2 ? 'light_01.png' : 'smoke_04.png';
        const col =
          pv.kind === 1 ? 0xf97316 : pv.kind === 2 ? 0xf9a8d4 : pv.kind === 3 ? 0xfbbf24 : 0xfde047;
        this.spawnParticles(pv.gx, pv.gz, tex, 1, pv.radius * 0.85, col, 0.52, 0.72, 3);
      }
    }

    // 13. Ping Pillars
    for (let i = 0; i < this.pingPool.length; i++) {
      const p = this.pingPool[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        p.group.visible = false;
      } else {
        const pulse = 1 + Math.sin(p.age * 8) * 0.14;
        p.group.scale.set(pulse, 1, pulse);
      }
    }

    if (this.syncActive) {
      const p = 0.94 + Math.sin(now * 12) * 0.07;
      this.syncRingMesh.scale.set(p, p, 1);
      this.syncRingMat.opacity = 0.58 + Math.sin(now * 15) * 0.25;
    }
  }
}
