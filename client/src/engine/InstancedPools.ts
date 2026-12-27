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

interface ChainBolt {
  line: THREE.Line;
  age: number;
  life: number;
}

interface SkyBolt {
  mesh: THREE.Mesh;
  age: number;
  life: number;
}

interface ScorchDecal {
  mesh: THREE.Mesh;
  age: number;
  life: number;
}

interface RingWave {
  mesh: THREE.Mesh;
  age: number;
  life: number;
  maxScale: number;
}

interface PingEffect {
  group: THREE.Group;
  age: number;
  life: number;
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

export class InstancedPools {
  private group = new THREE.Group();
  private assets: AssetManager;

  private projPool: ProjSlot[] = [];
  private partPool: ParticleSlot[] = [];
  private dmgPool: DmgNumSlot[] = [];
  private chainBolts: ChainBolt[] = [];
  private skyBolts: SkyBolt[] = [];
  private scorches: ScorchDecal[] = [];
  private rings: RingWave[] = [];
  private pings: PingEffect[] = [];
  private puddlesGroup = new THREE.Group();
  private puddleMeshes = new Map<number, THREE.Mesh>();
  private syncRingGroup = new THREE.Group();
  private syncRingMesh: THREE.Mesh;
  private syncRingMat: THREE.MeshBasicMaterial;
  private syncActive = false;

  constructor(scene: THREE.Scene, assets: AssetManager) {
    this.assets = assets;
    scene.add(this.group);
    this.group.add(this.puddlesGroup);

    const fallbackGeo = new THREE.SphereGeometry(0.18, 6, 5);
    const fallbackMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    for (let i = 0; i < 120; i++) {
      const m = new THREE.Mesh(fallbackGeo, fallbackMat);
      m.visible = false;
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
        dur: 0.25,
        arc: 0.4,
        kind: 'arrow',
      });
    }

