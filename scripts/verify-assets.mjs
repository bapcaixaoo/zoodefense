import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ASSETS_DIR = path.join(ROOT, 'client', 'public', 'assets');
const SRC_DIRS = [
  path.join(ROOT, 'client', 'src'),
  path.join(ROOT, 'server', 'src'),
  path.join(ROOT, 'shared', 'src'),
];

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

// 1. Measure asset count, total size, and validate every GLB
const assetFiles = walk(ASSETS_DIR);
let coreBytes = 0;
let sfxRawBytes = 0;
let glbCount = 0;
const badGlbs = [];
const sfxRawDir = path.join(ASSETS_DIR, 'audio', 'sfx_raw');
for (const f of assetFiles) {
  const st = fs.statSync(f);
  if (f.startsWith(sfxRawDir)) {
    sfxRawBytes += st.size;
  } else {
    coreBytes += st.size;
  }
  if (f.endsWith('.glb')) {
    glbCount++;
    const buf = fs.readFileSync(f);
    if (buf.length < 20 || buf.readUInt32LE(0) !== 0x46546c67) {
      badGlbs.push(`${f}: invalid GLB magic`);
      continue;
    }
    const totalLen = buf.readUInt32LE(8);
    if (totalLen !== buf.length) {
      badGlbs.push(`${f}: length mismatch header=${totalLen} file=${buf.length}`);
      continue;
    }
    const jsonLen = buf.readUInt32LE(12);
    const jsonType = buf.readUInt32LE(16);
    if (jsonType !== 0x4e4f534a || 20 + jsonLen > buf.length) {
      badGlbs.push(`${f}: invalid JSON chunk`);
      continue;
    }
    const jsonStr = buf.subarray(20, 20 + jsonLen).toString('utf8').replace(/\0+$/g, '').trim();
    try {
      const gltf = JSON.parse(jsonStr);
      if (!Array.isArray(gltf.meshes) || gltf.meshes.length === 0) {
        badGlbs.push(`${f}: empty meshes`);
      }
      if (Array.isArray(gltf.buffers) && gltf.buffers.length > 0 && !gltf.buffers[0].uri) {
        const binStart = 20 + jsonLen;
        if (binStart + 8 > buf.length) {
          badGlbs.push(`${f}: missing BIN chunk`);
        } else {
          const binLen = buf.readUInt32LE(binStart);
          if (binStart + 8 + binLen > buf.length) {
            badGlbs.push(`${f}: BIN chunk overflow`);
          }
        }
      }
      if (Array.isArray(gltf.images)) {
        for (const img of gltf.images) {
          if (img?.uri && !img.uri.startsWith('data:')) {
            const texPath = path.join(path.dirname(f), decodeURIComponent(img.uri));
            if (!fs.existsSync(texPath)) {
              badGlbs.push(`${f}: missing external texture ${img.uri}`);
            }
          }
        }
      }
    } catch (e) {
      badGlbs.push(`${f}: invalid JSON (${e.message})`);
    }
  }
}

// 2. Scan code for /assets/... references & pixelfx mentions
const codeFiles = SRC_DIRS.flatMap((d) => walk(d)).filter((f) => /\.(ts|tsx|js|mjs|css)$/.test(f));
const missingRefs = [];
const pixelfxRefs = [];
const refRegex = /['"`](\/assets\/[^'"`$]+)['"`]/g;
const checkedRefs = new Set();

const flagsFile = path.join(ROOT, 'client', 'src', 'engine', 'assetFlags.ts');
const hasSkybox = fs.existsSync(flagsFile) && /HAS_SKYBOX_TEXTURE\s*=\s*true/.test(fs.readFileSync(flagsFile, 'utf8'));

for (const f of codeFiles) {
  const txt = fs.readFileSync(f, 'utf8');
  if (/pixelfx/i.test(txt)) {
    pixelfxRefs.push(path.relative(ROOT, f));
  }
  let m;
  while ((m = refRegex.exec(txt)) !== null) {
    const ref = m[1];
    if (ref.endsWith('/')) continue;
    if (ref === '/assets/skybox/skybox-day.png' && !hasSkybox) continue;
    checkedRefs.add(ref);
    const disk = path.join(ROOT, 'client', 'public', ref.replace(/^\//, ''));
    if (!fs.existsSync(disk)) {
      missingRefs.push(`${path.relative(ROOT, f)} -> ${ref}`);
    }
  }
}

const coreMB = coreBytes / (1024 * 1024);
const sfxRawMB = sfxRawBytes / (1024 * 1024);
const totalMB = (coreBytes + sfxRawBytes) / (1024 * 1024);
console.log(
  `Assets: ${assetFiles.length} files (${glbCount} GLBs), core ${coreMB.toFixed(2)} MB (< 6.00 MB), sfx_raw ${sfxRawMB.toFixed(2)} MB, total ${totalMB.toFixed(2)} MB (< 24.00 MB)`,
);
console.log(`Checked ${checkedRefs.size} static /assets/... references in source.`);

if (badGlbs.length > 0) {
  console.error('BAD GLBs:', badGlbs);
  process.exit(1);
}
if (missingRefs.length > 0) {
  console.error('MISSING ASSET REFS:', missingRefs);
  process.exit(1);
}
if (pixelfxRefs.length > 0) {
  console.error('PIXELFX REFS FOUND:', pixelfxRefs);
  process.exit(1);
}
if (coreMB >= 6.0) {
  console.error(`CORE ASSET SIZE EXCEEDS 6 MB: ${coreMB.toFixed(2)} MB`);
  process.exit(1);
}
if (totalMB >= 24.0) {
  console.error(`TOTAL ASSET SIZE EXCEEDS 24 MB: ${totalMB.toFixed(2)} MB`);
  process.exit(1);
}
console.log('ASSET AUDIT PASSED.');
