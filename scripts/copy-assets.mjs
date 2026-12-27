import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const RAW_ROOT = path.resolve(ROOT, '..', '..', 'shared_assets', 'kenney_raw');
const DEST_ROOT = path.resolve(ROOT, 'client', 'public', 'assets');

const MODEL_PACKS = [
  {
    dest: 'nature',
    srcDir: 'kenney_nature-kit/Models/GLTF format',
    files: [
      'ground_grass.glb',
      'ground_pathStraight.glb',
      'ground_pathBend.glb',
      'ground_pathSplit.glb',
      'ground_riverStraight.glb',
      'bridge_wood.glb',
      'tree_oak.glb',
      'tree_pineDefaultA.glb',
      'plant_bush.glb',
      'rock_smallA.glb',
      'fence_planks.glb',
      'crops_dirtDoubleRow.glb',
      'crop_carrot.glb',
      'crops_cornStageD.glb',
      'crop_pumpkin.glb',
      'stump_squareDetailedWide.glb',
    ],
  },
  {
    dest: 'cube-pets',
    srcDir: 'kenney_cube-pets_3.0/Models/GLB format',
    files: [
      'animal-bunny.glb',
      'animal-squirrel.glb',
      'animal-unicorn.glb',
      'animal-deer.glb',
      'animal-buffalo.glb',
      'animal-goat.glb',
      'animal-panda.glb',
      'animal-cow.glb',
      'animal-elephant.glb',
      'animal-hyena.glb',
      'animal-fox.glb',
      'animal-polar.glb',
      'animal-eagle.glb',
      'animal-hog.glb',
      'animal-tiger.glb',
      'animal-lion.glb',
      'animal-yeti.glb',
      'Textures/colormap.png',
    ],
  },
  {
    dest: 'mini-characters',
    srcDir: 'kenney_mini-characters/Models/GLB format',
    files: [
      'character-worker.glb',
      'character-raider.glb',
      'character-robot.glb',
      'weapon-sword.glb',
      'weapon-spear.glb',
      'shield-round.glb',
      'shield-rectangle.glb',
    ],
  },
  {
    dest: 'tower-defense',
    srcDir: 'kenney_tower-defense-kit/Models/GLB format',
    files: [
      'selection-a.glb',
      'enemy-ufo-d.glb',
      'tower-round-bottom-a.glb',
      'tower-round-top-a.glb',
      'tower-round-bottom-b.glb',
      'tower-round-middle-b.glb',
      'tower-round-crystals.glb',
      'tower-round-bottom-c.glb',
      'tower-square-bottom-a.glb',
      'tower-square-top-a.glb',
      'snow-detail-crystal.glb',
      'detail-crystal-large.glb',
      'weapon-ballista.glb',
      'weapon-cannon.glb',
      'weapon-catapult.glb',
      'weapon-turret.glb',
      'weapon-ammo-cannonball.glb',
    ],
  },
  {
    dest: 'mini-forest',
    srcDir: 'kenney_mini-forest_1.0/Models/GLB format',
    files: [
      'weapon-bow.glb',
      'weapon-arrow.glb',
      'tent.glb',
      'flag.glb',
      'building-platform.glb',
    ],
  },
  {
    dest: 'blaster',
    srcDir: 'kenney_blaster-kit_2.1/Models/GLB format',
    files: [
      'blaster-m.glb',
      'scope-large-a.glb',
      'blaster-r.glb',
      'blaster-d.glb',
      'bullet-foam-tip.glb',
      'grenade-a.glb',
    ],
  },
  {
    dest: 'food',
    srcDir: 'kenney_food-kit/Models/GLB format',
    files: [
      'carrot.glb',
      'pumpkin.glb',
      'pot-stew.glb',
      'frying-pan.glb',
      'honey.glb',
      'peanut-butter.glb',
      'cake-birthday.glb',
      'pie.glb',
    ],
  },
  {
    dest: 'holiday',
    srcDir: 'kenney_holiday-kit/Models/GLB format',
    files: [
      'train-locomotive.glb',
      'snowflake-a.glb',
      'snowflake-b.glb',
      'floor-wood.glb',
    ],
  },
  {
    dest: 'platformer',
    srcDir: 'kenney_platformer-kit/Models/GLB format',
    files: [
      'saw.glb',
      'coin-gold.glb',
      'star.glb',
    ],
  },
  {
    dest: 'mini-dungeon',
    srcDir: 'kenney_mini-dungeon/Models/GLB format',
    files: [
      'gate.glb',
      'banner.glb',
      'barrel.glb',
    ],
  },
];