    const defaultTex = assets.getParticleTexture('spark_05.png');
    for (let i = 0; i < 220; i++) {
      const mat = new THREE.SpriteMaterial({
        map: defaultTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      this.group.add(sp);
      this.partPool.push({
        active: false,
        sprite: sp,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 0.5,
        startScale: 0.8,
        endScale: 0.1,
      });
    }

    for (let i = 0; i < 28; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 48;
      const ctx = canvas.getContext('2d')!;
      const tex = new THREE.CanvasTexture(canvas);
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      sp.scale.set(1.6, 0.6, 1);
      sp.renderOrder = 22;
      this.group.add(sp);
      this.dmgPool.push({
        active: false,
        sprite: sp,
        canvas,
        ctx,
        tex,
        age: 0,
        life: 0.8,
        vy: 1.8,
      });
    }

    this.syncRingMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.syncRingMesh = new THREE.Mesh(new THREE.RingGeometry(8.5, 9.0, 40), this.syncRingMat);
    this.syncRingMesh.rotation.x = -Math.PI / 2;
    this.syncRingMesh.position.y = 0.18;
    this.syncRingGroup.add(this.syncRingMesh);
    this.syncRingGroup.visible = false;
    this.group.add(this.syncRingGroup);
  }

  public spawnProjectile(gx1: number, gz1: number, gx2: number, gz2: number, kind: string): void {
    const slot = this.projPool.find((p) => !p.active);
    if (!slot) return;
    const w1 = gridToWorld(gx1, gz1);
    const w2 = gridToWorld(gx2, gz2);

    if (slot.kind !== kind) {
      const url = PROJ_MODELS[kind];
      const info = url ? this.assets.getFirstMeshInfo(url) : null;
      if (info) {
        slot.mesh.geometry = info.geometry;
        slot.mesh.material = info.material;
      }
      slot.kind = kind;
    }

    const scaleMap: Record<string, number> = {
      arrow: 1.25,
      carrot: 1.15,
      bullet: 1.15,
      cannonball: 1.25,
      pumpkin: 0.95,
      snowflake: 0.95,
      honey: 0.92,
      peanut: 0.92,
      pot: 0.98,
      cake: 0.88,
      pie: 0.92,
    };
    const sc = scaleMap[kind] ?? 1.0;
    slot.mesh.scale.set(sc, sc, sc);
    slot.active = true;
    slot.x1 = w1.x;
    slot.y1 = 1.6;
    slot.z1 = w1.z;
    slot.x2 = w2.x;
    slot.y2 = 0.6;
    slot.z2 = w2.z;
    slot.t = 0;
    slot.dur = kind === 'bullet' ? 0.14 : kind === 'cannonball' || kind === 'pumpkin' ? 0.34 : 0.22;
    slot.arc = kind === 'cannonball' || kind === 'pumpkin' || kind === 'pot' || kind === 'cake' ? 1.85 : 0.35;
    slot.mesh.position.set(w1.x, 1.6, w1.z);
    slot.mesh.visible = true;
  }

  /**
   * True jagged multi-segment lightning bolt (core white + colored outer arc)!
   */
  public spawnChain(gx1: number, gz1: number, gx2: number, gz2: number, color = 0xa855f7): void {
    const w1 = gridToWorld(gx1, gz1);
    const w2 = gridToWorld(gx2, gz2);
    const segs = 6;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const jitter = i === 0 || i === segs ? 0 : 0.45;
      pts.push(
        new THREE.Vector3(
          w1.x + (w2.x - w1.x) * u + (Math.random() - 0.5) * jitter,
          1.5 + (0.8 - 1.5) * u + (Math.random() - 0.5) * jitter * 0.7,
          w1.z + (w2.z - w1.z) * u + (Math.random() - 0.5) * jitter,
        ),
      );
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const outer = new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1 }),
    );
    const core = new THREE.Line(
      geo.clone(),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 }),
    );
    this.group.add(outer);
    this.group.add(core);
    this.chainBolts.push({ line: outer, age: 0, life: 0.2 });
    this.chainBolts.push({ line: core, age: 0, life: 0.14 });
    this.spawnParticles(gx2, gz2, 'spark_05.png', 4, 1.0, 0xfff3b0, 0.3);
  }

  public spawnSkyBolt(gx: number, gz: number, color = 0xe879f9): void {
    const w = gridToWorld(gx, gz);
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.65, 18, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    mesh.position.set(w.x, 9, w.z);
    this.group.add(mesh);
    this.skyBolts.push({ mesh, age: 0, life: 0.36 });
    this.spawnParticles(gx, gz, 'star_07.png', 10, 1.8, 0xfef08a, 0.55, 1.15);
  }

  public spawnScorch(gx: number, gz: number, radiusCells = 1.6): void {
    if (this.scorches.length >= 16) {
      const old = this.scorches.shift()!;
      this.group.remove(old.mesh);
      old.mesh.geometry.dispose();
      (old.mesh.material as THREE.Material).dispose();
    }
    const w = gridToWorld(gx, gz);
    const r = radiusCells * 2.1;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(r, r),
      new THREE.MeshBasicMaterial({
        map: this.assets.getParticleTexture('scorch_01.png'),
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = Math.random() * Math.PI * 2;
    mesh.position.set(w.x, 0.095, w.z);
    this.group.add(mesh);
    this.scorches.push({ mesh, age: 0, life: 3.8 });
  }

  public spawnParticles(
    gx: number,
    gz: number,
    texName: string,
    count: number,
    spread = 1.2,
    color = 0xffffff,
    life = 0.45,
    startScale = 0.85,
  ): void {
    const w = gridToWorld(gx, gz);
    const tex = this.assets.getParticleTexture(texName);
    let spawned = 0;
    for (const p of this.partPool) {
      if (p.active) continue;
      p.active = true;
      const mat = p.sprite.material as THREE.SpriteMaterial;
      mat.map = tex;
      mat.color.setHex(color);
      mat.opacity = 1;
      p.sprite.position.set(
        w.x + (Math.random() - 0.5) * spread * 0.6,
        0.5 + Math.random() * 0.5,
        w.z + (Math.random() - 0.5) * spread * 0.6,
      );
      p.vx = (Math.random() - 0.5) * spread * 2.2;
      p.vy = 1.0 + Math.random() * 1.8;
      p.vz = (Math.random() - 0.5) * spread * 2.2;
      p.age = 0;
      p.life = life;
      p.startScale = startScale;
      p.endScale = 0.15;
      p.sprite.scale.set(startScale, startScale, 1);
      p.sprite.visible = true;
      spawned++;
      if (spawned >= count) break;
    }
  }

  public spawnDust(gx: number, gz: number): void {
    this.spawnParticles(gx, gz, 'dirt_02.png', 1, 0.35, 0xe7d5b8, 0.35, 0.45);
  }

  public spawnRing(gx: number, gz: number, radiusCells: number, color = 0x22d3ee, life = 0.42): void {
    const w = gridToWorld(gx, gz);
    const geo = new THREE.RingGeometry(0.75, 1.0, 32);
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(w.x, 0.16, w.z);
    mesh.scale.set(0.2, 0.2, 1);
    this.group.add(mesh);
    this.rings.push({ mesh, age: 0, life, maxScale: radiusCells * 2.0 });
  }

  public spawnDamageNumber(gx: number, gz: number, text: string, color: string): void {
    const slot = this.dmgPool.find((d) => !d.active);
    if (!slot) return;
    const w = gridToWorld(gx, gz);
    const ctx = slot.ctx;
    ctx.clearRect(0, 0, 128, 48);
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(text, 64, 24);
    ctx.fillStyle = color;
    ctx.fillText(text, 64, 24);
    slot.tex.needsUpdate = true;

    slot.active = true;
    slot.age = 0;
    slot.life = 0.85;
    slot.vy = 2.0;
    slot.sprite.position.set(w.x + (Math.random() - 0.5) * 0.6, 1.9, w.z);
    (slot.sprite.material as THREE.SpriteMaterial).opacity = 1;
    slot.sprite.visible = true;
  }

  public spawnPing(gx: number, gz: number, kind: PingKind): void {
    const w = gridToWorld(gx, gz);
    const g = new THREE.Group();
    g.position.set(w.x, 0.08, w.z);
    const col = PING_COLORS[kind];
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.45, 5.5, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.44,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    pillar.position.y = 2.75;
    g.add(pillar);

    const emoteTex = this.assets.getEmoteTexture(PING_EMOTES[kind]);
    const emoteSp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: emoteTex, transparent: true, depthTest: false }),
    );
    emoteSp.position.y = 3.2;
    emoteSp.scale.set(1.5, 1.5, 1);
    g.add(emoteSp);

    this.group.add(g);
    this.pings.push({ group: g, age: 0, life: 4.0 });
  }

  public syncPuddles(puddles: PuddleTuple[]): void {
    const alive = new Set<number>();
    for (const [id, gx100, gz100, rad10, kind] of puddles) {
      alive.add(id);
      if (!this.puddleMeshes.has(id)) {
        const w = gridToWorld(gx100 / 100, gz100 / 100);
        const r = (rad10 / 10) * 1.9;
        const color =
          kind === 1 ? 0xef4444 : kind === 2 ? 0xf9a8d4 : kind === 3 ? 0xf97316 : 0xf59e0b;
        const mesh = new THREE.Mesh(
          new THREE.CircleGeometry(r, 20),
          new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: kind === 3 ? 0.34 : 0.4,
            depthWrite: false,
          }),
        );
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(w.x, 0.1, w.z);
        this.puddlesGroup.add(mesh);
        this.puddleMeshes.set(id, mesh);
      }
    }
    for (const [id, mesh] of this.puddleMeshes) {
      if (!alive.has(id)) {
        this.puddlesGroup.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        this.puddleMeshes.delete(id);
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

    for (const p of this.projPool) {
      if (!p.active) continue;
      p.t += dt;
      const u = Math.min(1, p.t / p.dur);
      const x = p.x1 + (p.x2 - p.x1) * u;
      const z = p.z1 + (p.z2 - p.z1) * u;
      const y = p.y1 + (p.y2 - p.y1) * u + Math.sin(u * Math.PI) * p.arc;
      p.mesh.position.set(x, y, z);
      p.mesh.rotation.y = Math.atan2(p.x2 - p.x1, p.z2 - p.z1);
      if (u >= 1) {
        p.active = false;
        p.mesh.visible = false;
      }
    }

    for (const p of this.partPool) {
      if (!p.active) continue;
      p.age += dt;
      const u = p.age / p.life;
      if (u >= 1) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      p.vy -= 2.2 * dt;
      const sc = p.startScale + (p.endScale - p.startScale) * u;
      p.sprite.scale.set(sc, sc, 1);
      (p.sprite.material as THREE.SpriteMaterial).opacity = 1 - u;
    }

    for (const d of this.dmgPool) {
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

    for (let i = this.chainBolts.length - 1; i >= 0; i--) {
      const b = this.chainBolts[i];
      b.age += dt;
      if (b.age >= b.life) {
        this.group.remove(b.line);
        b.line.geometry.dispose();
        (b.line.material as THREE.Material).dispose();
        this.chainBolts.splice(i, 1);
      } else {
        (b.line.material as THREE.LineBasicMaterial).opacity = 1 - b.age / b.life;
      }
    }

    for (let i = this.skyBolts.length - 1; i >= 0; i--) {
      const sb = this.skyBolts[i];
      sb.age += dt;
      const u = sb.age / sb.life;
      if (u >= 1) {
        this.group.remove(sb.mesh);
        sb.mesh.geometry.dispose();
        (sb.mesh.material as THREE.Material).dispose();
        this.skyBolts.splice(i, 1);
      } else {
        const sc = 1 - u * 0.65;
        sb.mesh.scale.set(sc, 1, sc);
        (sb.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.92;
      }
    }

    for (let i = this.scorches.length - 1; i >= 0; i--) {
      const sc = this.scorches[i];
      sc.age += dt;
      const u = sc.age / sc.life;
      if (u >= 1) {
        this.group.remove(sc.mesh);
        sc.mesh.geometry.dispose();
        (sc.mesh.material as THREE.Material).dispose();
        this.scorches.splice(i, 1);
      } else {
        (sc.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.68;
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      const u = r.age / r.life;
      if (u >= 1) {
        this.group.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
      } else {
        const s = 0.2 + r.maxScale * u;
        r.mesh.scale.set(s, s, 1);
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.85;
      }
    }

    // Gentle pulsing on active puddles
    let pIdx = 0;
    for (const mesh of this.puddleMeshes.values()) {
      const pulse = 0.96 + Math.sin(now * 4 + pIdx++) * 0.04;
      mesh.scale.set(pulse, pulse, 1);
    }

    for (let i = this.pings.length - 1; i >= 0; i--) {
      const p = this.pings[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.group.remove(p.group);
        this.pings.splice(i, 1);
      } else {
        const pulse = 1 + Math.sin(p.age * 8) * 0.12;
        p.group.scale.set(pulse, 1, pulse);
      }
    }

    if (this.syncActive) {
      const p = 0.94 + Math.sin(performance.now() * 0.012) * 0.06;
      this.syncRingMesh.scale.set(p, p, 1);
      this.syncRingMat.opacity = 0.55 + Math.sin(performance.now() * 0.015) * 0.25;
    }
  }
}
