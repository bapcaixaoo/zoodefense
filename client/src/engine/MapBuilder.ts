import * as THREE from 'three';
import {
  BUILD_SLOTS,
  GATE_POS,
  GRID_H,
  GRID_W,
  RIVER_COLS,
  SPAWN_LANE_A,
  SPAWN_LANE_B,
  TILE_SIZE,
  getAllRoadCells,
  gridToWorld,
  isRiverCell,
} from '@zoo/shared';
import type { AssetManager } from './AssetManager';
import { HAS_SKYBOX_TEXTURE } from './assetFlags';

export interface MapBuildResult {
  root: THREE.Group;
  slotMeshes: THREE.Mesh[];
  groundPlane: THREE.Mesh;
}

interface AtmosphereColors {
  top: THREE.Color;
  horizon: THREE.Color;
  bottom: THREE.Color;
  fog: THREE.Color;
  dir: THREE.Color;
  hemiSky: THREE.Color;
  dirIntensity: number;
}

const ATMOSPHERE_PALETTES: AtmosphereColors[] = [
  // Morning (W1-5)
  {
    top: new THREE.Color('#2ea8f2'),
    horizon: new THREE.Color('#c7eeff'),
    bottom: new THREE.Color('#86efac'),
    fog: new THREE.Color('#c2e8fc'),
    dir: new THREE.Color('#fffbeb'),
    hemiSky: new THREE.Color('#f8fafc'),
    dirIntensity: 1.25,
  },
  // Sunny Gold (W6-10)
  {
    top: new THREE.Color('#0ea5e9'),
    horizon: new THREE.Color('#fef3c7'),
    bottom: new THREE.Color('#a3e635'),
    fog: new THREE.Color('#e0f2fe'),
    dir: new THREE.Color('#fef08a'),
    hemiSky: new THREE.Color('#fef9c3'),
    dirIntensity: 1.32,
  },
  // Amber Sunset (W11-15)
  {
    top: new THREE.Color('#7c3aed'),
    horizon: new THREE.Color('#fdba74'),
    bottom: new THREE.Color('#fb923c'),
    fog: new THREE.Color('#fed7aa'),
    dir: new THREE.Color('#fed7aa'),
    hemiSky: new THREE.Color('#ffedd5'),
    dirIntensity: 1.15,
  },
  // Twilight Finale (W16-20+)
  {
    top: new THREE.Color('#1e1b4b'),
    horizon: new THREE.Color('#fb7185'),
    bottom: new THREE.Color('#312e81'),
    fog: new THREE.Color('#4c1d95'),
    dir: new THREE.Color('#fecdd3'),
    hemiSky: new THREE.Color('#c4b5fd'),
    dirIntensity: 1.08,
  },
];

const BOSS_TINT = new THREE.Color('#be123c');

export class MapBuilder {
  private skyMat: THREE.ShaderMaterial | null = null;
  private waterRipples: THREE.Mesh[] = [];
  private gateShieldMeshes: THREE.Mesh[] = [];
  private pollenPoints: THREE.Points | null = null;
  private pollenPositions: Float32Array | null = null;
  private swayProps: THREE.Object3D[] = [];
  private targetTop = new THREE.Color('#2ea8f2');
  private targetHorizon = new THREE.Color('#c7eeff');
  private targetBottom = new THREE.Color('#86efac');
  private targetFog = new THREE.Color('#c2e8fc');
  private targetDir = new THREE.Color('#fffbeb');
  private targetHemi = new THREE.Color('#f8fafc');
  private currentGateShields = 0;