const PARTICLES = [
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
];

const EMOTES = [
  'emote_alert.png',
  'emote_cash.png',
  'emote_heart.png',
  'emote_star.png',
  'emote_music.png',
  'emote_exclamation.png',
];

const AUDIO_PACKS = [
  { srcDir: 'kenney_ui-audio/Audio', files: ['click1.ogg', 'switch5.ogg'] },
  {
    srcDir: 'kenney_interface-sounds/Audio',
    files: ['confirmation_001.ogg', 'error_002.ogg', 'bong_001.ogg', 'drop_002.ogg'],
  },
  {
    srcDir: 'kenney_rpg-audio/Audio',
    files: ['handleCoins.ogg', 'knifeSlice.ogg', 'chop.ogg', 'metalPot1.ogg'],
  },
  {
    srcDir: 'kenney_impact-sounds/Audio',
    files: [
      'impactPunch_heavy_001.ogg',
      'impactMetal_heavy_002.ogg',
      'impactSoft_medium_001.ogg',
      'impactBell_heavy_000.ogg',
    ],
  },
  {
    srcDir: 'kenney_sci-fi-sounds/Audio',
    files: [
      'explosionCrunch_000.ogg',
      'laserSmall_001.ogg',
      'forceField_002.ogg',
      'lowFrequency_explosion_000.ogg',
    ],
  },
  {
    srcDir: 'kenney_voiceover-pack/Female',
    files: ['ready.ogg', 'go.ogg', 'power_up.ogg', 'you_win.ogg', 'game_over.ogg'],
  },
];

let copiedCount = 0;
let totalBytes = 0;
const copiedSet = new Set();
const missing = [];

