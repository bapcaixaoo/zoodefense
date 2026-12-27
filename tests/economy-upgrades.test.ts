import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GATE_SHIELD_COSTS,
  GLOBAL_TECH_COSTS,
  MAX_FARMS_PER_PLAYER,
  SELL_REFUND_RATE,
  TOWER_DEFS,
  getGateRepairCost,
  getOverclockCost,
  type ServerMessage,
} from '@zoo/shared';
import { Simulation } from '../server/src/Simulation.js';

function makeSim(rng = () => 0.5) {
  const msgs: ServerMessage[] = [];
  const sim = new Simulation({ send: (m) => msgs.push(m) }, rng);
  return { sim, msgs };
}

describe('Economy, Multi-Tier Upgrades (T1–T5 + Overclock), Global Tech & Gate Fortification', () => {
  it('enforces build cost, max 2 farms/player, and 75% sell refund', () => {
    const { sim } = makeSim();
    sim.startGame(false);
    sim.players[0].gold = 1000;

    assert.equal(sim.buildTower(1, 0, 'farm'), null);
    assert.equal(sim.buildTower(1, 1, 'farm'), null);
    assert.ok(sim.buildTower(1, 2, 'farm') !== null, `Max ${MAX_FARMS_PER_PLAYER} farms per player`);

    const gBeforeSell = sim.players[0].gold;
    assert.equal(sim.sellTower(1, 0), null);
    assert.equal(sim.players[0].gold, gBeforeSell + Math.floor(TOWER_DEFS.farm.cost * SELL_REFUND_RATE));
  });

  it('supports Co-op gold transfer and rejects invalid transfers', () => {
    const { sim } = makeSim();
    sim.startGame(false);
    const p1Before = sim.players[0].gold;
    const p2Before = sim.players[1].gold;
    assert.equal(sim.sendGold(1, 50), null);
    assert.equal(sim.players[0].gold, p1Before - 50);
    assert.equal(sim.players[1].gold, p2Before + 50);
    assert.equal(sim.players[0].goldSent, 50);

    sim.players[0].gold = 20;
    assert.ok(sim.sendGold(1, 50) !== null);
  });

  it('validates complete T1 -> T2 -> 3A -> 4A -> 5A -> Overclock +1/+2/+3 upgrade chain & rejections', () => {
    const { sim } = makeSim();
    sim.startGame(false);
    sim.players[0].gold = 50000;
    sim.players[1].gold = 50000;

    assert.equal(sim.buildTower(1, 0, 'bunny'), null);
    // Reject skipping tiers
    assert.ok(sim.upgradeTower(1, 0, '3A') !== null);
    assert.ok(sim.upgradeTower(1, 0, 'overclock') !== null);
    // Reject non-owner upgrade in Co-op
    assert.ok(sim.upgradeTower(2, 0, '2') !== null);

    assert.equal(sim.upgradeTower(1, 0, '2'), null);
    assert.equal(sim.upgradeTower(1, 0, '3A'), null);
    // Reject switching branch at T4
    assert.ok(sim.upgradeTower(1, 0, '4B') !== null);
    assert.equal(sim.upgradeTower(1, 0, '4A'), null);
    assert.ok(sim.upgradeTower(1, 0, '5B') !== null);
    assert.equal(sim.upgradeTower(1, 0, '5A'), null);

    // Overclock +1, +2, +3
    const g0 = sim.players[0].gold;
    assert.equal(sim.upgradeTower(1, 0, 'overclock'), null);
    assert.equal(sim.getTowers().get(0)!.overclock, 1);
    assert.equal(g0 - sim.players[0].gold, getOverclockCost(0));

    const g1 = sim.players[0].gold;
    assert.equal(sim.upgradeTower(1, 0, 'overclock'), null);
    assert.equal(sim.getTowers().get(0)!.overclock, 2);
    assert.equal(g1 - sim.players[0].gold, getOverclockCost(1));

    const g2 = sim.players[0].gold;
    assert.equal(sim.upgradeTower(1, 0, 'overclock'), null);
    assert.equal(sim.getTowers().get(0)!.overclock, 3);
    assert.equal(g2 - sim.players[0].gold, getOverclockCost(2));

    // Verify 75% sell refund includes ALL invested gold through Overclock +3
    const totalInvested = sim.getTowers().get(0)!.invested;
    const beforeSell = sim.players[0].gold;
    assert.equal(sim.sellTower(1, 0), null);
    assert.equal(sim.players[0].gold, beforeSell + Math.floor(totalInvested * SELL_REFUND_RATE));
  });

  it('upgrades all 4 Global Tech branches up to tier 5 and updates barracks units live', () => {
    const { sim } = makeSim();
    sim.startGame(false);
    sim.players[0].gold = 20000;
    assert.equal(sim.buildTower(1, 16, 'barracks'), null);
    const baseHp = sim.getMeleeUnits()[0].maxHp;
    const baseArmor = sim.getMeleeUnits()[0].armor;

    for (let lvl = 0; lvl < 5; lvl++) {
      const before = sim.players[0].gold;
      assert.equal(sim.upgradeTech(1, 'melee'), null);
      assert.equal(before - sim.players[0].gold, GLOBAL_TECH_COSTS[lvl]);
    }
    // Reject level 6
    assert.ok(sim.upgradeTech(1, 'melee') !== null);

    // Check melee HP (+75%) and Armor (+50)
    assert.equal(sim.getMeleeUnits()[0].maxHp, Math.round(baseHp * 1.75));
    assert.equal(sim.getMeleeUnits()[0].armor, baseArmor + 50);

    // Max other branches
    for (const b of ['phys', 'magic', 'ult'] as const) {
      for (let i = 0; i < 5; i++) assert.equal(sim.upgradeTech(1, b), null);
      assert.ok(sim.upgradeTech(1, b) !== null);
    }
  });

  it('handles shared Gate Repair & 3-layer Gate Energy Shield rules accurately', () => {
    const { sim } = makeSim();
    sim.startGame(false);
    sim.players[0].gold = 5000;
    sim.players[1].gold = 5000;

    // Cannot repair full gate
    assert.ok(sim.repairGate(1) !== null);

    // Buy 3 shields
    for (let i = 0; i < 3; i++) {
      const before = sim.players[i % 2].gold;
      assert.equal(sim.buyGateShield((i % 2 === 0 ? 1 : 2) as 1 | 2), null);
      assert.equal(before - sim.players[i % 2].gold, GATE_SHIELD_COSTS[i]);
    }
    assert.ok(sim.buyGateShield(1) !== null);
    assert.equal(sim.gateShields, 3);

    // Normal enemy leak consumed by 1 shield => 0 HP lost
    // Also spawn far enough from any wave clear by keeping a living dummy enemy
    sim.phase = 'wave';
    sim.spawnEnemy(7, 1, 0.05);
    sim.spawnEnemy(0, 0, 0.999);
    sim.stepSim(0.2);
    assert.equal(sim.gateHp, 20);
    assert.equal(sim.gateShields, 2);

    // Boss leak consumed by 1 shield => 50% damage (5 instead of 10)
    sim.spawnEnemy(8, 0, 0.999);
    sim.stepSim(0.2);
    assert.equal(sim.gateHp, 15);
    assert.equal(sim.gateShields, 1);

    // Repair escalates cost by +75G per use and caps at 20 HP
    const r0 = sim.players[0].gold;
    assert.equal(sim.repairGate(1), null);
    assert.equal(sim.gateHp, 17);
    assert.equal(r0 - sim.players[0].gold, getGateRepairCost(0));

    const r1 = sim.players[1].gold;
    assert.equal(sim.repairGate(2), null);
    assert.equal(sim.gateHp, 19);
    assert.equal(r1 - sim.players[1].gold, getGateRepairCost(1));

    assert.equal(sim.repairGate(1), null);
    assert.equal(sim.gateHp, 20); // capped
  });
});
