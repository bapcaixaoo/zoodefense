import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GLOBAL_TECH_COSTS,
  TOWER_DEFS,
  TOWER_MOD_DEFS,
  TOWER_ORDER,
  WAVE_DEFS,
  getNextUpgradeTargets,
  getOverclockCost,
  getTowerTier,
  type TechBranch,
  type TowerLevel,
  type TowerMod,
  type TowerType,
  type UpgradeTarget,
} from '@zoo/shared';
import { Simulation } from '../server/src/Simulation.js';

interface BuildAction {
  owner: 1 | 2;
  slot: number;
  type: TowerType;
  target: TowerLevel;
  mod?: TowerMod;
}

interface WaveReport {
  won: boolean;
  endWave: number;
  gateHp: number;
  goldByMilestone: Record<number, { p1: number; p2: number; spent1: number; spent2: number }>;
  bossProgressPct: Record<number, number>;
  bossKilled: Record<number, boolean>;
}

function getNextStepToward(cur: TowerLevel, goal: TowerLevel): UpgradeTarget | null {
  if (cur === goal) return null;
  const targets = getNextUpgradeTargets(cur);
  if (targets.includes(goal)) return goal;
  if (cur === '1') return '2';
  if (cur === '2') {
    const br = goal.endsWith('A') ? '3A' : '3B';
    return br;
  }
  const br = goal.endsWith('A') ? 'A' : 'B';
  const curTier = getTowerTier(cur);
  if (curTier === 3) return `4${br}` as UpgradeTarget;
  if (curTier === 4) return `5${br}` as UpgradeTarget;
  if (curTier === 5) return `6${br}` as UpgradeTarget;
  return null;
}