function copyExact(src, dest) {
  if (!fs.existsSync(src)) {
    missing.push(src);
    return;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  if (!copiedSet.has(dest)) {
    copiedSet.add(dest);
    copiedCount++;
    totalBytes += fs.statSync(dest).size;
  }
}

function inspectGlbExternalUris(glbPath) {
  try {
    const buf = fs.readFileSync(glbPath);
    if (buf.length < 20) return [];
    const magic = buf.readUInt32LE(0);
    if (magic !== 0x46546c67) return []; // 'glTF'
    const jsonLen = buf.readUInt32LE(12);
    const jsonType = buf.readUInt32LE(16);
    if (jsonType !== 0x4e4f534a) return []; // 'JSON'
    const jsonStr = buf.subarray(20, 20 + jsonLen).toString('utf8').replace(/\0+$/g, '');
    const gltf = JSON.parse(jsonStr);
    const uris = [];
    if (Array.isArray(gltf.images)) {
      for (const img of gltf.images) {
        if (img && typeof img.uri === 'string' && !img.uri.startsWith('data:')) {
          uris.push(decodeURIComponent(img.uri));
        }
      }
    }
    if (Array.isArray(gltf.buffers)) {
      for (const b of gltf.buffers) {
        if (b && typeof b.uri === 'string' && !b.uri.startsWith('data:')) {
          uris.push(decodeURIComponent(b.uri));
        }
      }
    }
    return uris;
  } catch {
    return [];
  }
}

function stripUnusedAnimationsInPlace(glbPath) {
  const buf = fs.readFileSync(glbPath);
  if (buf.length < 20) return false;
  if (buf.readUInt32LE(0) !== 0x46546c67) return false; // 'glTF'

  const jsonChunkLen = buf.readUInt32LE(12);
  const jsonChunkType = buf.readUInt32LE(16);
  if (jsonChunkType !== 0x4e4f534a) return false; // 'JSON'

  const jsonStr = buf.subarray(20, 20 + jsonChunkLen).toString('utf8').replace(/\0+$/g, '').trim();
  const gltf = JSON.parse(jsonStr);
  if (!Array.isArray(gltf.animations) || gltf.animations.length === 0) {
    return false;
  }

  let binBuf = Buffer.alloc(0);
  const binStart = 20 + jsonChunkLen;
  if (binStart + 8 <= buf.length) {
    const binChunkLen = buf.readUInt32LE(binStart);
    const binChunkType = buf.readUInt32LE(binStart + 4);
    if (binChunkType === 0x004e4942) { // 'BIN\0'
      binBuf = buf.subarray(binStart + 8, binStart + 8 + binChunkLen);
    }
  }

  delete gltf.animations;

  // Collect all still-referenced accessor indices
  const usedAccessors = new Set();
  if (Array.isArray(gltf.meshes)) {
    for (const mesh of gltf.meshes) {
      if (!Array.isArray(mesh.primitives)) continue;
      for (const prim of mesh.primitives) {
        if (prim.attributes) {
          for (const idx of Object.values(prim.attributes)) {
            if (typeof idx === 'number') usedAccessors.add(idx);
          }
        }
        if (typeof prim.indices === 'number') usedAccessors.add(prim.indices);
        if (Array.isArray(prim.targets)) {
          for (const target of prim.targets) {
            for (const idx of Object.values(target)) {
              if (typeof idx === 'number') usedAccessors.add(idx);
            }
          }
        }
      }
    }
  }
  if (Array.isArray(gltf.skins)) {
    for (const skin of gltf.skins) {
      if (typeof skin.inverseBindMatrices === 'number') {
        usedAccessors.add(skin.inverseBindMatrices);
      }
    }
  }

  // Remap accessors densely
  const oldAccessors = Array.isArray(gltf.accessors) ? gltf.accessors : [];
  const accMap = new Map();
  const newAccessors = [];
  const sortedAcc = Array.from(usedAccessors).sort((a, b) => a - b);
  for (const oldIdx of sortedAcc) {
    if (oldIdx < 0 || oldIdx >= oldAccessors.length) continue;
    accMap.set(oldIdx, newAccessors.length);
    newAccessors.push(oldAccessors[oldIdx]);
  }
  gltf.accessors = newAccessors;

  if (Array.isArray(gltf.meshes)) {
    for (const mesh of gltf.meshes) {
      if (!Array.isArray(mesh.primitives)) continue;
      for (const prim of mesh.primitives) {
        if (prim.attributes) {
          for (const key of Object.keys(prim.attributes)) {
            const mapped = accMap.get(prim.attributes[key]);
            if (mapped !== undefined) prim.attributes[key] = mapped;
          }
        }
        if (typeof prim.indices === 'number') {
          const mapped = accMap.get(prim.indices);
          if (mapped !== undefined) prim.indices = mapped;
        }
        if (Array.isArray(prim.targets)) {
          for (const target of prim.targets) {
            for (const key of Object.keys(target)) {
              const mapped = accMap.get(target[key]);
              if (mapped !== undefined) target[key] = mapped;
            }
          }
        }
      }
    }
  }
  if (Array.isArray(gltf.skins)) {
    for (const skin of gltf.skins) {
      if (typeof skin.inverseBindMatrices === 'number') {
        const mapped = accMap.get(skin.inverseBindMatrices);
        if (mapped !== undefined) skin.inverseBindMatrices = mapped;
      }
    }
  }

  // Collect all still-referenced bufferView indices
  const usedBVs = new Set();
  for (const acc of newAccessors) {
    if (typeof acc.bufferView === 'number') usedBVs.add(acc.bufferView);
    if (acc.sparse) {
      if (acc.sparse.indices && typeof acc.sparse.indices.bufferView === 'number') {
        usedBVs.add(acc.sparse.indices.bufferView);
      }
      if (acc.sparse.values && typeof acc.sparse.values.bufferView === 'number') {
        usedBVs.add(acc.sparse.values.bufferView);
      }
    }
  }
  if (Array.isArray(gltf.images)) {
    for (const img of gltf.images) {
      if (typeof img.bufferView === 'number') usedBVs.add(img.bufferView);
    }
  }

  const oldBVs = Array.isArray(gltf.bufferViews) ? gltf.bufferViews : [];
  const bvMap = new Map();
  const newBVs = [];
  const binParts = [];
  let cursor = 0;

  const sortedBVs = Array.from(usedBVs).sort((a, b) => a - b);
  for (const oldIdx of sortedBVs) {
    if (oldIdx < 0 || oldIdx >= oldBVs.length) continue;
    const bv = { ...oldBVs[oldIdx] };
    const start = bv.byteOffset || 0;
    const slice = binBuf.subarray(start, start + bv.byteLength);
    const padLen = (4 - (cursor % 4)) % 4;
    if (padLen > 0) {
      binParts.push(Buffer.alloc(padLen, 0));
      cursor += padLen;
    }
    bv.byteOffset = cursor;
    bv.buffer = 0;
    binParts.push(slice);
    cursor += slice.length;
    bvMap.set(oldIdx, newBVs.length);
    newBVs.push(bv);
  }

  // Pad final BIN chunk to 4-byte boundary
  const finalBinPad = (4 - (cursor % 4)) % 4;
  if (finalBinPad > 0) {
    binParts.push(Buffer.alloc(finalBinPad, 0));
    cursor += finalBinPad;
  }
  const newBin = Buffer.concat(binParts);

  gltf.bufferViews = newBVs;
  for (const acc of newAccessors) {
    if (typeof acc.bufferView === 'number') {
      const mapped = bvMap.get(acc.bufferView);
      if (mapped !== undefined) acc.bufferView = mapped;
    }
    if (acc.sparse) {
      if (acc.sparse.indices && typeof acc.sparse.indices.bufferView === 'number') {
        const mapped = bvMap.get(acc.sparse.indices.bufferView);
        if (mapped !== undefined) acc.sparse.indices.bufferView = mapped;
      }
      if (acc.sparse.values && typeof acc.sparse.values.bufferView === 'number') {
        const mapped = bvMap.get(acc.sparse.values.bufferView);
        if (mapped !== undefined) acc.sparse.values.bufferView = mapped;
      }
    }
  }
  if (Array.isArray(gltf.images)) {
    for (const img of gltf.images) {
      if (typeof img.bufferView === 'number') {
        const mapped = bvMap.get(img.bufferView);
        if (mapped !== undefined) img.bufferView = mapped;
      }
    }
  }

  gltf.buffers = newBin.length > 0 ? [{ byteLength: newBin.length }] : [];

  let jsonBytes = Buffer.from(JSON.stringify(gltf), 'utf8');
  const jsonPad = (4 - (jsonBytes.length % 4)) % 4;
  if (jsonPad > 0) {
    jsonBytes = Buffer.concat([jsonBytes, Buffer.alloc(jsonPad, 0x20)]);
  }

  const totalLen = 12 + 8 + jsonBytes.length + (newBin.length > 0 ? 8 + newBin.length : 0);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonBytes.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4);

  const chunks = [header, jsonHeader, jsonBytes];
  if (newBin.length > 0) {
    const binHeader = Buffer.alloc(8);
    binHeader.writeUInt32LE(newBin.length, 0);
    binHeader.writeUInt32LE(0x004e4942, 4);
    chunks.push(binHeader, newBin);
  }
  fs.writeFileSync(glbPath, Buffer.concat(chunks));
  return true;
}

