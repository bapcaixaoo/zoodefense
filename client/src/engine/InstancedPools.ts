import * as THREE from 'three';
import { gridToWorld, type PingKind, type PuddleTuple } from '@zoo/shared';
import type { AssetManager } from './AssetManager';

interface ProjSlot {
  active: boolean;
  mesh: THREE.Mesh | THREE.Group;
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

  // Zero-GC pools sized per design.md
  private projPool: ProjSlot[] = [];
  private partPool: ParticleSlot[] = [];
  private dmgPool: DmgNumSlot[] = [];
  private chainBolts: ChainBolt[] = [];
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

    // Pre-allocate 120 projectile slots (lightweight fallback spheres swapped to cached GLB visual)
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

    // Pre-allocate 200 particle billboards
    const defaultTex = assets.getParticleTexture('spark_05.png');
    for (let i = 0; i < 200; i++) {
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

    // Pre-allocate 25 floating damage number sprites
    for (let i = 0; i < 25; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 48;
      const ctx = canvas.getContext('2d')!;
      const tex = new THREE.CanvasTexture(canvas);
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      sp.scale.set(1.6, 0.6, 1);
      sp.renderOrder = 20;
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

    // Sync Ultimate 4.0s ground ring
    this.syncRingMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    });
    this.syncRingMesh = new THREE.Mesh(new THREE.RingGeometry(8.5, 9.0, 36), this.syncRingMat);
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

    // Reuse or update mesh if kind changed
    if (slot.kind !== kind) {
      const url = PROJ_MODELS[kind];
      const info = url ? this.assets.getFirstMeshInfo(url) : null;
      if (info && slot.mesh instanceof THREE.Mesh) {
        slot.mesh.geometry = info.geometry;
        slot.mesh.material = info.material;
      }
      slot.kind = kind;
    }

    const scaleMap: Record<string, number> = {
      arrow: 1.2,
      carrot: 1.1,
      bullet: 1.1,
      cannonball: 1.2,
      pumpkin: 0.9,
      snowflake: 0.9,
      honey: 0.9,
      peanut: 0.9,
      pot: 0.95,
      cake: 0.85,
      pie: 0.9,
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
    slot.arc = kind === 'cannonball' || kind === 'pumpkin' || kind === 'pot' || kind === 'cake' ? 1.8 : 0.35;
    slot.mesh.position.set(w1.x, 1.6, w1.z);
    slot.mesh.visible = true;
  }

  public spawnChain(gx1: number, gz1: number, gx2: number, gz2: number, color = 0xa855f7): void {
    const w1 = gridToWorld(gx1, gz1);
    const w2 = gridToWorld(gx2, gz2);
    const midX = (w1.x + w2.x) * 0.5 + (Math.random() - 0.5) * 0.6;
    const midZ = (w1.z + w2.z) * 0.5 + (Math.random() - 0.5) * 0.6;
    const pts = [
      new THREE.Vector3(w1.x, 1.5, w1.z),
      new THREE.Vector3(midX, 1.4, midZ),
      new THREE.Vector3(w2.x, 0.8, w2.z),
    ];
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1 });
    const line = new THREE.Line(geo, mat);
    this.group.add(line);
    this.chainBolts.push({ line, age: 0, life: 0.18 });
    this.spawnParticles(gx2, gz2, 'spark_05.png', 3, 1.0, 0xfff3b0, 0.32);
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

  public spawnRing(gx: number, gz: number, radiusCells: number, color = 0x22d3ee, life = 0.42): void {
    const w = gridToWorld(gx, gz);
    const geo = new THREE.RingGeometry(0.75, 1.0, 28);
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
        opacity: 0.42,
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
        const color = kind === 1 ? 0xef4444 : kind === 2 ? 0xf9a8d4 : 0xf59e0b;
        const mesh = new THREE.Mesh(
          new THREE.CircleGeometry(r, 18),
          new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.36,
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
    // Projectiles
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

    // Particles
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

    // Floating damage numbers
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

    // Chain bolts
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

    // Rings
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

    // Pings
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

    // Sync Ultimate pulse
    if (this.syncActive) {
      const p = 0.94 + Math.sin(performance.now() * 0.012) * 0.06;
      this.syncRingMesh.scale.set(p, p, 1);
      this.syncRingMat.opacity = 0.55 + Math.sin(performance.now() * 0.015) * 0.25;
    }
  }
}