  public build(assets: AssetManager, scene: THREE.Scene): MapBuildResult {
    const root = new THREE.Group();
    scene.add(root);

    // Sky dome with smooth Time-of-Day shader transitions
    if (HAS_SKYBOX_TEXTURE) {
      const tex = assets.loadTexture('/assets/skybox/skybox-day.png');
      const skyGeo = new THREE.SphereGeometry(120, 20, 12);
      const skyMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false });
      root.add(new THREE.Mesh(skyGeo, skyMat));
    } else {
      const skyGeo = new THREE.SphereGeometry(120, 16, 12);
      this.skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          topColor: { value: new THREE.Color('#2ea8f2') },
          horizonColor: { value: new THREE.Color('#c7eeff') },
          bottomColor: { value: new THREE.Color('#86efac') },
        },
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 topColor;
          uniform vec3 horizonColor;
          uniform vec3 bottomColor;
          varying vec3 vWorldPos;
          void main() {
            float h = normalize(vWorldPos).y;
            vec3 col = h >= 0.0
              ? mix(horizonColor, topColor, pow(h, 0.55))
              : mix(horizonColor, bottomColor, pow(-h, 0.4));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      });
      root.add(new THREE.Mesh(skyGeo, this.skyMat));
    }

    const groundPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(GRID_W * TILE_SIZE, GRID_H * TILE_SIZE),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    groundPlane.rotation.x = -Math.PI / 2;
    groundPlane.position.y = 0.02;
    root.add(groundPlane);

    const underSlab = new THREE.Mesh(
      new THREE.BoxGeometry(GRID_W * TILE_SIZE + 4.4, 1.25, GRID_H * TILE_SIZE + 4.4),
      new THREE.MeshLambertMaterial({ color: 0x356936 }),
    );
    underSlab.position.y = -0.68;
    root.add(underSlab);

    const roadCells = getAllRoadCells();
    const roadSet = new Set(roadCells.map((c) => `${c.gx},${c.gz}`));
    const slotSet = new Set(BUILD_SLOTS.map((s) => `${s.gx},${s.gz}`));

    const grassMats: THREE.Matrix4[] = [];
    const riverMats: THREE.Matrix4[] = [];
    const straightMats: THREE.Matrix4[] = [];
    const bendMats: THREE.Matrix4[] = [];
    const splitMats: THREE.Matrix4[] = [];
    const treeOakMats: THREE.Matrix4[] = [];
    const treePineMats: THREE.Matrix4[] = [];
    const bushMats: THREE.Matrix4[] = [];
    const rockMats: THREE.Matrix4[] = [];
    const fenceMats: THREE.Matrix4[] = [];

    const dummy = new THREE.Object3D();

    for (let gx = 0; gx < GRID_W; gx++) {
      for (let gz = 0; gz < GRID_H; gz++) {
        const key = `${gx},${gz}`;
        const w = gridToWorld(gx, gz);
        if (isRiverCell(gx, gz)) {
          dummy.position.set(w.x, -0.06, w.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(2.02, 1.0, 2.02);
          dummy.updateMatrix();
          riverMats.push(dummy.matrix.clone());
        } else if (!roadSet.has(key)) {
          dummy.position.set(w.x, 0, w.z);
          dummy.rotation.set(0, ((gx * 7 + gz * 13) % 4) * (Math.PI / 2), 0);
          dummy.scale.set(2.01, 1.0, 2.01);
          dummy.updateMatrix();
          grassMats.push(dummy.matrix.clone());
        }

        const isBorder = gx === 0 || gx === GRID_W - 1 || gz === 0 || gz === GRID_H - 1;
        if (isBorder && !roadSet.has(key) && !isRiverCell(gx, gz) && !slotSet.has(key)) {
          const hash = (gx * 31 + gz * 17) % 11;
          dummy.position.set(w.x + ((hash % 3) - 1) * 0.2, 0.05, w.z);
          dummy.rotation.set(0, hash * 0.7, 0);
          const sc = 1.4 + (hash % 3) * 0.25;
          dummy.scale.set(sc, sc, sc);
          dummy.updateMatrix();
          if (hash < 4) treeOakMats.push(dummy.matrix.clone());
          else if (hash < 8) treePineMats.push(dummy.matrix.clone());
          else if (hash < 10) bushMats.push(dummy.matrix.clone());
          else rockMats.push(dummy.matrix.clone());
        } else if (
          !isBorder &&
          !roadSet.has(key) &&
          !isRiverCell(gx, gz) &&
          !slotSet.has(key) &&
          gx > 11 &&
          (gz <= 3 || gz >= 12)
        ) {
          const hash = (gx * 19 + gz * 29) % 13;
          if (hash < 3) {
            dummy.position.set(w.x, 0.05, w.z);
            dummy.rotation.set(0, hash * 1.1, 0);
            dummy.scale.set(1.2, 1.2, 1.2);
            dummy.updateMatrix();
            bushMats.push(dummy.matrix.clone());
          } else if (hash === 4) {
            dummy.position.set(w.x, 0.05, w.z);
            dummy.rotation.set(0, hash * 0.8, 0);
            dummy.scale.set(1.3, 1.3, 1.3);
            dummy.updateMatrix();
            rockMats.push(dummy.matrix.clone());
          }
        }
      }
    }

    for (const fz of [6, 7, 9, 10]) {
      const w = gridToWorld(20, fz);
      dummy.position.set(w.x + 0.3, 0.05, w.z);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.scale.set(1.9, 1.6, 1.6);
      dummy.updateMatrix();
      fenceMats.push(dummy.matrix.clone());
    }

    for (const c of roadCells) {
      const w = gridToWorld(c.gx, c.gz);
      const count = (c.n ? 1 : 0) + (c.s ? 1 : 0) + (c.e ? 1 : 0) + (c.w ? 1 : 0);
      if (c.isBridge) {
        const bridgeClone = assets.getClone('/assets/models/nature/bridge_wood.glb');
        if (bridgeClone) {
          bridgeClone.position.set(w.x, 0.14, w.z);
          bridgeClone.rotation.set(0, Math.PI / 2, 0);
          bridgeClone.scale.set(2.0, 1.3, 1.9);
          root.add(bridgeClone);
        }
        continue;
      }

      dummy.position.set(w.x, 0.02, w.z);
      dummy.scale.set(2.02, 1.0, 2.02);

      if (count >= 3) {
        let rot = 0;
        if (!c.w) rot = 0;
        else if (!c.e) rot = Math.PI;
        else if (!c.n) rot = -Math.PI / 2;
        else if (!c.s) rot = Math.PI / 2;
        dummy.rotation.set(0, rot, 0);
        dummy.updateMatrix();
        splitMats.push(dummy.matrix.clone());
      } else if ((c.n && c.s) || (c.e && c.w) || count <= 1) {
        const rot = c.e || c.w ? Math.PI / 2 : 0;
        dummy.rotation.set(0, rot, 0);
        dummy.updateMatrix();
        straightMats.push(dummy.matrix.clone());
      } else {
        let rot = 0;
        if (c.n && c.e) rot = 0;
        else if (c.e && c.s) rot = -Math.PI / 2;
        else if (c.s && c.w) rot = Math.PI;
        else if (c.w && c.n) rot = Math.PI / 2;
        dummy.rotation.set(0, rot, 0);
        dummy.updateMatrix();
        bendMats.push(dummy.matrix.clone());
      }
    }

    const addInstanced = (
      url: string,
      matrices: THREE.Matrix4[],
      fallbackColor: number,
      fallbackGeo: THREE.BufferGeometry,
    ) => {
      if (matrices.length === 0) return;
      const info = assets.getFirstMeshInfo(url);
      const geo = info ? info.geometry : fallbackGeo;
      const mat = info ? info.material : new THREE.MeshLambertMaterial({ color: fallbackColor });
      const im = new THREE.InstancedMesh(geo, mat, matrices.length);
      for (let i = 0; i < matrices.length; i++) im.setMatrixAt(i, matrices[i]);
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false;
      root.add(im);
    };

    const flatBox = new THREE.BoxGeometry(1, 0.1, 1);
    addInstanced('/assets/models/nature/ground_grass.glb', grassMats, 0x5ea84f, flatBox);
    addInstanced('/assets/models/nature/ground_riverStraight.glb', riverMats, 0x38bdf8, flatBox);
    addInstanced('/assets/models/nature/ground_pathStraight.glb', straightMats, 0xc8a165, flatBox);
    addInstanced('/assets/models/nature/ground_pathBend.glb', bendMats, 0xc8a165, flatBox);
    addInstanced('/assets/models/nature/ground_pathSplit.glb', splitMats, 0xc8a165, flatBox);
    addInstanced('/assets/models/nature/tree_oak.glb', treeOakMats, 0x2e7d32, new THREE.ConeGeometry(0.6, 1.8, 6));
    addInstanced('/assets/models/nature/tree_pineDefaultA.glb', treePineMats, 0x1b5e20, new THREE.ConeGeometry(0.5, 2.0, 6));
    addInstanced('/assets/models/nature/plant_bush.glb', bushMats, 0x4caf50, new THREE.SphereGeometry(0.4, 6, 5));
    addInstanced('/assets/models/nature/rock_smallA.glb', rockMats, 0x78909c, new THREE.DodecahedronGeometry(0.4));
    addInstanced('/assets/models/nature/fence_planks.glb', fenceMats, 0x8d6e63, new THREE.BoxGeometry(1, 0.5, 0.15));

    // Crisp warm path ribbon overlay
    const roadMat = new THREE.MeshLambertMaterial({ color: 0xe2c391 });
    for (const c of roadCells) {
      if (c.isBridge) continue;
      const w = gridToWorld(c.gx, c.gz);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.06, 1.78), roadMat);
      pad.position.set(w.x, 0.04, w.z);
      root.add(pad);
    }

    // Animated River with flowing shimmer crests
    const waterMat = new THREE.MeshLambertMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.86,
    });
    for (const rx of RIVER_COLS) {
      const w = gridToWorld(rx, 7.5);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE, 0.14, GRID_H * TILE_SIZE), waterMat);
      strip.position.set(w.x, -0.02, w.z);
      root.add(strip);
    }
    const rippleMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    for (let i = 0; i < 10; i++) {
      const rx = RIVER_COLS[i % 2];
      const w = gridToWorld(rx, (i * 1.6) % GRID_H);
      const rip = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.24), rippleMat);
      rip.rotation.x = -Math.PI / 2;
      rip.position.set(w.x, 0.07, w.z);
      this.waterRipples.push(rip);
      root.add(rip);
    }

    // Spawn markers (Lane A North & Lane B South) + swaying banners
    for (const [sp, col] of [
      [SPAWN_LANE_A, 0x3b82f6],
      [SPAWN_LANE_B, 0xf59e0b],
    ] as const) {
      const w = gridToWorld(sp.gx, sp.gz);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.62, 0.98, 22),
        new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(w.x, 0.1, w.z);
      root.add(ring);

      const banner = assets.getClone('/assets/models/mini-dungeon/banner.glb');
      if (banner) {
        banner.position.set(w.x - 0.85, 0.08, w.z - 0.7);
        banner.scale.setScalar(1.3);
        root.add(banner);
        this.swayProps.push(banner);
      }
    }

    // Zoo Gate at (20, 8) + flanking decorative banners + 3-layer Energy Shield Barrier
    const gateW = gridToWorld(GATE_POS.gx, GATE_POS.gz);
    const gateModel = assets.getClone('/assets/models/mini-dungeon/gate.glb');
    if (gateModel) {
      gateModel.position.set(gateW.x + 0.35, 0.08, gateW.z);
      gateModel.rotation.y = -Math.PI / 2;
      gateModel.scale.set(2.5, 2.6, 2.5);
      root.add(gateModel);
    }
    for (const bz of [-1.45, 1.45]) {
      const gb = assets.getClone('/assets/models/mini-dungeon/banner.glb');
      if (gb) {
        gb.position.set(gateW.x + 0.2, 0.08, gateW.z + bz);
        gb.scale.setScalar(1.25);
        root.add(gb);
        this.swayProps.push(gb);
      }
    }
    for (let i = 0; i < 3; i++) {
      const shield = new THREE.Mesh(
        new THREE.CylinderGeometry(1.45 + i * 0.3, 1.45 + i * 0.3, 2.5, 16, 1, true, Math.PI * 0.55, Math.PI * 0.9),
        new THREE.MeshBasicMaterial({
          color: i === 2 ? 0xfacc15 : 0x38bdf8,
          transparent: true,
          opacity: 0.28 + i * 0.08,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      shield.position.set(gateW.x + 0.15, 1.35, gateW.z);
      shield.rotation.y = Math.PI;
      shield.visible = false;
      this.gateShieldMeshes.push(shield);
      root.add(shield);
    }

    // Lively corner park props (extra crops & barrels using existing assets)
    const barrelW = gridToWorld(19, 6);
    const br = assets.getClone('/assets/models/mini-dungeon/barrel.glb');
    if (br) {
      br.position.set(barrelW.x, 0.06, barrelW.z);
      br.scale.setScalar(1.0);
      root.add(br);
    }
    const pumpW = gridToWorld(19, 10);
    const pk = assets.getClone('/assets/models/nature/crop_pumpkin.glb');
    if (pk) {
      pk.position.set(pumpW.x, 0.06, pumpW.z);
      pk.scale.setScalar(1.4);
      root.add(pk);
    }

    // Floating sunbeam pollen motes (Zero-GC Points buffer)
    const count = 36;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 40;
      positions[i * 3 + 1] = 0.8 + Math.random() * 4.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 28;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xfef08a,
      size: 0.34,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.pollenPositions = positions;
    this.pollenPoints = new THREE.Points(pGeo, pMat);
    root.add(this.pollenPoints);

    // 24 Fixed Build Slots
    const slotMeshes: THREE.Mesh[] = [];
    for (const s of BUILD_SLOTS) {
      const w = gridToWorld(s.gx, s.gz);
      const zoneColor =
        s.zone === 'north' ? 0x38bdf8 : s.zone === 'south' ? 0xfb923c : 0xfacc15;

      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.98, 0.98, 0.25, 16),
        new THREE.MeshBasicMaterial({
          color: zoneColor,
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
        }),
      );
      hitMesh.position.set(w.x, 0.1, w.z);
      hitMesh.userData = { slotIdx: s.idx };
      root.add(hitMesh);
      slotMeshes.push(hitMesh);

      const sel = assets.getClone('/assets/models/tower-defense/selection-a.glb');
      if (sel) {
        sel.position.set(w.x, 0.09, w.z);
        sel.scale.set(1.55, 1.0, 1.55);
        root.add(sel);
      }

      const border = new THREE.Mesh(
        new THREE.RingGeometry(0.76, 0.88, 18),
        new THREE.MeshBasicMaterial({ color: zoneColor, side: THREE.DoubleSide }),
      );
      border.rotation.x = -Math.PI / 2;
      border.position.set(w.x, 0.11, w.z);
      root.add(border);
    }

    return { root, slotMeshes, groundPlane };
  }

  public setGateShields(count: number): void {
    this.currentGateShields = Math.max(0, Math.min(3, count));
    for (let i = 0; i < this.gateShieldMeshes.length; i++) {
      this.gateShieldMeshes[i].visible = i < this.currentGateShields;
    }
  }

  public setAtmosphere(
    wave: number,
    hasBoss: boolean,
    dt: number,
    scene: THREE.Scene,
    dirLight: THREE.DirectionalLight | null,
    hemiLight: THREE.HemisphereLight | null,
  ): void {
    const idx = wave <= 5 ? 0 : wave <= 10 ? 1 : wave <= 15 ? 2 : 3;
    const pal = ATMOSPHERE_PALETTES[idx];
    this.targetTop.copy(pal.top);
    this.targetHorizon.copy(pal.horizon);
    this.targetBottom.copy(pal.bottom);
    this.targetFog.copy(pal.fog);
    this.targetDir.copy(pal.dir);
    this.targetHemi.copy(pal.hemiSky);

    if (hasBoss) {
      this.targetTop.lerp(BOSS_TINT, 0.35);
      this.targetHorizon.lerp(BOSS_TINT, 0.28);
      this.targetFog.lerp(BOSS_TINT, 0.22);
      this.targetDir.lerp(new THREE.Color('#fda4af'), 0.35);
    }

    const k = Math.min(1, dt * 1.4);
    if (this.skyMat) {
      this.skyMat.uniforms.topColor.value.lerp(this.targetTop, k);
      this.skyMat.uniforms.horizonColor.value.lerp(this.targetHorizon, k);
      this.skyMat.uniforms.bottomColor.value.lerp(this.targetBottom, k);
    }
    if (scene.fog && scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.lerp(this.targetFog, k);
    }
    if (scene.background instanceof THREE.Color) {
      scene.background.lerp(this.targetHorizon, k);
    }
    if (dirLight) {
      dirLight.color.lerp(this.targetDir, k);
      dirLight.intensity += (pal.dirIntensity - dirLight.intensity) * k;
    }
    if (hemiLight) {
      hemiLight.color.lerp(this.targetHemi, k);
    }
  }

  public update(dt: number, ultraLight: boolean): void {
    const t = performance.now() * 0.001;

    // Flowing water ripples along +Z
    for (let i = 0; i < this.waterRipples.length; i++) {
      const r = this.waterRipples[i];
      r.position.z += dt * 1.8;
      if (r.position.z > 15.2) r.position.z = -15.2;
    }

    // Swaying banners
    for (let i = 0; i < this.swayProps.length; i++) {
      this.swayProps[i].rotation.z = Math.sin(t * 2.5 + i * 1.3) * 0.05;
    }

    // Pulsing Gate energy shields
    for (let i = 0; i < this.gateShieldMeshes.length; i++) {
      const s = this.gateShieldMeshes[i];
      if (!s.visible) continue;
      (s.material as THREE.MeshBasicMaterial).opacity =
        0.24 + i * 0.06 + Math.sin(t * 4.5 + i) * 0.08;
    }

    // Floating pollen motes (disabled in ultraLight mode)
    if (this.pollenPoints && this.pollenPositions) {
      this.pollenPoints.visible = !ultraLight;
      if (!ultraLight) {
        for (let i = 0; i < this.pollenPositions.length; i += 3) {
          this.pollenPositions[i] += Math.sin(t * 0.8 + i) * dt * 0.25;
          this.pollenPositions[i + 1] += Math.cos(t * 1.1 + i * 0.5) * dt * 0.14;
          if (this.pollenPositions[i + 1] < 0.7) this.pollenPositions[i + 1] = 4.6;
          if (this.pollenPositions[i + 1] > 5.0) this.pollenPositions[i + 1] = 1.0;
        }
        (this.pollenPoints.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate =
          true;
      }
    }
  }
}