// 1. Copy models + external textures referenced by each GLB
let strippedCount = 0;
let savedBytes = 0;
for (const pack of MODEL_PACKS) {
  for (const rel of pack.files) {
    const src = path.join(RAW_ROOT, pack.srcDir, rel);
    const dest = path.join(DEST_ROOT, 'models', pack.dest, rel);
    copyExact(src, dest);
    if (rel.endsWith('.glb') && fs.existsSync(src)) {
      const uris = inspectGlbExternalUris(src);
      for (const uri of uris) {
        const texSrc = path.join(path.dirname(src), uri);
        const texDest = path.join(path.dirname(dest), uri);
        copyExact(texSrc, texDest);
      }
      const before = fs.statSync(dest).size;
      if (stripUnusedAnimationsInPlace(dest)) {
        const after = fs.statSync(dest).size;
        strippedCount++;
        savedBytes += before - after;
        totalBytes -= before - after;
      }
    }
  }
}
if (strippedCount > 0) {
  console.log(`Stripped unused animations from ${strippedCount} copied GLBs (saved ${(savedBytes / (1024 * 1024)).toFixed(2)} MB).`);
}

// 2. Copy particles
for (const file of PARTICLES) {
  copyExact(
    path.join(RAW_ROOT, 'kenney_particle-pack/PNG (Transparent)', file),
    path.join(DEST_ROOT, 'particles', file),
  );
}

