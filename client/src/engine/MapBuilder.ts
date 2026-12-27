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

export class MapBuilder {
  public build(assets: AssetManager, scene: THREE.Scene): MapBuildResult {
    const root = new THREE.Group();
    scene.add(root);

    // Sky dome (uses skybox-day.png only if copied <= 500 KB, else lightweight gradient shader)
    if (HAS_SKYBOX_TEXTURE) {
      const tex = assets.loadTexture('/assets/skybox/skybox-day.png');
      const skyGeo = new THREE.SphereGeometry(110, 20, 12);
      const skyMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false });
      root.add(new THREE.Mesh(skyGeo, skyMat));
    } else {
      const skyGeo = new THREE.SphereGeometry(110, 16, 12);
      const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          topColor: { value: new THREE.Color('#38bdf8') },
          horizonColor: { value: new THREE.Color('#bae6fd') },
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
      root.add(new THREE.Mesh(skyGeo, skyMat));
    }

    // Invisible click plane for raycasting world positions (rally, ult, ping)
    const groundPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(GRID_W * TILE_SIZE, GRID_H * TILE_SIZE),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    groundPlane.rotation.x = -Math.PI / 2;
    groundPlane.position.y = 0.02;
    root.add(groundPlane);

    // Base soil/water backdrop slab under map
    const underSlab = new THREE.Mesh(
      new THREE.BoxGeometry(GRID_W * TILE_SIZE + 4, 1.2, GRID_H * TILE_SIZE + 4),
      new THREE.MeshLambertMaterial({ color: 0x3b6e3c }),
    );
    underSlab.position.y = -0.65;
    root.add(underSlab);

    const roadCells = getAllRoadCells();
    const roadSet = new Set(roadCells.map((c) => `${c.gx},${c.gz}`));
    const slotSet = new Set(BUILD_SLOTS.map((s) => `${s.gx},${s.gz}`));

    // Gather tile transforms for InstancedMesh batching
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

        // Border decorative flora (skip road, river, build slots, gate)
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

    // Fence around Zoo Gate area
    for (const fz of [6, 7, 9, 10]) {
      const w = gridToWorld(20, fz);
      dummy.position.set(w.x + 0.3, 0.05, w.z);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.scale.set(1.9, 1.6, 1.6);
      dummy.updateMatrix();
      fenceMats.push(dummy.matrix.clone());
    }

    // Road tiles derived cleanly from neighbor connections
    for (const c of roadCells) {
      const w = gridToWorld(c.gx, c.gz);
      const count = (c.n ? 1 : 0) + (c.s ? 1 : 0) + (c.e ? 1 : 0) + (c.w ? 1 : 0);
      if (c.isBridge) {
        // Place solid dirt path backing + wooden bridge on top
        dummy.position.set(w.x, 0.06, w.z);
        dummy.rotation.set(0, Math.PI / 2, 0);
        dummy.scale.set(2.02, 1.0, 2.02);
        dummy.updateMatrix();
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
        // Split / T-junction at confluence (12, 8)
        let rot = 0;
        if (!c.w) rot = 0;
        else if (!c.e) rot = Math.PI;
        else if (!c.n) rot = -Math.PI / 2;
        else if (!c.s) rot = Math.PI / 2;
        dummy.rotation.set(0, rot, 0);
        dummy.updateMatrix();
        splitMats.push(dummy.matrix.clone());
      } else if ((c.n && c.s) || (c.e && c.w) || count <= 1) {
        // Straight
        const rot = c.e || c.w ? Math.PI / 2 : 0;
        dummy.rotation.set(0, rot, 0);
        dummy.updateMatrix();
        straightMats.push(dummy.matrix.clone());
      } else {
        // Bend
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

    const addInstanced = (url: string, matrices: THREE.Matrix4[], fallbackColor: number, fallbackGeo: THREE.BufferGeometry) => {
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

    // Clean road ribbon overlay directly along waypoints so path is crystal clear even if GLB tile orientation varies
    const roadMat = new THREE.MeshLambertMaterial({ color: 0xd9b98b });
    for (const c of roadCells) {
      if (c.isBridge) continue;
      const w = gridToWorld(c.gx, c.gz);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.06, 1.78), roadMat);
      pad.position.set(w.x, 0.04, w.z);
      root.add(pad);
    }

    // River water shimmer strip along cols 6-7
    const waterMat = new THREE.MeshLambertMaterial({
      color: 0x29b6f6,
      transparent: true,
      opacity: 0.85,
    });
    for (const rx of RIVER_COLS) {
      const w = gridToWorld(rx, 7.5);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE, 0.14, GRID_H * TILE_SIZE), waterMat);
      strip.position.set(w.x, -0.02, w.z);
      root.add(strip);
    }

    // Spawn markers (Lane A North & Lane B South)
    for (const [sp, col] of [
      [SPAWN_LANE_A, 0x3b82f6],
      [SPAWN_LANE_B, 0xf59e0b],
    ] as const) {
      const w = gridToWorld(sp.gx, sp.gz);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.6, 0.95, 20),
        new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(w.x, 0.1, w.z);
      root.add(ring);
    }

    // Zoo Gate at (20, 8)
    const gateW = gridToWorld(GATE_POS.gx, GATE_POS.gz);
    const gateModel = assets.getClone('/assets/models/mini-dungeon/gate.glb');
    if (gateModel) {
      gateModel.position.set(gateW.x + 0.35, 0.08, gateW.z);
      gateModel.rotation.y = -Math.PI / 2;
      gateModel.scale.set(2.4, 2.5, 2.4);
      root.add(gateModel);
    }

    // 24 Fixed Build Slots with zone color borders (Blue North, Orange South, Gold Confluence)
    const slotMeshes: THREE.Mesh[] = [];
    for (const s of BUILD_SLOTS) {
      const w = gridToWorld(s.gx, s.gz);
      const zoneColor =
        s.zone === 'north' ? 0x38bdf8 : s.zone === 'south' ? 0xfb923c : 0xfacc15;

      // Invisible bigger hit-target cylinder for effortless clicking
      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 0.95, 0.25, 12),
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
        new THREE.RingGeometry(0.76, 0.88, 16),
        new THREE.MeshBasicMaterial({ color: zoneColor, side: THREE.DoubleSide }),
      );
      border.rotation.x = -Math.PI / 2;
      border.position.set(w.x, 0.11, w.z);
      root.add(border);
    }

    return { root, slotMeshes, groundPlane };
  }
}