function runFull20Wave(opts: {
  isSolo: boolean;
  plan: BuildAction[];
  techPlan: Array<{ owner: 1 | 2; branch: TechBranch; minTier: number }>;
  autoOverclock?: boolean;
  useUlt?: boolean;
  skipEarlyCall?: boolean;
}): WaveReport {
  const sim = new Simulation({ send: () => {} }, () => 0.5);
  sim.players[0].connected = true;
  sim.players[1].connected = true;
  sim.startGame(opts.isSolo);

  const goldByMilestone: WaveReport['goldByMilestone'] = {};
  const bossProgressPct: Record<number, number> = {};
  const bossKilled: Record<number, boolean> = {};
  let lastSeenWave = 1;
  const activeBossMaxProg = new Map<number, { wave: number; maxProg: number; hp: number }>();

  const trySpend = () => {
    const activeOwners: (1 | 2)[] = opts.isSolo ? [1] : [1, 2];

    for (const owner of activeOwners) {
      let didSpend = true;
      let guard = 0;
      while (didSpend && guard++ < 40) {
        didSpend = false;
        const p = sim.players[owner - 1];

        // 1. Follow prioritized build/upgrade/mod plan strictly in order!
        for (const step of opts.plan) {
          if (step.owner !== owner) continue;
          const existing = sim.getTowers().get(step.slot);
          if (!existing) {
            if (p.gold >= TOWER_DEFS[step.type].cost) {
              if (sim.buildTower(owner, step.slot, step.type) === null) {
                didSpend = true;
                break;
              }
            } else {
              // Save gold for this priority build slot in early game
              if (sim.wave <= 8 && sim.getTowers().size < 6) break;
            }
          } else {
            const nextLv = getNextStepToward(existing.level, step.target);
            if (nextLv && nextLv !== 'overclock') {
              const cost = TOWER_DEFS[existing.type].levels[nextLv].upgradeCost;
              if (p.gold >= cost) {
                if (sim.upgradeTower(owner, step.slot, nextLv) === null) {
                  didSpend = true;
                  break;
                }
              }
            } else if (step.mod && !existing.mod && getTowerTier(existing.level) >= 3) {
              if (p.gold >= TOWER_MOD_DEFS[step.mod].cost) {
                if (sim.equipTowerMod(owner, step.slot, step.mod) === null) {
                  didSpend = true;
                  break;
                }
              }
            }
          }
        }
        if (didSpend) continue;

        // 2. Global Tech upgrades up to target tiers
        for (const tp of opts.techPlan) {
          if (tp.owner !== owner) continue;
          const cur = p.tech[tp.branch];
          if (cur < tp.minTier) {
            const cost = GLOBAL_TECH_COSTS[cur];
            if (cost !== undefined && p.gold >= cost) {
              if (sim.upgradeTech(owner, tp.branch) === null) {
                didSpend = true;
                break;
              }
            }
          }
        }
        if (didSpend) continue;

        // 3. Optional Overclock +1..+5 late-game gold sink
        if (opts.autoOverclock) {
          for (const t of sim.getTowers().values()) {
            if (!opts.isSolo && t.owner !== owner) continue;
            if (t.type === 'farm') continue;
            if (getTowerTier(t.level) === 6) {
              const ocCost = getOverclockCost(t.overclock);
              if (ocCost !== null && p.gold >= ocCost) {
                if (sim.upgradeTower(owner, t.slot, 'overclock') === null) {
                  didSpend = true;
                  break;
                }
              }
            }
          }
        }
      }
    }
  };

  for (let tick = 0; tick < 22000; tick++) {
    if (sim.phase === 'won' || sim.phase === 'lost') break;

    if (sim.phase === 'prep') {
      trySpend();
      if (!opts.skipEarlyCall) {
        sim.readyWave(1);
        if (!opts.isSolo) sim.readyWave(2);
      }
    }

    sim.stepSim(0.1);

    // Track Boss max road progress
    for (const e of sim.getEnemies()) {
      if (e.isBoss) {
        const rec = activeBossMaxProg.get(e.id) ?? { wave: sim.wave, maxProg: 0, hp: e.hp };
        rec.maxProg = Math.max(rec.maxProg, e.progress);
        rec.hp = e.hp;
        activeBossMaxProg.set(e.id, rec);
      }
    }

    // Spend during wave too (so Farms/kills immediately fund upgrades)
    if (tick % 10 === 0) trySpend();

    // Auto-cast Ultimates on Boss or large wave clusters
    if (opts.useUlt && sim.phase === 'wave' && tick % 5 === 0) {
      const enemies = sim.getEnemies();
      const boss = enemies.find((e) => e.isBoss && e.hp > 0);
      const target = boss ?? (enemies.length >= 12 ? enemies.reduce((a, b) => (a.progress > b.progress ? a : b)) : null);
      if (target) {
        if (opts.isSolo) {
          if (sim.players[0].ultCd1 <= 0 && sim.players[0].ultCd2 <= 0 && target.progress >= 0.35) {
            sim.castUltimate(1, 'carrot_rain', target.gx, target.gz);
            sim.castUltimate(1, 'unicorn_storm', target.gx, target.gz);
          } else if (sim.players[0].ultCd1 <= 0 && (boss ? boss.shieldMagic > 0 : target.progress >= 0.55)) {
            sim.castUltimate(1, 'carrot_rain', target.gx, target.gz);
          } else if (sim.players[0].ultCd2 <= 0 && (boss ? boss.shieldPhys > 0 : target.progress >= 0.55)) {
            sim.castUltimate(1, 'unicorn_storm', target.gx, target.gz);
          }
        } else {
          if (sim.players[0].ultCd1 <= 0 && sim.players[1].ultCd1 <= 0 && target.progress >= 0.32) {
            sim.castUltimate(1, 'carrot_rain', target.gx, target.gz);
            sim.castUltimate(2, 'unicorn_storm', target.gx, target.gz);
          } else if (sim.players[0].ultCd1 <= 0 && boss && boss.shieldMagic > 0) {
            sim.castUltimate(1, 'carrot_rain', target.gx, target.gz);
          } else if (sim.players[1].ultCd1 <= 0 && boss && boss.shieldPhys > 0) {
            sim.castUltimate(2, 'unicorn_storm', target.gx, target.gz);
          }
        }
      }
    }

    if (sim.wave !== lastSeenWave || sim.phase === 'won' || sim.phase === 'lost') {
      const cleared = sim.phase === 'won' ? 20 : lastSeenWave;
      if (cleared === 5 || cleared === 10 || cleared === 15 || cleared === 20) {
        goldByMilestone[cleared] = {
          p1: Math.round(sim.players[0].gold),
          p2: Math.round(sim.players[1].gold),
          spent1: Math.round(sim.players[0].goldSpent),
          spent2: Math.round(sim.players[1].goldSpent),
        };
      }
      lastSeenWave = sim.wave;
    }
  }

  for (const [, rec] of activeBossMaxProg) {
    bossProgressPct[rec.wave] = Math.round(rec.maxProg * 1000) / 10;
    bossKilled[rec.wave] = rec.maxProg < 0.999 && sim.gateHp > 0;
  }

  return {
    won: sim.phase === 'won',
    endWave: sim.wave,
    gateHp: sim.gateHp,
    goldByMilestone,
    bossProgressPct,
    bossKilled,
  };
}

