import * as THREE from 'three';
import {
  BUILD_SLOTS,
  GATE_POS,
  GRID_CZ,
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
  // Crisp Morning (W1-5)
  {
    top: new THREE.Color('#259cf0'),
    horizon: new THREE.Color('#d4f2ff'),
    bottom: new THREE.Color('#86efac'),
    fog: new THREE.Color('#c7ebfc'),
    dir: new THREE.Color('#fffbeb'),
    hemiSky: new THREE.Color('#f8fafc'),
    dirIntensity: 1.32,
  },
  // Golden Noon (W6-10)
  {
    top: new THREE.Color('#0284c7'),
    horizon: new THREE.Color('#fef3c7'),
    bottom: new THREE.Color('#a3e635'),
    fog: new THREE.Color('#e0f2fe'),
    dir: new THREE.Color('#fef08a'),
    hemiSky: new THREE.Color('#fef9c3'),
    dirIntensity: 1.38,
  },
  // Rich Amber Sunset (W11-15)
  {
    top: new THREE.Color('#6d28d9'),
    horizon: new THREE.Color('#fdba74'),
    bottom: new THREE.Color('#fb923c'),
    fog: new THREE.Color('#fed7aa'),
    dir: new THREE.Color('#fed7aa'),
    hemiSky: new THREE.Color('#ffedd5'),
    dirIntensity: 1.22,
  },
  // Blazing Twilight Finale (W16-20+)
  {
    top: new THREE.Color('#1e1b4b'),
    horizon: new THREE.Color('#fb7185'),
    bottom: new THREE.Color('#312e81'),
    fog: new THREE.Color('#581c87'),
    dir: new THREE.Color('#fecdd3'),
    hemiSky: new THREE.Color('#c4b5fd'),
    dirIntensity: 1.15,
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
  private targetTop = new THREE.Color('#259cf0');
  private targetHorizon = new THREE.Color('#d4f2ff');
  private targetBottom = new THREE.Color('#86efac');
  private targetFog = new THREE.Color('#c7ebfc');
  private targetDir = new THREE.Color('#fffbeb');
  private targetHemi = new THREE.Color('#f8fafc');
  private currentGateShields = 0;

  public build(assets: AssetManager, scene: THREE.Scene): MapBuildResult {
    const root = new THREE.Group();
    scene.add(root);

    // Sky dome with smooth Time-of-Day shader transitions
    if (HAS_SKYBOX_TEXTURE) {
      const tex = assets.loadTexture('/assets/skybox/skybox-day.png');
      const skyGeo = new THREE.SphereGeometry(140, 20, 12);
      const skyMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false });
      root.add(new THREE.Mesh(skyGeo, skyMat));
    } else {
      const skyGeo = new THREE.SphereGeometry(140, 16, 12);
      this.skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          topColor: { value: new THREE.Color('#259cf0') },
          horizonColor: { value: new THREE.Color('#d4f2ff') },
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

    // Lush multi-layered valley pedestal (soil cliff + grassy terrace)
    const earthSlab = new THREE.Mesh(
      new THREE.BoxGeometry(GRID_W * TILE_SIZE + 5.6, 2.2, GRID_H * TILE_SIZE + 5.6),
      new THREE.MeshLambertMaterial({ color: 0x5c4033 }),
    );
    earthSlab.position.y = -1.75;
    root.add(earthSlab);

    const grassSlab = new THREE.Mesh(
      new THREE.BoxGeometry(GRID_W * TILE_SIZE + 4.4, 0.85, GRID_H * TILE_SIZE + 4.4),
      new THREE.MeshLambertMaterial({ color: 0x3b7a38 }),
    );
    grassSlab.position.y = -0.5;
    root.add(grassSlab);

    const roadCells = getAllRoadCells();
    const roadSet = new Set(roadCells.map((c) => `${c.gx},${c.gz}`));
    const slotSet = new Set(BUILD_SLOTS.map((s) => `${s.gx},${s.gz}`));

    const grassMats: THREE.Matrix4[] = [];
    const riverMats: THREE.Matrix4[] = [];
    const straightMats: THREE.Matrix4[] = [];
    const bendMats: THREE.Matrix4[] = [];
    const splitMats: THREE.Matrix4[] = [];
    const roadPadMats: THREE.Matrix4[] = [];
    const roadTrimMats: THREE.Matrix4[] = [];
    const treeOakMats: THREE.Matrix4[] = [];
    const treePineMats: THREE.Matrix4[] = [];
    const bushMats: THREE.Matrix4[] = [];
    const rockMats: THREE.Matrix4[] = [];
    const fenceMats: THREE.Matrix4[] = [];
    const flowerMats: THREE.Matrix4[] = [];

    const dummy = new THREE.Object3D();

    for (let gx = 0; gx < GRID_W; gx++) {
      for (let gz = 0; gz < GRID_H; gz++) {
        const key = `${gx},${gz}`;
        const w = gridToWorld(gx, gz);
        if (isRiverCell(gx, gz)) {
          dummy.position.set(w.x, -0.14, w.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(2.04, 1.0, 2.04);
          dummy.updateMatrix();
          riverMats.push(dummy.matrix.clone());
        } else if (!roadSet.has(key)) {
          // Slight subtle terrace elevation near the outer rim
          const isRim = gx === 0 || gx === GRID_W - 1 || gz === 0 || gz === GRID_H - 1;
          dummy.position.set(w.x, isRim ? 0.14 : 0, w.z);
          dummy.rotation.set(0, ((gx * 7 + gz * 13) % 4) * (Math.PI / 2), 0);
          dummy.scale.set(2.02, isRim ? 1.5 : 1.0, 2.02);
          dummy.updateMatrix();
          grassMats.push(dummy.matrix.clone());
        }

        const isBorder = gx === 0 || gx === GRID_W - 1 || gz === 0 || gz === GRID_H - 1;
        if (isBorder && !roadSet.has(key) && !isRiverCell(gx, gz) && !slotSet.has(key)) {
          const hash = (gx * 31 + gz * 17) % 12;
          dummy.position.set(w.x + ((hash % 3) - 1) * 0.22, 0.22, w.z);
          dummy.rotation.set(0, hash * 0.7, 0);
          const sc = 1.55 + (hash % 3) * 0.3;
          dummy.scale.set(sc, sc, sc);
          dummy.updateMatrix();
          if (hash < 5) treeOakMats.push(dummy.matrix.clone());
          else if (hash < 9) treePineMats.push(dummy.matrix.clone());
          else if (hash < 11) bushMats.push(dummy.matrix.clone());
          else rockMats.push(dummy.matrix.clone());
        } else if (!isBorder && !roadSet.has(key) && !isRiverCell(gx, gz) && !slotSet.has(key)) {
          const nearRiver = RIVER_COLS.some((rc) => Math.abs(gx - rc) === 1);
          const hash = (gx * 19 + gz * 29) % 17;
          if (nearRiver && hash < 6) {
            dummy.position.set(w.x + ((hash % 3) - 1) * 0.45, 0.04, w.z + ((hash % 2) - 0.5) * 0.4);
            dummy.rotation.set(0, hash * 0.9, 0);
            const sc = 0.85 + (hash % 3) * 0.25;
            dummy.scale.set(sc, sc, sc);
            dummy.updateMatrix();
            rockMats.push(dummy.matrix.clone());
          } else if (hash === 0 || hash === 1) {
            dummy.position.set(w.x, 0.05, w.z);
            dummy.rotation.set(0, hash * 1.3, 0);
            dummy.scale.set(1.15, 1.15, 1.15);
            dummy.updateMatrix();
            bushMats.push(dummy.matrix.clone());
          } else if (hash >= 14) {
            // Wildflower tufts
            dummy.position.set(w.x + ((hash % 3) - 1) * 0.4, 0.14, w.z + ((gx % 3) - 1) * 0.3);
            dummy.rotation.set(0, hash * 0.6, 0);
            const sc = 0.9 + (hash % 2) * 0.3;
            dummy.scale.set(sc, sc, sc);
            dummy.updateMatrix();
            flowerMats.push(dummy.matrix.clone());
          }
        }
      }
    }

    // Wooden park fences flanking Zoo Gate at (23, 8)
    for (const fz of [5, 6, 7, 9, 10, 11]) {
      const w = gridToWorld(GATE_POS.gx, fz);
      dummy.position.set(w.x + 0.55, 0.06, w.z);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.scale.set(1.9, 1.7, 1.6);
      dummy.updateMatrix();
      fenceMats.push(dummy.matrix.clone());
    }
    // Small decorative fence framing the North/South spawn approaches
    for (const [fx, fz] of [
      [1, 1],
      [2, 0],
      [1, 15],
      [2, 16],
    ] as const) {
      const w = gridToWorld(fx, fz);
      dummy.position.set(w.x, 0.08, w.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1.7, 1.5, 1.5);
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
          bridgeClone.scale.set(2.05, 1.4, 2.0);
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

      // Instanced warm road pad + stone curb trim (replaces 50 individual Meshes!)
      dummy.position.set(w.x, 0.04, w.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1.78, 0.06, 1.78);
      dummy.updateMatrix();
      roadPadMats.push(dummy.matrix.clone());

      dummy.position.set(w.x, 0.02, w.z);
      dummy.scale.set(1.94, 0.05, 1.94);
      dummy.updateMatrix();
      roadTrimMats.push(dummy.matrix.clone());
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

    // Instanced road surface & curb border (2 draw calls total!)
    if (roadTrimMats.length > 0) {
      const trimIm = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshLambertMaterial({ color: 0xb69564 }),
        roadTrimMats.length,
      );
      for (let i = 0; i < roadTrimMats.length; i++) trimIm.setMatrixAt(i, roadTrimMats[i]);
      trimIm.instanceMatrix.needsUpdate = true;
      trimIm.frustumCulled = false;
      root.add(trimIm);
    }
    if (roadPadMats.length > 0) {
      const padIm = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshLambertMaterial({ color: 0xebd0a0 }),
        roadPadMats.length,
      );
      for (let i = 0; i < roadPadMats.length; i++) padIm.setMatrixAt(i, roadPadMats[i]);
      padIm.instanceMatrix.needsUpdate = true;
      padIm.frustumCulled = false;
      root.add(padIm);
    }

    // Wildflower color tufts (1 draw call!)
    if (flowerMats.length > 0) {
      const fGeo = new THREE.DodecahedronGeometry(0.18, 0);
      const fMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const fIm = new THREE.InstancedMesh(fGeo, fMat, flowerMats.length);
      const palette = [0xfef08a, 0xf9a8d4, 0xfdba74, 0xe0f2fe];
      const tmpC = new THREE.Color();
      for (let i = 0; i < flowerMats.length; i++) {
        fIm.setMatrixAt(i, flowerMats[i]);
        tmpC.setHex(palette[i % palette.length]);
        fIm.setColorAt(i, tmpC);
      }
      fIm.instanceMatrix.needsUpdate = true;
      if (fIm.instanceColor) fIm.instanceColor.needsUpdate = true;
      fIm.frustumCulled = false;
      root.add(fIm);
    }

    // Animated recessed River with shimmering foam crests
    const waterMat = new THREE.MeshLambertMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.86,
    });
    for (const rx of RIVER_COLS) {
      const w = gridToWorld(rx, GRID_CZ);
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(TILE_SIZE + 0.04, 0.14, GRID_H * TILE_SIZE),
        waterMat,
      );
      strip.position.set(w.x, -0.05, w.z);
      root.add(strip);
    }
    const rippleMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    for (let i = 0; i < 14; i++) {
      const rx = RIVER_COLS[i % 2];
      const w = gridToWorld(rx, (i * 1.45) % GRID_H);
      const rip = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.28), rippleMat);
      rip.rotation.x = -Math.PI / 2;
      rip.position.set(w.x, 0.04, w.z);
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
        new THREE.RingGeometry(0.65, 1.05, 24),
        new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(w.x, 0.11, w.z);
      root.add(ring);

      const banner = assets.getClone('/assets/models/mini-dungeon/banner.glb');
      if (banner) {
        banner.position.set(w.x - 0.9, 0.08, w.z - 0.75);
        banner.scale.setScalar(1.45);
        root.add(banner);
        this.swayProps.push(banner);
      }
    }

    // Grand Zoo Gate at (23, 8) + flanking banners + barrels + 3-layer Energy Shield Barrier
    const gateW = gridToWorld(GATE_POS.gx, GATE_POS.gz);
    const gateModel = assets.getClone('/assets/models/mini-dungeon/gate.glb');
    if (gateModel) {
      gateModel.position.set(gateW.x + 0.55, 0.08, gateW.z);
      gateModel.rotation.y = -Math.PI / 2;
      gateModel.scale.set(2.9, 3.0, 2.9);
      root.add(gateModel);
    }
    for (const bz of [-1.7, 1.7]) {
      const gb = assets.getClone('/assets/models/mini-dungeon/banner.glb');
      if (gb) {
        gb.position.set(gateW.x + 0.3, 0.08, gateW.z + bz);
        gb.scale.setScalar(1.45);
        root.add(gb);
        this.swayProps.push(gb);
      }
    }
    for (let i = 0; i < 3; i++) {
      const shield = new THREE.Mesh(
        new THREE.CylinderGeometry(
          1.7 + i * 0.34,
          1.7 + i * 0.34,
          3.0,
          18,
          1,
          true,
          Math.PI * 0.55,
          Math.PI * 0.9,
        ),
        new THREE.MeshBasicMaterial({
          color: i === 2 ? 0xfacc15 : 0x38bdf8,
          transparent: true,
          opacity: 0.32 + i * 0.08,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      shield.position.set(gateW.x + 0.25, 1.55, gateW.z);
      shield.rotation.y = Math.PI;
      shield.visible = false;
      this.gateShieldMeshes.push(shield);
      root.add(shield);
    }

    // Lively park props around the gate & corners
    for (const [px, pz] of [
      [22, 6],
      [22, 10],
    ] as const) {
      const pw = gridToWorld(px, pz);
      const br = assets.getClone('/assets/models/mini-dungeon/barrel.glb');
      if (br) {
        br.position.set(pw.x, 0.06, pw.z);
        br.scale.setScalar(1.1);
        root.add(br);
      }
    }
    const pumpW = gridToWorld(21, 11);
    const pk = assets.getClone('/assets/models/nature/crop_pumpkin.glb');
    if (pk) {
      pk.position.set(pumpW.x, 0.06, pumpW.z);
      pk.scale.setScalar(1.6);
      root.add(pk);
    }

    // Floating sunbeam pollen motes (Zero-GC Points buffer)
    const count = 42;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 48;
      positions[i * 3 + 1] = 0.8 + Math.random() * 4.8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 32;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xfef08a,
      size: 0.36,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.pollenPositions = positions;
    this.pollenPoints = new THREE.Points(pGeo, pMat);
    root.add(this.pollenPoints);

    // ALL 38 Build Slots rendered via InstancedMeshes (3 draw calls total instead of 114!)
    const selInfo = assets.getFirstMeshInfo('/assets/models/tower-defense/selection-a.glb');
    const padIm = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.95, 0.98, 0.14, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false }),
      BUILD_SLOTS.length,
    );
    const ringIm = new THREE.InstancedMesh(
      new THREE.RingGeometry(0.75, 0.89, 20),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
      BUILD_SLOTS.length,
    );
    const selIm = selInfo
      ? new THREE.InstancedMesh(selInfo.geometry, selInfo.material, BUILD_SLOTS.length)
      : null;

    const cNorth = new THREE.Color(0x38bdf8);
    const cSouth = new THREE.Color(0xfb923c);
    const cCenter = new THREE.Color(0xfacc15);

    for (let i = 0; i < BUILD_SLOTS.length; i++) {
      const s = BUILD_SLOTS[i];
      const w = gridToWorld(s.gx, s.gz);
      const col = s.zone === 'north' ? cNorth : s.zone === 'south' ? cSouth : cCenter;

      dummy.position.set(w.x, 0.08, w.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      padIm.setMatrixAt(i, dummy.matrix);
      padIm.setColorAt(i, col);

      dummy.position.set(w.x, 0.12, w.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ringIm.setMatrixAt(i, dummy.matrix);
      ringIm.setColorAt(i, col);

      if (selIm) {
        dummy.position.set(w.x, 0.09, w.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1.55, 1.0, 1.55);
        dummy.updateMatrix();
        selIm.setMatrixAt(i, dummy.matrix);
      }
    }
    padIm.instanceMatrix.needsUpdate = true;
    if (padIm.instanceColor) padIm.instanceColor.needsUpdate = true;
    padIm.frustumCulled = false;
    ringIm.instanceMatrix.needsUpdate = true;
    if (ringIm.instanceColor) ringIm.instanceColor.needsUpdate = true;
    ringIm.frustumCulled = false;
    root.add(padIm);
    root.add(ringIm);
    if (selIm) {
      selIm.instanceMatrix.needsUpdate = true;
      selIm.frustumCulled = false;
      root.add(selIm);
    }

    return { root };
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

    for (let i = 0; i < this.waterRipples.length; i++) {
      const r = this.waterRipples[i];
      r.position.z += dt * 2.0;
      if (r.position.z > 17.5) r.position.z = -17.5;
    }

    for (let i = 0; i < this.swayProps.length; i++) {
      this.swayProps[i].rotation.z = Math.sin(t * 2.5 + i * 1.3) * 0.05;
    }

    for (let i = 0; i < this.gateShieldMeshes.length; i++) {
      const s = this.gateShieldMeshes[i];
      if (!s.visible) continue;
      (s.material as THREE.MeshBasicMaterial).opacity =
        0.28 + i * 0.08 + Math.sin(t * 4.5 + i) * 0.08;
    }

    if (this.pollenPoints && this.pollenPositions) {
      this.pollenPoints.visible = !ultraLight;
      if (!ultraLight) {
        for (let i = 0; i < this.pollenPositions.length; i += 3) {
          this.pollenPositions[i] += Math.sin(t * 0.8 + i) * dt * 0.25;
          this.pollenPositions[i + 1] += Math.cos(t * 1.1 + i * 0.5) * dt * 0.14;
          if (this.pollenPositions[i + 1] < 0.7) this.pollenPositions[i + 1] = 5.0;
          if (this.pollenPositions[i + 1] > 5.4) this.pollenPositions[i + 1] = 1.0;
        }
        (this.pollenPoints.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate =
          true;
      }
    }
  }
}
