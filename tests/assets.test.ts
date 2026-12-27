import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'client', 'public');

function assertValidGlb(relUrl: string): void {
  const disk = path.join(PUBLIC_DIR, relUrl.replace(/^\//, ''));
  assert.ok(fs.existsSync(disk), `Missing GLB file: ${relUrl} (${disk})`);
  const buf = fs.readFileSync(disk);
  assert.ok(buf.length > 64, `Empty/truncated GLB: ${relUrl}`);
  assert.equal(buf.readUInt32LE(0), 0x46546c67, `Invalid GLB magic in ${relUrl}`);
  assert.equal(buf.readUInt32LE(8), buf.length, `GLB length mismatch in ${relUrl}`);
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8').replace(/\0+$/g, '').trim());
  assert.ok(Array.isArray(gltf.meshes) && gltf.meshes.length > 0, `No meshes in ${relUrl}`);
  if (Array.isArray(gltf.images)) {
    for (const img of gltf.images) {
      if (img?.uri && !img.uri.startsWith('data:')) {
        const texPath = path.join(path.dirname(disk), decodeURIComponent(img.uri));
        assert.ok(fs.existsSync(texPath), `Missing external texture ${img.uri} for ${relUrl}`);
        assert.ok(fs.statSync(texPath).size > 0, `Empty texture ${img.uri} for ${relUrl}`);
      }
    }
  }
}

describe('Asset Integrity Verification (4 Bosses, Colormaps, GLBs, Particles, SFX)', () => {
  it('verifies all 4 Boss GLBs and their Textures/colormap.png exist and are valid', () => {
    const bosses = [
      '/assets/models/mini-characters/character-worker.glb',
      '/assets/models/mini-characters/character-raider.glb',
      '/assets/models/holiday/train-locomotive.glb',
      '/assets/models/mini-characters/character-robot.glb',
    ];
    for (const b of bosses) assertValidGlb(b);

    // Boss accessories
    for (const acc of [
      '/assets/models/platformer/saw.glb',
      '/assets/models/blaster/blaster-m.glb',
      '/assets/models/blaster/scope-large-a.glb',
      '/assets/models/blaster/blaster-r.glb',
      '/assets/models/tower-defense/weapon-cannon.glb',
      '/assets/models/tower-defense/enemy-ufo-d.glb',
    ]) {
      assertValidGlb(acc);
    }

    assert.ok(
      fs.statSync(path.join(PUBLIC_DIR, 'assets/models/mini-characters/Textures/colormap.png')).size > 0,
    );
    assert.ok(
      fs.statSync(path.join(PUBLIC_DIR, 'assets/models/holiday/Textures/colormap.png')).size > 0,
    );
  });

  it('verifies every static /assets/ reference in client/src exists with size > 0 and zero pixelfx refs', () => {
    const srcDir = path.join(ROOT, 'client', 'src');
    const files: string[] = [];
    const walk = (d: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(e.name)) files.push(p);
      }
    };
    walk(srcDir);

    const refRegex = /['"`](\/assets\/[^'"`$]+)['"`]/g;
    const flagsTxt = fs.readFileSync(path.join(srcDir, 'engine', 'assetFlags.ts'), 'utf8');
    const hasSkybox = /HAS_SKYBOX_TEXTURE\s*=\s*true/.test(flagsTxt);

    let count = 0;
    for (const f of files) {
      const txt = fs.readFileSync(f, 'utf8');
      assert.ok(!/pixelfx/i.test(txt), `Forbidden pixelfx reference found in ${f}`);
      let m: RegExpExecArray | null;
      while ((m = refRegex.exec(txt)) !== null) {
        const ref = m[1];
        if (ref.endsWith('/')) continue;
        if (ref === '/assets/skybox/skybox-day.png' && !hasSkybox) continue;
        const disk = path.join(PUBLIC_DIR, ref.replace(/^\//, ''));
        assert.ok(fs.existsSync(disk), `Missing asset referenced in ${path.relative(ROOT, f)}: ${ref}`);
        assert.ok(fs.statSync(disk).size > 0, `Zero-byte asset: ${ref}`);
        if (ref.endsWith('.glb')) assertValidGlb(ref);
        count++;
      }
    }
    assert.ok(count >= 60, `Expected >= 60 asset checks, got ${count}`);
  });
});