function makeCoopTacticalPlan(): BuildAction[] {
  return [
    // Opening defense covering Confluence + North/South early bends
    { owner: 1, slot: 24, type: 'bunny', target: '6A', mod: 'boss_slayer' },
    { owner: 2, slot: 25, type: 'unicorn', target: '6B', mod: 'boss_slayer' },
    { owner: 1, slot: 26, type: 'squirrel', target: '6B', mod: 'pierce' },
    { owner: 2, slot: 27, type: 'deer', target: '6B', mod: 'rapid' },
    // Early Farm investment (moderate, no hyper-inflation)
    { owner: 1, slot: 28, type: 'barracks', target: '5A', mod: 'rapid' },
    { owner: 2, slot: 29, type: 'farm', target: '4A' },
    { owner: 1, slot: 30, type: 'elephant', target: '5A', mod: 'rapid' },
    { owner: 2, slot: 31, type: 'chef', target: '5A', mod: 'rapid' },
    // Secondary choke firepower (Synergy pairs C9/C10, C11/C12, C13/C14)
    { owner: 1, slot: 32, type: 'unicorn', target: '5A', mod: 'pierce' },
    { owner: 2, slot: 33, type: 'bunny', target: '5B', mod: 'rapid' },
    { owner: 1, slot: 34, type: 'deer', target: '5A', mod: 'rapid' },
    { owner: 2, slot: 35, type: 'squirrel', target: '5A', mod: 'pierce' },
    { owner: 1, slot: 36, type: 'barracks', target: '4B', mod: 'pierce' },
    { owner: 2, slot: 37, type: 'elephant', target: '4B' },
    // North & South early slowdown/damage
    { owner: 1, slot: 9, type: 'squirrel', target: '4A' },
    { owner: 2, slot: 21, type: 'unicorn', target: '4A' },
  ];
}

function makeSoloTacticalPlan(): BuildAction[] {
  return [
    { owner: 1, slot: 24, type: 'bunny', target: '6A', mod: 'boss_slayer' },
    { owner: 1, slot: 25, type: 'unicorn', target: '6B', mod: 'boss_slayer' },
    { owner: 1, slot: 26, type: 'squirrel', target: '6B', mod: 'pierce' },
    { owner: 1, slot: 27, type: 'deer', target: '6B', mod: 'rapid' },
    { owner: 1, slot: 28, type: 'barracks', target: '5A', mod: 'rapid' },
    { owner: 1, slot: 29, type: 'farm', target: '4A' },
    { owner: 1, slot: 30, type: 'elephant', target: '5A', mod: 'rapid' },
    { owner: 1, slot: 31, type: 'chef', target: '5A', mod: 'rapid' },
    { owner: 1, slot: 32, type: 'unicorn', target: '5A', mod: 'pierce' },
    { owner: 1, slot: 33, type: 'bunny', target: '5B', mod: 'rapid' },
    { owner: 1, slot: 34, type: 'squirrel', target: '5A', mod: 'pierce' },
    { owner: 1, slot: 35, type: 'deer', target: '5A' },
  ];
}

