import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SYNERGY_RADIUS,
  TECH_CRIT_MULT,
  applyCrit,
  calcEffectiveAPS,
  calcMagicDamage,
  calcPhysicalDamage,
  computeSynergyLinks,
  getTechMagicDmgMult,
  getTechMagicPen,
  getTechMeleeArmorBonus,
  getTechMeleeHpMult,
  getTechMeleeRespawnMult,
  getTechPhysCritChance,
  getTechPhysDmgMult,
  getTechUltCdMult,
  getTechUltDmgMult,
  BUILD_SLOTS,
  gridDist,
} from '@zoo/shared';

function approx(actual: number, expected: number, eps = 1e-4, msg?: string) {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    msg ?? `Expected ${actual} to be within ${eps} of ${expected}`,
  );
}

describe('damageMath & Global Tech formulas', () => {
  it('computes physical damage with armor & shred correctly', () => {
    approx(calcPhysicalDamage(100, 0, 0), 100);
    approx(calcPhysicalDamage(100, 100, 0), 50);
    approx(calcPhysicalDamage(100, 100, 0.5), 100 / 1.5);
    // Shred clamped at 90%
    approx(calcPhysicalDamage(100, 100, 2.0), 100 / 1.1);
    approx(calcPhysicalDamage(100, 100, -0.5), 50);
  });

  it('computes magic damage with MR & combined shred/pen clamping', () => {
    approx(calcMagicDamage(100, 160, 0), 100 / 2.6);
    approx(calcMagicDamage(100, 100, 0.3 + getTechMagicPen(5)), 100 / 1.45);
    // Clamped at 0.9 max reduction
    approx(calcMagicDamage(100, 200, 0.8 + 0.5), 100 / 1.2);
  });

  it('enforces Effective APS hard cap <= 4.0', () => {
    approx(calcEffectiveAPS(1.0, 0.25), 1.25);
    approx(calcEffectiveAPS(3.1, 0.8), 4.0);
    approx(calcEffectiveAPS(5.0, 0.0), 4.0);
  });

  it('computes Global Tech scaling across tiers 0..5', () => {
    approx(getTechPhysDmgMult(0), 1.0);
    approx(getTechPhysDmgMult(5), 1.5);
    approx(getTechPhysCritChance(5), 0.15);
    assert.deepEqual(applyCrit(100, 0.15, 0.1), { dmg: 100 * TECH_CRIT_MULT, isCrit: true });
    assert.deepEqual(applyCrit(100, 0.15, 0.5), { dmg: 100, isCrit: false });

    approx(getTechMagicDmgMult(3), 1.3);
    approx(getTechMagicPen(4), 0.2);

    approx(getTechMeleeHpMult(5), 1.75);
    assert.equal(getTechMeleeArmorBonus(5), 50);
    approx(getTechMeleeRespawnMult(5), 0.6);

    approx(getTechUltCdMult(5), 0.6);
    approx(getTechUltDmgMult(5), 1.75);
  });

  it('computes all 4 Co-op Synergies accurately inside/outside 3.2 cells', () => {
    // Pair C1 (10,7) and C2 (10,9) are exactly 2.0 cells apart
    assert.ok(gridDist(BUILD_SLOTS[16], BUILD_SLOTS[17]) <= SYNERGY_RADIUS);
    // Pair A1 (2,2) and B1 (2,14) are 12.0 cells apart
    assert.ok(gridDist(BUILD_SLOTS[0], BUILD_SLOTS[8]) > SYNERGY_RADIUS);

    const links = computeSynergyLinks(
      [
        { slotIdx: 16, owner: 1, type: 'deer' },
        { slotIdx: 17, owner: 2, type: 'bunny' }, // shatter
        { slotIdx: 18, owner: 1, type: 'chef' },
        { slotIdx: 19, owner: 2, type: 'unicorn' }, // conductive
        { slotIdx: 20, owner: 1, type: 'barracks' },
        { slotIdx: 21, owner: 2, type: 'farm' }, // fortress
        { slotIdx: 22, owner: 1, type: 'elephant' },
        { slotIdx: 23, owner: 2, type: 'squirrel' }, // triumph
      ],
      false,
    );

    const ids = new Set(links.map((l) => l.id));
    assert.ok(ids.has('shatter'));
    assert.ok(ids.has('conductive'));
    assert.ok(ids.has('fortress'));
    assert.ok(ids.has('triumph'));

    // Same-owner pair in Co-op must NOT trigger synergy
    const sameOwner = computeSynergyLinks(
      [
        { slotIdx: 16, owner: 1, type: 'deer' },
        { slotIdx: 17, owner: 1, type: 'bunny' },
      ],
      false,
    );
    assert.equal(sameOwner.length, 0);

    // Same-owner pair in Solo DOES trigger synergy if different tower types
    const soloSyn = computeSynergyLinks(
      [
        { slotIdx: 16, owner: 1, type: 'deer' },
        { slotIdx: 17, owner: 1, type: 'bunny' },
      ],
      true,
    );
    assert.equal(soloSyn.length, 1);
    assert.equal(soloSyn[0].id, 'shatter');

    // Too far apart must NOT trigger synergy
    const farSyn = computeSynergyLinks(
      [
        { slotIdx: 0, owner: 1, type: 'deer' },
        { slotIdx: 8, owner: 2, type: 'bunny' },
      ],
      false,
    );
    assert.equal(farSyn.length, 0);
  });
});
