import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export class AssetManager {
  private loader = new GLTFLoader();
  private texLoader = new THREE.TextureLoader();
  private modelCache = new Map<string, Promise<THREE.Group | null>>();
  private resolvedModels = new Map<string, THREE.Group>();
  private skinnedUrls = new Set<string>();
  private texCache = new Map<string, THREE.Texture>();

  public loadModel(url: string): Promise<THREE.Group | null> {
    const existing = this.modelCache.get(url);
    if (existing) return existing;

    const p = new Promise<THREE.Group | null>((resolve) => {
      this.loader.load(
        url,
        (gltf) => {
          const root = gltf.scene;
          let hasSkin = false;
          root.traverse((obj) => {
            if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
              hasSkin = true;
            }
            if ((obj as THREE.Mesh).isMesh) {
              const mesh = obj as THREE.Mesh;
              mesh.castShadow = false;
              mesh.receiveShadow = false;
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              for (const m of mats) {
                if (!m) continue;
                if ('envMap' in m) {
                  (m as THREE.MeshStandardMaterial).envMap = null;
                }
                if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
                  const std = m as THREE.MeshStandardMaterial;
                  std.roughness = Math.max(0.56, Math.min(0.84, std.roughness));
                  std.metalness = Math.min(0.18, std.metalness);
                  std.side = THREE.DoubleSide;
                  if (std.map) {
                    std.map.colorSpace = THREE.SRGBColorSpace;
                    std.map.needsUpdate = true;
                    std.color.setHex(0xffffff);
                  }
                }
              }
            }
          });
          if (hasSkin) this.skinnedUrls.add(url);
          this.resolvedModels.set(url, root);
          resolve(root);
        },
        undefined,
        () => {
          console.warn('[AssetManager] Failed to load model:', url);
          resolve(null);
        },
      );
    });
    this.modelCache.set(url, p);
    return p;
  }

  public getClone(url: string): THREE.Group | null {
    const base = this.resolvedModels.get(url);
    if (!base) return null;
    // CRITICAL: SkinnedMesh GLBs (Boss 1, 2, 4) require SkeletonUtils.clone
    // so skeleton bone references remain bound and render cleanly!
    if (this.skinnedUrls.has(url)) {
      return SkeletonUtils.clone(base) as THREE.Group;
    }
    return base.clone(true);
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
      // Bosses + weapons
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
  }
}
