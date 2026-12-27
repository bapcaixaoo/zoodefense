import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { TOWER_ORDER, type TowerLevel } from '@zoo/shared';
import { Simulation } from '../server/src/Simulation.js';

describe('Server Performance Stress Test (Render Free 0.1 CPU target)', () => {
  it('simulates 115 enemies + Boss 4 + 26 Tier 5–6 towers under 10ms/tick average', () => {
    const sim = new Simulation({ send: () => {} }, () => 0.5);
    sim.startGame(false);
    sim.players[0].gold = 500000;
    sim.players[1].gold = 500000;
    sim.wave = 20;
    sim.phase = 'wave';

    // Build 26 high-tier towers across the expanded 38-slot map
    for (let slot = 0; slot < 26; slot++) {
      const owner: 1 | 2 = slot % 2 === 0 ? 1 : 2;
      const type = TOWER_ORDER[slot % TOWER_ORDER.length];
      if (type === 'farm' && slot >= 6) {
        assert.equal(sim.buildTower(owner, slot, 'bunny'), null);
      } else {
        assert.equal(sim.buildTower(owner, slot, type), null);
      }
      const br = slot % 4 < 2 ? 'A' : 'B';
      const path: TowerLevel[] = ['2', `3${br}` as TowerLevel, `4${br}` as TowerLevel, `5${br}` as TowerLevel, `6${br}` as TowerLevel];
      for (const lv of path) sim.upgradeTower(owner, slot, lv);
      sim.equipTowerMod(owner, slot, slot % 3 === 0 ? 'pierce' : slot % 3 === 1 ? 'boss_slayer' : 'rapid');
    }

    // Spawn 115 mixed enemies + Boss 4 Mecha Titan-X
    for (let i = 0; i < 115; i++) {
      const typeIdx = i % 8;
      const lane: 0 | 1 = i % 2 === 0 ? 0 : 1;
      const prog = 0.05 + (i % 40) * 0.015;
      sim.spawnEnemy(typeIdx, lane, prog);
    }
    sim.spawnEnemy(11, 0, 0.25);

    const TICKS = 160;
    const t0 = performance.now();
    for (let i = 0; i < TICKS; i++) {
      sim.stepSim(0.1);
      sim.emitSnap();
      // Keep population topped up during stress window
      if (sim.getEnemies().length < 95) {
        for (let k = 0; k < 25; k++) {
          sim.spawnEnemy(k % 8, (k % 2) as 0 | 1, 0.05 + (k % 10) * 0.02);
        }
      }
    }
    const elapsedMs = performance.now() - t0;
    const avgTickMs = elapsedMs / TICKS;
    console.log(
      `[Perf] ${TICKS} ticks (avg ~100 enemies + Boss 4 + 26 T6 towers): total=${elapsedMs.toFixed(1)}ms, avg=${avgTickMs.toFixed(3)}ms/tick`,
    );
    assert.ok(avgTickMs < 10.0, `Tick too slow for 0.1 CPU: ${avgTickMs.toFixed(3)}ms/tick (limit 10ms)`);
  });
});
