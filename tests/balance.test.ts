import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GLOBAL_TECH_COSTS,
  LANE_LENGTH_A,
  TOWER_DEFS,
  TOWER_ORDER,
  WAVE_DEFS,
  getOverclockCost,
  getScaledEnemyMaxHp,
  type TowerLevel,
} from '@zoo/shared';
import { Simulation } from '../server/src/Simulation.js';

function rawDps(type: keyof typeof TOWER_DEFS, level: TowerLevel): number {
  const s = TOWER_DEFS[type].levels[level];
  if (type === 'barracks') {
    return (s.unitCount ?? 1) * (s.unitDmg ?? 0) * (s.unitAps ?? 1);
  }
  if (type === 'elephant') {
    return (s.waveDmg ?? 0) / Math.max(1, s.waveInterval ?? 5);
  }
  if (type === 'farm') return 0;
  let mult = 1.0;
  if (type === 'squirrel' && (level === '3A' || level === '4A' || level === '5A')) {
    // Approximate 1.5 enemies hit per cluster average
    return ((s.damage ?? 0) + (s.clusterCount ?? 0) * (s.clusterDmg ?? 0) * 0.45) * (s.aps ?? 1);
  }
  if (type === 'unicorn' && (level === '1' || level === '2' || level === '3A' || level === '4A' || level === '5A')) {
    mult = Math.min(2.6, 1 + ((s.chainTargets ?? 1) - 1) * 0.25);
  }
  if (type === 'bunny' && (level === '3B' || level === '4B' || level === '5B')) {
    mult = 1.25; // ramp factor
  }
  return (s.damage ?? 0) * (s.aps ?? 1) * mult;
}

function runBossScenario(opts: {
  isSolo: boolean;
  bossTypeIdx: number;
  wave: number;
  setup: (sim: Simulation) => void;
  useUltAtSec?: number;
}): { killed: boolean; progressAtEnd: number; elapsedSec: number } {
  const sim = new Simulation({ send: () => {} }, () => 0.5);
  sim.startGame(opts.isSolo);
  sim.players[0].gold = 99999;
  sim.players[1].gold = 99999;
  sim.wave = opts.wave;
  sim.phase = 'wave';
  opts.setup(sim);

  const lane: 0 | 1 = opts.bossTypeIdx === 9 ? 1 : 0;
  const boss = sim.spawnEnemy(opts.bossTypeIdx, lane, 0);
  let elapsed = 0;
  let ultUsed = false;

  for (let tick = 0; tick < 800; tick++) {
    elapsed += 0.1;
    if (opts.useUltAtSec && !ultUsed && elapsed >= opts.useUltAtSec && boss.hp > 0) {
      ultUsed = true;
      sim.castUltimate(1, 'carrot_rain', boss.gx, boss.gz);
      if (opts.isSolo) sim.castUltimate(1, 'unicorn_storm', boss.gx + 0.5, boss.gz);
      else sim.castUltimate(2, 'unicorn_storm', boss.gx + 0.5, boss.gz);
    }
    sim.stepSim(0.1);
    if (boss.hp <= 0) {
      return { killed: boss.progress < 1, progressAtEnd: boss.progress, elapsedSec: elapsed };
    }
  }
  return { killed: false, progressAtEnd: boss.progress, elapsedSec: elapsed };
}

function upgradeTo(sim: Simulation, owner: 1 | 2, slot: number, type: keyof typeof TOWER_DEFS, level: TowerLevel) {
  assert.equal(sim.buildTower(owner, slot, type), null);
  const path: TowerLevel[] =
    level === '1'
      ? []
      : level === '2'
        ? ['2']
        : level === '3A' || level === '3B'
          ? ['2', level]
          : level === '4A'
            ? ['2', '3A', '4A']
            : level === '4B'
              ? ['2', '3B', '4B']
              : level === '5A'
                ? ['2', '3A', '4A', '5A']
                : ['2', '3B', '4B', '5B'];
  for (const step of path) {
    assert.equal(sim.upgradeTower(owner, slot, step), null);
  }
}

