import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import WebSocket from 'ws';
import {
  BUILD_SLOTS,
  ENEMY_DEFS,
  SYNERGY_RADIUS,
  TOWER_DEFS,
  TOWER_ORDER,
  TOTAL_WAVES,
  WAYPOINTS_LANE_A,
  WAYPOINTS_LANE_B,
  calcEffectiveAPS,
  calcMagicDamage,
  calcPhysicalDamage,
  computeSynergyLinks,
  getAllRoadCells,
  gridDist,
  isRiverCell,
  polylineLength,
} from '../shared/dist/index.js';
import { Simulation } from '../server/dist/Simulation.js';

// 1. Validate definitions
assert.equal(TOWER_ORDER.length, 8, 'Must have 8 towers');
for (const type of TOWER_ORDER) {
  const def = TOWER_DEFS[type];
  assert.ok(def.levels['1'] && def.levels['2'] && def.levels['3A'] && def.levels['3B'], `${type} missing levels`);
}
assert.equal(ENEMY_DEFS.filter((e) => !e.isBoss).length, 8, 'Must have 8 normal enemies');
assert.equal(ENEMY_DEFS.filter((e) => e.isBoss).length, 4, 'Must have 4 bosses');
assert.equal(TOTAL_WAVES, 20, 'Must have 20 waves');

// 2. Validate map geometry
assert.equal(polylineLength(WAYPOINTS_LANE_A), 26.0, 'Lane A length must be 26.0');
assert.equal(polylineLength(WAYPOINTS_LANE_B), 26.0, 'Lane B length must be 26.0');
assert.equal(BUILD_SLOTS.length, 24, 'Must have 24 build slots');

const roadSet = new Set(getAllRoadCells().map((c) => `${c.gx},${c.gz}`));
for (const s of BUILD_SLOTS) {
  assert.ok(!roadSet.has(`${s.gx},${s.gz}`), `Slot ${s.id} overlaps road`);
  assert.ok(!isRiverCell(s.gx, s.gz), `Slot ${s.id} overlaps river`);
}
// Confluence C pairs within Synergy radius
const cSlots = BUILD_SLOTS.filter((s) => s.zone === 'center');
assert.equal(cSlots.length, 8);
for (let i = 0; i < cSlots.length; i += 2) {
  const d = gridDist(cSlots[i], cSlots[i + 1]);
  assert.ok(d >= 2.0 && d <= SYNERGY_RADIUS, `C pair ${cSlots[i].id}-${cSlots[i + 1].id} distance=${d}`);
}

// 3. Validate damage math
assert.ok(Math.abs(calcPhysicalDamage(100, 160, 0) - 38.4615) < 0.05, 'Polar Bear armor math');
assert.ok(Math.abs(calcPhysicalDamage(100, 160, 0.25) - 45.4545) < 0.05, '25% armor shred math');
assert.ok(Math.abs(calcMagicDamage(100, 160, 0) - 38.4615) < 0.05, 'Eagle MR math');
assert.equal(calcEffectiveAPS(3.0, 0.5), 4.0, 'APS cap at 4.0');

const synTest = computeSynergyLinks(
  [
    { slotIdx: 16, owner: 1, type: 'deer' },
    { slotIdx: 17, owner: 2, type: 'bunny' },
    { slotIdx: 18, owner: 1, type: 'chef' },
    { slotIdx: 19, owner: 2, type: 'unicorn' },
    { slotIdx: 20, owner: 1, type: 'barracks' },
    { slotIdx: 21, owner: 2, type: 'farm' },
    { slotIdx: 22, owner: 1, type: 'elephant' },
    { slotIdx: 23, owner: 2, type: 'squirrel' },
  ],
  false,
);
const synIds = new Set(synTest.map((s) => s.id));
assert.equal(synIds.size, 4, `Expected all 4 synergies, got ${[...synIds]}`);

// 4. Simulation Co-op smoke test (build, upgrade, sell, sendGold, Sync Ult, wave ticks)
const events = [];
const sim = new Simulation({ send: (m) => events.push(m) });
sim.players[0].connected = true;
sim.players[1].connected = true;
sim.startGame(false);
assert.equal(sim.players[0].gold, 250);
assert.equal(sim.players[1].gold, 250);
assert.equal(sim.buildTower(1, 16, 'deer'), null);
assert.equal(sim.buildTower(2, 17, 'bunny'), null);
assert.equal(sim.sendGold(1, 50), null);
assert.equal(sim.players[0].gold, 115); // 250 - 85 - 50
assert.equal(sim.players[1].gold, 230); // 250 - 70 + 50
assert.equal(sim.upgradeTower(1, 16, '2'), null);
assert.equal(sim.sellTower(2, 17), null);
sim.readyWave(1);
sim.readyWave(2);
assert.equal(sim.phase, 'wave');
assert.equal(sim.castUltimate(1, 'carrot_rain', 12, 8), null);
assert.equal(sim.castUltimate(2, 'unicorn_storm', 12.5, 8), null);
assert.ok(events.some((e) => e.type === 'boss_skill' && e.skillName === 'SYNC ULTIMATE!'), 'Sync Ultimate must fire');
for (let i = 0; i < 40; i++) sim.tick10Hz();

// 5. Ephemeral server HTTP + WebSocket test
const PORT = '3917';
const child = spawn(process.execPath, ['server/dist/index.js'], {
  env: { ...process.env, PORT },
  stdio: ['ignore', 'pipe', 'pipe'],
});

await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('Server boot timeout')), 5000);
  child.stdout.on('data', (d) => {
    if (d.toString().includes('listening')) {
      clearTimeout(timer);
      resolve();
    }
  });
  child.on('exit', (code) => {
    clearTimeout(timer);
    reject(new Error(`Server exited early with code ${code}`));
  });
});

try {
  const html = await new Promise((resolve, reject) => {
    http.get(`http://127.0.0.1:${PORT}/r/TEST01`, (res) => {
      assert.equal(res.statusCode, 200);
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => resolve(body));
    }).on('error', reject);
  });
  assert.ok(html.includes('Zoo Defense 3D'), 'SPA fallback must serve client index.html');

  await new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`);
    const timer = setTimeout(() => {
      ws.close();
      reject(new Error('WS smoke test timeout'));
    }, 5000);
    let gotSnap = false;
    ws.on('open', () => {
      ws.send(JSON.stringify({ type: 'join_room', roomId: 'TEST01', name: 'Tester' }));
    });
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'room_joined') {
        ws.send(JSON.stringify({ type: 'start_solo' }));
      } else if (msg.type === 'snap' && msg.phase === 'prep' && !gotSnap) {
        gotSnap = true;
        assert.equal(msg.players[0].gold, 360, 'Solo starting gold must be 360');
        clearTimeout(timer);
        ws.close();
        resolve();
      }
    });
    ws.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
  console.log('SMOKE TEST PASSED (shared defs, map, math, synergies, sync ult, HTTP SPA, WS /ws).');
} finally {
  child.kill('SIGTERM');
}