describe('Full 20-Wave Quantitative Balance & Economy Simulation', () => {
  it('prints DPS/Gold parity & Farm ROI across all 8 towers', () => {
    const t6Ratios = TOWER_ORDER.filter((t) => t !== 'farm' && t !== 'elephant').flatMap((t) =>
      (['6A', '6B'] as const).map((lv) => {
        const s = TOWER_DEFS[t].levels[lv];
        const dps =
          t === 'barracks'
            ? (s.unitCount ?? 1) * (s.unitDmg ?? 0) * (s.unitAps ?? 1)
            : (s.damage ?? 0) * (s.aps ?? 1);
        return `${t}.${lv}=${(dps / s.totalCost).toFixed(3)}`;
      }),
    );
    console.log('[Balance] T6 base DPS/Gold:', t6Ratios.join(', '));

    const f1 = TOWER_DEFS.farm.levels['1'];
    const waveGold = (40 / (f1.incomeInterval ?? 13)) * (f1.incomeGold ?? 10) + (f1.waveBonus ?? 16);
    const roiWaves = f1.totalCost / waveGold;
    console.log(`[Balance] Farm T1 gold/wave=${waveGold.toFixed(1)}G, ROI=${roiWaves.toFixed(2)} waves`);
    assert.ok(roiWaves >= 2.0 && roiWaves <= 4.0, `Farm T1 ROI unhealthy: ${roiWaves.toFixed(2)}`);

    // Check total 20-wave swarm density & no-farm gold budget
    let totalEnemies = 0;
    let totalKillGold = 0;
    let clearPerPlayer = 0;
    for (const w of WAVE_DEFS) {
      clearPerPlayer += w.clearBonusPerPlayer;
      for (const g of w.groups) {
        totalEnemies += g.count;
        if (g.typeIdx <= 7) {
          totalKillGold += g.count * [6, 7, 11, 10, 15, 13, 18, 24][g.typeIdx];
        }
      }
    }
    const avgPerPlayerNoFarm = 250 + Math.round(totalKillGold / 2) + clearPerPlayer + 120 + 180 + 260;
    const maxTech1 = GLOBAL_TECH_COSTS.reduce((a, b) => a + b, 0);
    console.log(
      `[Balance] 20W totalEnemies=${totalEnemies} | NoFarmGold/player=${avgPerPlayerNoFarm}G | 1×Tech6=${maxTech1}G | 1×T6≈2800G`,
    );
    assert.ok(totalEnemies >= 900, `Expected massive 20W total enemy count, got ${totalEnemies}`);
  });

  it('Scenario 1 (Anti-Spam): Shallow build & All-Phys T4 spam MUST LOSE before Wave 20', () => {
    const shallowPlan: BuildAction[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((s, i) => ({
      owner: (i % 2 === 0 ? 1 : 2) as 1 | 2,
      slot: s,
      type: i % 2 === 0 ? 'bunny' : 'squirrel',
      target: '2',
    }));
    const repShallow = runFull20Wave({
      isSolo: false,
      plan: shallowPlan,
      techPlan: [],
      useUlt: false,
    });
    console.log('[Balance] Shallow Build result:', { won: repShallow.won, endWave: repShallow.endWave, gateHp: repShallow.gateHp });
    assert.equal(repShallow.won, false, 'Shallow build MUST lose before beating Wave 20!');

    // Scenario 1B: Dedicated All-Phys spam (upgraded to T4, NO magic, NO slow, NO barracks)
    const physSpam: BuildAction[] = [24, 25, 26, 27, 28, 29, 30, 31, 32, 33].map((s, i) => ({
      owner: (i % 2 === 0 ? 1 : 2) as 1 | 2,
      slot: s,
      type: i % 2 === 0 ? 'bunny' : 'squirrel',
      target: '4A',
    }));
    const repPhys = runFull20Wave({
      isSolo: false,
      plan: physSpam,
      techPlan: [],
      useUlt: false,
    });
    console.log('[Balance] All-Phys T4 Spam result:', { won: repPhys.won, endWave: repPhys.endWave, gateHp: repPhys.gateHp });
    assert.equal(repPhys.won, false, 'All-Phys T4 spam MUST lose before beating Wave 20!');
  });

  it('Scenario 2 (Co-op 2P Tactical 20W): MUST WIN with tight gold (<1000G leftover) & dramatic Boss pacing', () => {
    const rep = runFull20Wave({
      isSolo: false,
      plan: makeCoopTacticalPlan(),
      techPlan: [
        { owner: 1, branch: 'phys', minTier: 4 },
        { owner: 1, branch: 'ult', minTier: 3 },
        { owner: 1, branch: 'melee', minTier: 2 },
        { owner: 2, branch: 'magic', minTier: 4 },
        { owner: 2, branch: 'ult', minTier: 3 },
        { owner: 2, branch: 'phys', minTier: 2 },
      ],
      autoOverclock: true,
      useUlt: true,
    });
    console.log('[Balance] Co-op 2P Tactical:', JSON.stringify(rep));
    assert.equal(rep.won, true, `Co-op Tactical MUST win W20 (lost at W${rep.endWave}, hp=${rep.gateHp})`);
    for (const bw of [5, 10, 15, 20]) {
      const pct = rep.bossProgressPct[bw] ?? 0;
      assert.ok(pct >= 55 && pct <= 94, `Co-op Boss W${bw} pacing out of tense band (55–94%): ${pct}%`);
    }
    const w20 = rep.goldByMilestone[20];
    assert.ok(w20, 'Missing W20 gold milestone');
    assert.ok(w20.p1 < 1000 && w20.p2 < 1000, `Excess leftover gold at W20: P1=${w20.p1}G P2=${w20.p2}G (must be < 1000G)`);
  });

  it('Scenario 3 (Solo 1P Tactical 20W): MUST WIN with tight gold (<1000G leftover) & dramatic Boss pacing', () => {
    const rep = runFull20Wave({
      isSolo: true,
      plan: makeSoloTacticalPlan(),
      techPlan: [
        { owner: 1, branch: 'phys', minTier: 4 },
        { owner: 1, branch: 'magic', minTier: 4 },
        { owner: 1, branch: 'ult', minTier: 3 },
        { owner: 1, branch: 'melee', minTier: 2 },
      ],
      autoOverclock: true,
      useUlt: true,
    });
    console.log('[Balance] Solo 1P Tactical:', JSON.stringify(rep));
    assert.equal(rep.won, true, `Solo Tactical MUST win W20 (lost at W${rep.endWave}, hp=${rep.gateHp})`);
    for (const bw of [5, 10, 15, 20]) {
      const pct = rep.bossProgressPct[bw] ?? 0;
      assert.ok(pct >= 55 && pct <= 94, `Solo Boss W${bw} pacing out of tense band (55–94%): ${pct}%`);
    }
    const w20 = rep.goldByMilestone[20];
    assert.ok(w20, 'Missing Solo W20 gold milestone');
    assert.ok(w20.p1 < 1000, `Excess Solo leftover gold at W20: ${w20.p1}G (must be < 1000G)`);
  });
});