// 3. Copy emotes
for (const file of EMOTES) {
  copyExact(
    path.join(RAW_ROOT, 'kenney_emotes-pack/PNG/Vector/Style 1', file),
    path.join(DEST_ROOT, 'emotes', file),
  );
}

// 4. Conditional skybox copy (<= 500 KB)
const skyboxSrc = path.join(RAW_ROOT, 'kenney_skyboxes/Skyboxes/skybox-day.png');
let hasSkyboxTexture = false;
if (fs.existsSync(skyboxSrc)) {
  const skySize = fs.statSync(skyboxSrc).size;
  if (skySize <= 500 * 1024) {
    copyExact(skyboxSrc, path.join(DEST_ROOT, 'skybox', 'skybox-day.png'));
    hasSkyboxTexture = true;
    console.log(`Skybox copied (${(skySize / 1024).toFixed(1)} KB <= 500 KB).`);
  } else {
    console.log(`Skybox skipped (${(skySize / 1024).toFixed(1)} KB > 500 KB) -> using gradient sky shader.`);
  }
} else {
  missing.push(skyboxSrc);
}

const flagsPath = path.resolve(ROOT, 'client', 'src', 'engine', 'assetFlags.ts');
fs.mkdirSync(path.dirname(flagsPath), { recursive: true });
fs.writeFileSync(
  flagsPath,
  `// Auto-generated by scripts/copy-assets.mjs\nexport const HAS_SKYBOX_TEXTURE = ${hasSkyboxTexture};\n`,
  'utf8',
);

// 5. Copy audio
for (const pack of AUDIO_PACKS) {
  for (const file of pack.files) {
    copyExact(path.join(RAW_ROOT, pack.srcDir, file), path.join(DEST_ROOT, 'audio', file));
  }
}

const totalMB = totalBytes / (1024 * 1024);
console.log(`Copied ${copiedCount} files totaling ${totalMB.toFixed(2)} MB to client/public/assets/`);

if (missing.length > 0) {
  console.error('MISSING FILES:');
  for (const m of missing) console.error('  -', m);
  process.exit(1);
}
if (totalMB >= 6.0) {
  console.error(`ERROR: Total asset size ${totalMB.toFixed(2)} MB exceeds 6.0 MB limit!`);
  process.exit(1);
}