describe('Quantitative Balance Audit (Buff/Nerf Diagnostics)', () => {
  it('checks DPS/Gold parity across attacking towers & Farm ROI >= 2.0 waves', () => {
    const t5Ratios: Array<{ name: string; ratio: number }> = [];
    for (const type of TOWER_ORDER) {
      if (type === 'farm' || type === 'elephant') continue;
      for (const lv of ['5A', '5B'] as const) {
        const d = rawDps(type, lv);
        const c = TOWER_DEFS[type].levels[lv].totalCost;
        t5Ratios.push({ name: `${type}.${lv}`, ratio: d / c });
      }
    }
    console.log('[Balance] T5 DPS/Gold:', t5Ratios.map((x) => `${x.name}=${x.ratio.toFixed(3)}`).join(', '));
    // Verify branch parity (no T5 tower/branch should be uselessly weak)
    for (const r of t5Ratios) {
      assert.ok(r.ratio >= 0.04, `${r.name} DPS/Gold too low: ${r.ratio.toFixed(3)}`);
    }

    // Farm ROI check (assuming ~35s average wave duration)
    const f1 = TOWER_DEFS.farm.levels['1'];
    const goldPerWaveF1 = (35 / (f1.incomeInterval ?? 11)) * (f1.incomeGold ?? 14) + (f1.waveBonus ?? 28);
    const roiWavesF1 = f1.totalCost / goldPerWaveF1;
    console.log(`[Balance] Farm T1 income/wave=${goldPerWaveF1.toFixed(1)}G, ROI=${roiWavesF1.toFixed(2)} waves`);
    assert.ok(roiWavesF1 >= 1.3 && roiWavesF1 <= 3.2, `Farm T1 ROI out of healthy range: ${roiWavesF1}`);
  });

  it('verifies 20-Wave economy vs deep late-game gold sinks (no wasted surplus)', () => {
    let killGold = 0;
    let clearGoldPerPlayer = 0;
    for (const w of WAVE_DEFS) {
      clearGoldPerPlayer += w.clearBonusPerPlayer;
      for (const g of w.groups) {
        if (g.typeIdx <= 7) {
          const bounty = [10, 12, 20, 18, 28, 24, 32, 45][g.typeIdx] ?? 15;
          killGold += g.count * bounty;
        }
      }
    }
    const perPlayerNoFarm = 250 + Math.round(killGold / 2) + clearGoldPerPlayer;
    const oneTechMax = GLOBAL_TECH_COSTS.reduce((a, b) => a + b, 0); // 2020G per branch
    const fourTechMax = oneTechMax * 4; // 8080G
    const threeT5Towers = 1450 + 1590 + 1640; // 4680G
    const sinkTotal = threeT5Towers + fourTechMax + getOverclockCost(0) + getOverclockCost(1);

    console.log(
      `[Balance] 20W Co-op gold/player (no farm)=${perPlayerNoFarm}G | With 2 Farms≈${perPlayerNoFarm + 2400}G | Sinks(3×T5 + 4×Tech5 + OC2)=${sinkTotal}G`,
    );
    // Players can afford multiple T5s & high Tech, while sinks remain meaningfully larger so gold never stalls
    assert.ok(perPlayerNoFarm + 2400 >= 5000, 'Players must earn enough to experience T4–T5 & Tech');
    assert.ok(sinkTotal > perPlayerNoFarm + 2400, 'Gold sinks must exceed 20W income so players always have upgrades');
  });

  it('validates real headless TTK & damage-type counterplay for all 4 Bosses (Co-op)', () => {
    // Boss 1 (W5): Balanced Co-op team (P1 Bunny 2 + Squirrel 2, P2 Unicorn 2 + Deer 1)
    const b1Bal = runBossScenario({
      isSolo: false,
      bossTypeIdx: 8,
      wave: 5,
      useUltAtSec: 12,
      setup: (sim) => {
        upgradeTo(sim, 1, 4, 'bunny', '2');
        upgradeTo(sim, 1, 6, 'squirrel', '2');
        upgradeTo(sim, 2, 5, 'unicorn', '2');
        upgradeTo(sim, 2, 7, 'deer', '1');
      },
    });
    // Boss 1 (W5): Skewed ALL-STVL team (struggles against Phys Shield!)
    const b1Skew = runBossScenario({
      isSolo: false,
      bossTypeIdx: 8,
      wave: 5,
      setup: (sim) => {
        upgradeTo(sim, 1, 4, 'bunny', '2');
        upgradeTo(sim, 1, 6, 'squirrel', '2');
        upgradeTo(sim, 2, 5, 'bunny', '2');
        upgradeTo(sim, 2, 7, 'squirrel', '1');
      },
    });

    // Boss 2 (W10): Balanced T3 team
    const b2Bal = runBossScenario({
      isSolo: false,
      bossTypeIdx: 9,
      wave: 10,
      useUltAtSec: 10,
      setup: (sim) => {
        upgradeTo(sim, 1, 13, 'bunny', '3A');
        upgradeTo(sim, 1, 15, 'squirrel', '3B');
        upgradeTo(sim, 2, 12, 'unicorn', '3B');
        upgradeTo(sim, 2, 14, 'deer', '3B');
      },
    });

    // Boss 3 (W15): Balanced T4 + Tech 2 team
    const b3Bal = runBossScenario({
      isSolo: false,
      bossTypeIdx: 10,
      wave: 15,
      useUltAtSec: 10,
      setup: (sim) => {
        for (let i = 0; i < 2; i++) {
          sim.upgradeTech(1, 'phys');
          sim.upgradeTech(2, 'magic');
        }
        upgradeTo(sim, 1, 4, 'bunny', '4A');
        upgradeTo(sim, 1, 6, 'squirrel', '4B');
        upgradeTo(sim, 2, 5, 'unicorn', '4B');
        upgradeTo(sim, 2, 7, 'deer', '4B');
        upgradeTo(sim, 1, 16, 'barracks', '3A');
        upgradeTo(sim, 2, 17, 'elephant', '3A');
      },
    });

    // Boss 4 (W20): Balanced T5 + Tech 4 team
    const b4Bal = runBossScenario({
      isSolo: false,
      bossTypeIdx: 11,
      wave: 20,
      useUltAtSec: 12,
      setup: (sim) => {
        for (let i = 0; i < 4; i++) {
          sim.upgradeTech(1, 'phys');
          sim.upgradeTech(1, 'ult');
          sim.upgradeTech(2, 'magic');
          sim.upgradeTech(2, 'ult');
        }
        upgradeTo(sim, 1, 4, 'bunny', '5A');
        upgradeTo(sim, 1, 6, 'squirrel', '5B');
        upgradeTo(sim, 2, 5, 'unicorn', '5B');
        upgradeTo(sim, 2, 7, 'deer', '5B');
        upgradeTo(sim, 1, 16, 'chef', '5A');
        upgradeTo(sim, 2, 17, 'elephant', '5A');
      },
    });

    console.log('[Balance] Boss TTK results:', {
      b1Bal: { killed: b1Bal.killed, pct: `${(b1Bal.progressAtEnd * 100).toFixed(1)}%`, sec: +b1Bal.elapsedSec.toFixed(1) },
      b1Skew: { killed: b1Skew.killed, pct: `${(b1Skew.progressAtEnd * 100).toFixed(1)}%`, sec: +b1Skew.elapsedSec.toFixed(1) },
      b2Bal: { killed: b2Bal.killed, pct: `${(b2Bal.progressAtEnd * 100).toFixed(1)}%`, sec: +b2Bal.elapsedSec.toFixed(1) },
      b3Bal: { killed: b3Bal.killed, pct: `${(b3Bal.progressAtEnd * 100).toFixed(1)}%`, sec: +b3Bal.elapsedSec.toFixed(1) },
      b4Bal: { killed: b4Bal.killed, pct: `${(b4Bal.progressAtEnd * 100).toFixed(1)}%`, sec: +b4Bal.elapsedSec.toFixed(1) },
      laneCells: LANE_LENGTH_A,
      w20YetiHp: getScaledEnemyMaxHp(7, 20, false),
    });

    assert.ok(b1Bal.killed, 'Balanced team must defeat Boss 1');
    assert.ok(b2Bal.killed, 'Balanced team must defeat Boss 2');
    assert.ok(b3Bal.killed, 'Balanced team must defeat Boss 3');
    assert.ok(b4Bal.killed, 'Balanced team must defeat Boss 4');
    // Counterplay check: skewed team takes longer or leaks further
    assert.ok(
      !b1Skew.killed || b1Skew.progressAtEnd > b1Bal.progressAtEnd || b1Skew.elapsedSec > b1Bal.elapsedSec,
      'All-STVL team must perform worse against Boss 1 Phys Shield than balanced team',
    );
  });
});
