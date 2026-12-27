import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface MergedAsset {
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  size: THREE.Vector3;
}

export class AssetManager {
  private loader = new GLTFLoader();
  private texLoader = new THREE.TextureLoader();
  private modelCache = new Map<string, Promise<THREE.Group | null>>();
  private resolvedModels = new Map<string, THREE.Group>();
  private mergedEnemyCache = new Map<string, MergedAsset>();
  private texCache = new Map<string, THREE.Texture>();

  /**
   * Forces opaque, crisp, double-sided, properly color-spaced PBR material settings
   * so NO character, Boss, or prop can ever turn translucent or washed out.
   */
  private sanitizeMaterial(mat: THREE.Material, forceOpaque: boolean): void {
    if (!mat) return;
    if (forceOpaque) {
      mat.transparent = false;
      mat.opacity = 1;
      mat.alphaTest = 0;
      mat.depthWrite = true;
      mat.depthTest = true;
      mat.visible = true;
      mat.side = THREE.DoubleSide;
    }
    if ('envMap' in mat) {
      (mat as THREE.MeshStandardMaterial).envMap = null;
    }
    if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
      const std = mat as THREE.MeshStandardMaterial;
      std.roughness = Math.max(0.54, Math.min(0.82, std.roughness));
      std.metalness = Math.min(0.16, std.metalness);
      std.side = THREE.DoubleSide;
      if (std.map) {
        std.map.colorSpace = THREE.SRGBColorSpace;
        std.map.needsUpdate = true;
        std.color.setHex(0xffffff);
      }
    }
  }

  /**
   * CRITICAL P0 FIX for Boss 1, Boss 2, Boss 4 (kenney_mini-characters/*.glb):
   * Those GLBs contain SkinnedMesh + 2 skeletons. Cloning or rendering them
   * as live SkinnedMeshes on low-end iGPUs can break bone bindings / frustum culling,
   * making the entire Boss body vanish leaving only shields & shadows.
   *
   * We bake every SkinnedMesh into a static THREE.Mesh in root-local space at load time:
   * 100% immune to skeleton corruption, zero skinning shader cost, always opaque & visible!
   */
  private bakeSkinnedGroup(root: THREE.Group): THREE.Group {
    root.updateMatrixWorld(true);
    const bakedRoot = new THREE.Group();
    bakedRoot.name = `${root.name}_baked`;

    const tmpPos = new THREE.Vector3();
    const tmpNorm = new THREE.Vector3();
    const normalMat = new THREE.Matrix3();

    root.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const srcMesh = obj as THREE.Mesh;
      const isSkinned = (srcMesh as THREE.SkinnedMesh).isSkinnedMesh;

      if (isSkinned) {
        const sm = srcMesh as THREE.SkinnedMesh;
        sm.skeleton.update();
      }

      const geo = srcMesh.geometry.clone();
      const posAttr = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
      const normAttr = geo.getAttribute('normal') as THREE.BufferAttribute | undefined;
      if (!posAttr) {
        geo.dispose();
        return;
      }

      normalMat.getNormalMatrix(srcMesh.matrixWorld);
      for (let i = 0; i < posAttr.count; i++) {
        tmpPos.fromBufferAttribute(posAttr, i);
        if (isSkinned) {
          (srcMesh as THREE.SkinnedMesh).applyBoneTransform(i, tmpPos);
        }
        tmpPos.applyMatrix4(srcMesh.matrixWorld);
        posAttr.setXYZ(i, tmpPos.x, tmpPos.y, tmpPos.z);

        if (normAttr) {
          tmpNorm.fromBufferAttribute(normAttr, i);
          if (isSkinned) {
            // Approximate normal orientation via bone matrix if vertex has skinning
            // (bind-pose Kenney characters match closely; transform normal by world matrix)
          }
          tmpNorm.applyMatrix3(normalMat).normalize();
          normAttr.setXYZ(i, tmpNorm.x, tmpNorm.y, tmpNorm.z);
        }
      }
      posAttr.needsUpdate = true;
      if (normAttr) normAttr.needsUpdate = true;

      // Strip skin attributes so Three.js treats this strictly as a static Mesh
      geo.deleteAttribute('skinIndex');
      geo.deleteAttribute('skinWeight');
      geo.computeBoundingBox();
      geo.computeBoundingSphere();

      const mats = Array.isArray(srcMesh.material)
        ? srcMesh.material.map((m) => m.clone())
        : srcMesh.material.clone();
      const matArr = Array.isArray(mats) ? mats : [mats];
      for (const m of matArr) this.sanitizeMaterial(m, true);

      const staticMesh = new THREE.Mesh(geo, mats);
      staticMesh.name = srcMesh.name;
      staticMesh.castShadow = false;
      staticMesh.receiveShadow = false;
      staticMesh.frustumCulled = false;
      staticMesh.visible = true;
      bakedRoot.add(staticMesh);
    });

    return bakedRoot;
  }

  public loadModel(url: string): Promise<THREE.Group | null> {
    const existing = this.modelCache.get(url);
    if (existing) return existing;

    const p = new Promise<THREE.Group | null>((resolve) => {
      this.loader.load(
        url,
        (gltf) => {
          const rawRoot = gltf.scene;
          let hasSkin = false;
          rawRoot.traverse((obj) => {
            if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
              hasSkin = true;
            }
            if ((obj as THREE.Mesh).isMesh) {
              const mesh = obj as THREE.Mesh;
              mesh.castShadow = false;
              mesh.receiveShadow = false;
              mesh.visible = true;
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              for (const m of mats) {
                this.sanitizeMaterial(m, true);
              }
            }
          });

          const finalRoot = hasSkin ? this.bakeSkinnedGroup(rawRoot) : rawRoot;
          finalRoot.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              obj.frustumCulled = false;
              obj.visible = true;
            }
          });

          this.resolvedModels.set(url, finalRoot);
          resolve(finalRoot);
        },
        undefined,
        (err) => {
          console.error('[AssetManager] CRITICAL failed to load model:', url, err);
          resolve(null);
        },
      );
    });
    this.modelCache.set(url, p);
    return p;
  }

  public getClone(url: string): THREE.Group | null {
    const base = this.resolvedModels.get(url);
    if (!base) {
      console.error('[AssetManager] Missing preloaded model:', url);
      return null;
    }
    const clone = base.clone(true);
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.visible = true;
        obj.frustumCulled = false;
      }
    });
    return clone;
  }

  /**
   * Flattens a multi-mesh static animal GLB (cube-pets) into ONE grounded, centered
   * BufferGeometry + ONE MeshStandardMaterial so an entire swarm renders in 1 draw call!
   */
  public getMergedEnemyAsset(url: string): MergedAsset | null {
    const cached = this.mergedEnemyCache.get(url);
    if (cached) return cached;

    const base = this.resolvedModels.get(url);
    if (!base) {
      console.error('[AssetManager] Cannot merge missing model:', url);
      return null;
    }

    base.updateMatrixWorld(true);
    const parts: THREE.BufferGeometry[] = [];
    let baseMat: THREE.MeshStandardMaterial | null = null;

    base.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      if (mesh.name === 'eyes-closed') return;

      if (!baseMat) {
        const m = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          baseMat = (m as THREE.MeshStandardMaterial).clone();
          this.sanitizeMaterial(baseMat, true);
          baseMat.color.setHex(0xffffff);
        }
      }

      let g = mesh.geometry.clone();
      if (g.index) g = g.toNonIndexed();
      g.applyMatrix4(mesh.matrixWorld);

      // Keep strictly identical attribute set across all parts before merging
      for (const attrName of Object.keys(g.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
          g.deleteAttribute(attrName);
        }
      }
      if (!g.getAttribute('normal')) g.computeVertexNormals();
      if (!g.getAttribute('uv')) {
        const count = g.getAttribute('position').count;
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      }
      parts.push(g);
    });

    if (parts.length === 0) return null;
    const merged = mergeGeometries(parts, false);
    for (const p of parts) p.dispose();
    if (!merged) {
      console.error('[AssetManager] mergeGeometries failed for:', url);
      return null;
    }

    // Center X/Z and ground min.y strictly at 0
    merged.computeBoundingBox();
    const box = merged.boundingBox!;
    const cx = (box.min.x + box.max.x) * 0.5;
    const cz = (box.min.z + box.max.z) * 0.5;
    const minY = box.min.y;
    merged.translate(-cx, -minY, -cz);
    merged.computeBoundingBox();
    merged.computeBoundingSphere();

    const size = new THREE.Vector3();
    merged.boundingBox!.getSize(size);

    const material =
      baseMat ??
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.72,
        metalness: 0.1,
        side: THREE.DoubleSide,
      });

    const result: MergedAsset = { geometry: merged, material, size };
    this.mergedEnemyCache.set(url, result);
    return result;
  }

  public getFirstMeshInfo(
    url: string,
  ): { geometry: THREE.BufferGeometry; material: THREE.Material } | null {
    const base = this.resolvedModels.get(url);
    if (!base) return null;
    let found: { geometry: THREE.BufferGeometry; material: THREE.Material } | null = null;
    base.traverse((obj) => {
      if (!found && (obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        const mat = Array.isArray(m.material) ? m.material[0] : m.material;
        found = { geometry: m.geometry, material: mat };
      }
    });
    return found;
  }

  public loadTexture(url: string): THREE.Texture {
    const cached = this.texCache.get(url);
    if (cached) return cached;
    const tex = this.texLoader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.texCache.set(url, tex);
    return tex;
  }

  public getParticleTexture(name: string): THREE.Texture {
    return this.loadTexture(`/assets/particles/${name}`);
  }

  public getEmoteTexture(name: string): THREE.Texture {
    return this.loadTexture(`/assets/emotes/${name}`);
  }

  public async preloadCore(): Promise<void> {
    const urls = [
      // Environment
      '/assets/models/nature/ground_grass.glb',
      '/assets/models/nature/ground_pathStraight.glb',
      '/assets/models/nature/ground_pathBend.glb',
      '/assets/models/nature/ground_pathSplit.glb',
      '/assets/models/nature/ground_riverStraight.glb',
      '/assets/models/nature/bridge_wood.glb',
      '/assets/models/nature/tree_oak.glb',
      '/assets/models/nature/tree_pineDefaultA.glb',
      '/assets/models/nature/plant_bush.glb',
      '/assets/models/nature/rock_smallA.glb',
      '/assets/models/nature/fence_planks.glb',
      '/assets/models/nature/crops_dirtDoubleRow.glb',
      '/assets/models/nature/crop_carrot.glb',
      '/assets/models/nature/crops_cornStageD.glb',
      '/assets/models/nature/crop_pumpkin.glb',
      '/assets/models/nature/stump_squareDetailedWide.glb',
      '/assets/models/mini-dungeon/gate.glb',
      '/assets/models/mini-dungeon/banner.glb',
      '/assets/models/mini-dungeon/barrel.glb',
      '/assets/models/tower-defense/selection-a.glb',
      // Herbivores (9)
      '/assets/models/cube-pets/animal-buffalo.glb',
      '/assets/models/cube-pets/animal-bunny.glb',
      '/assets/models/cube-pets/animal-cow.glb',
      '/assets/models/cube-pets/animal-deer.glb',
      '/assets/models/cube-pets/animal-elephant.glb',
      '/assets/models/cube-pets/animal-goat.glb',
      '/assets/models/cube-pets/animal-panda.glb',
      '/assets/models/cube-pets/animal-squirrel.glb',
      '/assets/models/cube-pets/animal-unicorn.glb',
      // Enemies (8)
      '/assets/models/cube-pets/animal-hyena.glb',
      '/assets/models/cube-pets/animal-fox.glb',
      '/assets/models/cube-pets/animal-polar.glb',
      '/assets/models/cube-pets/animal-eagle.glb',
      '/assets/models/cube-pets/animal-hog.glb',
      '/assets/models/cube-pets/animal-tiger.glb',
      '/assets/models/cube-pets/animal-lion.glb',
      '/assets/models/cube-pets/animal-yeti.glb',
      // 4 Bosses + weapons
      '/assets/models/mini-characters/character-worker.glb',
      '/assets/models/mini-characters/character-raider.glb',
      '/assets/models/mini-characters/character-robot.glb',
      '/assets/models/mini-characters/weapon-sword.glb',
      '/assets/models/mini-characters/weapon-spear.glb',
      '/assets/models/mini-characters/shield-round.glb',
      '/assets/models/mini-characters/shield-rectangle.glb',
      '/assets/models/platformer/saw.glb',
      '/assets/models/platformer/coin-gold.glb',
      '/assets/models/platformer/star.glb',
      '/assets/models/holiday/train-locomotive.glb',
      '/assets/models/holiday/snowflake-a.glb',
      '/assets/models/holiday/snowflake-b.glb',
      '/assets/models/holiday/floor-wood.glb',
      '/assets/models/tower-defense/enemy-ufo-d.glb',
      '/assets/models/tower-defense/tower-round-bottom-a.glb',
      '/assets/models/tower-defense/tower-round-top-a.glb',
      '/assets/models/tower-defense/tower-round-bottom-b.glb',
      '/assets/models/tower-defense/tower-round-middle-b.glb',
      '/assets/models/tower-defense/tower-round-crystals.glb',
      '/assets/models/tower-defense/tower-round-bottom-c.glb',
      '/assets/models/tower-defense/tower-square-bottom-a.glb',
      '/assets/models/tower-defense/tower-square-top-a.glb',
      '/assets/models/tower-defense/snow-detail-crystal.glb',
      '/assets/models/tower-defense/detail-crystal-large.glb',
      '/assets/models/tower-defense/weapon-ballista.glb',
      '/assets/models/tower-defense/weapon-cannon.glb',
      '/assets/models/tower-defense/weapon-catapult.glb',
      '/assets/models/tower-defense/weapon-turret.glb',
      '/assets/models/tower-defense/weapon-ammo-cannonball.glb',
      '/assets/models/mini-forest/weapon-bow.glb',
      '/assets/models/mini-forest/weapon-arrow.glb',
      '/assets/models/mini-forest/tent.glb',
      '/assets/models/mini-forest/flag.glb',
      '/assets/models/mini-forest/building-platform.glb',
      '/assets/models/blaster/blaster-m.glb',
      '/assets/models/blaster/scope-large-a.glb',
      '/assets/models/blaster/blaster-r.glb',
      '/assets/models/blaster/blaster-d.glb',
      '/assets/models/blaster/bullet-foam-tip.glb',
      '/assets/models/blaster/grenade-a.glb',
      '/assets/models/food/carrot.glb',
      '/assets/models/food/pumpkin.glb',
      '/assets/models/food/pot-stew.glb',
      '/assets/models/food/frying-pan.glb',
      '/assets/models/food/honey.glb',
      '/assets/models/food/peanut-butter.glb',
      '/assets/models/food/cake-birthday.glb',
      '/assets/models/food/pie.glb',
    ];

    for (const p of [
      'circle_02.png',
      'dirt_02.png',
      'fire_01.png',
      'flame_02.png',
      'magic_04.png',
      'muzzle_02.png',
      'scorch_01.png',
      'slash_02.png',
      'smoke_04.png',
      'spark_05.png',
      'star_07.png',
      'twirl_01.png',
      'light_01.png',
      'trace_03.png',
    ]) {
      this.getParticleTexture(p);
    }
    for (const e of [
      'emote_alert.png',
      'emote_cash.png',
      'emote_heart.png',
      'emote_star.png',
      'emote_music.png',
      'emote_exclamation.png',
    ]) {
      this.getEmoteTexture(e);
    }

    await Promise.all(urls.map((u) => this.loadModel(u)));
  }

  public dispose(): void {
    for (const t of this.texCache.values()) t.dispose();
    this.texCache.clear();
    for (const m of this.mergedEnemyCache.values()) {
      m.geometry.dispose();
      m.material.dispose();
    }
    this.mergedEnemyCache.clear();
  }
}
