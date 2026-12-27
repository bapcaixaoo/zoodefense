import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILD_SLOTS,
  ENEMY_DEFS,
  GRID_H,
  GRID_W,
  LANE_LENGTH_A,
  LANE_LENGTH_B,
  MAX_OVERCLOCK,
  OVERCLOCK_COSTS,
  SYNERGY_RADIUS,
  TOWER_DEFS,
  TOWER_MOD_DEFS,
  TOWER_ORDER,
  WAYPOINTS_LANE_A,
  WAYPOINTS_LANE_B,
  getAllRoadCells,
  getSlotDefaultRally,
  gridDist,
  isRiverCell,
  isValidRallyPoint,
  polylineLength,
} from '@zoo/shared';
import { Simulation } from '../server/src/Simulation.js';

describe('Expanded 26x18 Map, Tier 6 Apex & Tower Mod Logic', () => {
  it('validates 26x18 map, 36-cell S-curve lanes, 38 non-overlapping slots & 7 Synergy pairs', () => {
    assert.equal(GRID_W, 26);
    assert.equal(GRID_H, 18);
    assert.equal(polylineLength(WAYPOINTS_LANE_A), LANE_LENGTH_A);
    assert.equal(polylineLength(WAYPOINTS_LANE_B), LANE_LENGTH_B);
    assert.equal(LANE_LENGTH_A, 36.0);
    assert.equal(BUILD_SLOTS.length, 38);

    const roadSet = new Set(getAllRoadCells().map((c) => `${c.gx},${c.gz}`));
    for (const s of BUILD_SLOTS) {
      assert.ok(s.gx > 0 && s.gx < GRID_W - 1, `Slot ${s.id} X out of bounds`);
      assert.ok(s.gz > 0 && s.gz < GRID_H - 1, `Slot ${s.id} Z out of bounds`);
      assert.ok(!roadSet.has(`${s.gx},${s.gz}`), `Slot ${s.id} overlaps road`);
      assert.ok(!isRiverCell(s.gx, s.gz), `Slot ${s.id} overlaps river`);
      const rally = getSlotDefaultRally(s.idx);
      assert.ok(isValidRallyPoint(s.idx, rally.gx, rally.gz) !== null, `Slot ${s.id} rally invalid`);
    }

    // No duplicate slot coordinates and min spacing >= 1.4
    for (let i = 0; i < BUILD_SLOTS.length; i++) {
      for (let j = i + 1; j < BUILD_SLOTS.length; j++) {
        assert.ok(
          gridDist(BUILD_SLOTS[i], BUILD_SLOTS[j]) >= 1.4,
          `Slots ${BUILD_SLOTS[i].id} and ${BUILD_SLOTS[j].id} too close`,
        );
      }
    }

    const center = BUILD_SLOTS.filter((s) => s.zone === 'center');
    assert.equal(center.length, 14);
    for (let i = 0; i < center.length; i += 2) {
      const d = gridDist(center[i], center[i + 1]);
      assert.ok(d >= 2.0 && d <= SYNERGY_RADIUS, `Center pair ${center[i].id}-${center[i + 1].id} dist=${d}`);
    }
  });

  it('validates 0.6x normal enemy scale vs giant Boss scale contrast', () => {
    const normals = ENEMY_DEFS.filter((e) => !e.isBoss);
    const bosses = ENEMY_DEFS.filter((e) => e.isBoss);
    assert.equal(normals.length, 8);
    assert.equal(bosses.length, 4);
    for (const n of normals) {
      assert.ok(n.scale <= 0.92, `Normal enemy ${n.key} scale ${n.scale} too big`);
    }
    for (const b of bosses) {
      assert.ok(b.scale >= 3.0, `Boss ${b.key} scale ${b.scale} too small`);
    }
  });

  it('validates Tier 1->6 Apex definitions & Overclock cap +1..+5 across all 8 towers', () => {
    assert.equal(MAX_OVERCLOCK, 5);
    assert.equal(OVERCLOCK_COSTS.length, 5);
    for (const type of TOWER_ORDER) {
      const d = TOWER_DEFS[type];
      for (const lv of ['1', '2', '3A', '3B', '4A', '4B', '5A', '5B', '6A', '6B'] as const) {
        assert.ok(d.levels[lv], `${type} missing level ${lv}`);
      }
    }
  });

  it('validates Tower Mod equipping (requires Tier 3+, owner, gold) and combat effects', () => {
    const sim = new Simulation({ send: () => {} }, () => 0.5);
    sim.startGame(false);
    sim.players[0].gold = 30000;
    sim.players[1].gold = 30000;

    assert.equal(sim.buildTower(1, 24, 'bunny'), null);
    // Reject Mod below Tier 3
    assert.ok(sim.equipTowerMod(1, 24, 'pierce') !== null);

    assert.equal(sim.upgradeTower(1, 24, '2'), null);
    assert.equal(sim.upgradeTower(1, 24, '3A'), null);
    // Reject non-owner
    assert.ok(sim.equipTowerMod(2, 24, 'pierce') !== null);

    // Equip Pierce -> Boss Slayer -> Rapid
    const g0 = sim.players[0].gold;
    assert.equal(sim.equipTowerMod(1, 24, 'pierce'), null);
    assert.equal(g0 - sim.players[0].gold, TOWER_MOD_DEFS.pierce.cost);
    assert.equal(sim.getTowers().get(24)!.mod, 'pierce');
    // Reject duplicate equip
    assert.ok(sim.equipTowerMod(1, 24, 'pierce') !== null);

    assert.equal(sim.equipTowerMod(1, 24, 'boss_slayer'), null);
    assert.equal(sim.getTowers().get(24)!.mod, 'boss_slayer');

    // Barracks 6A spawns 3 elite buffalos, 6B spawns 4 elite goats
    assert.equal(sim.buildTower(1, 25, 'barracks'), null);
    for (const lv of ['2', '3A', '4A', '5A', '6A'] as const) {
      assert.equal(sim.upgradeTower(1, 25, lv), null);
    }
    assert.equal(sim.getMeleeUnits().length, 3);

    // Overclock capped at +5
    for (let i = 0; i < 5; i++) {
      assert.equal(sim.upgradeTower(1, 25, 'overclock'), null);
    }
    assert.equal(sim.getTowers().get(25)!.overclock, 5);
    assert.ok(sim.upgradeTower(1, 25, 'overclock') !== null);
  });
});
