import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILD_SLOTS,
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
  gridDist,
} from '@zoo/shared';

function approx(actual: number, expected: number, eps = 1e-4, msg?: string) {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    msg ?? `Expected ${actual} to be within ${eps} of ${expected}`,
  );
}

describe('damageMath & Global Tech formulas (6 tiers)', () => {
  it('computes physical damage with armor & shred correctly', () => {
    approx(calcPhysicalDamage(100, 0, 0), 100);
    approx(calcPhysicalDamage(100, 100, 0), 50);
    approx(calcPhysicalDamage(100, 100, 0.5), 100 / 1.5);
    approx(calcPhysicalDamage(100, 100, 2.0), 100 / 1.1);
    approx(calcPhysicalDamage(100, 100, -0.5), 50);
  });

  it('computes magic damage with MR & combined shred/pen clamping', () => {
    approx(calcMagicDamage(100, 160, 0), 100 / 2.6);
    approx(calcMagicDamage(100, 100, 0.3 + getTechMagicPen(6)), 100 / 1.4);
    approx(calcMagicDamage(100, 200, 0.8 + 0.5), 100 / 1.2);
  });

  it('enforces Effective APS hard cap <= 4.0', () => {
    approx(calcEffectiveAPS(1.0, 0.25), 1.25);
    approx(calcEffectiveAPS(3.1, 0.8), 4.0);
    approx(calcEffectiveAPS(5.0, 0.0), 4.0);
  });

  it('computes Global Tech scaling across tiers 0..6', () => {
    approx(getTechPhysDmgMult(0), 1.0);
    approx(getTechPhysDmgMult(6), 1.48);
    approx(getTechPhysCritChance(6), 0.18);
    assert.deepEqual(applyCrit(100, 0.18, 0.1), { dmg: 100 * TECH_CRIT_MULT, isCrit: true });
    assert.deepEqual(applyCrit(100, 0.18, 0.5), { dmg: 100, isCrit: false });

    approx(getTechMagicDmgMult(3), 1.24);
    approx(getTechMagicPen(6), 0.3);

    approx(getTechMeleeHpMult(6), 1.84);
    assert.equal(getTechMeleeArmorBonus(6), 60);
    approx(getTechMeleeRespawnMult(6), 0.58);

    approx(getTechUltCdMult(6), 0.58);
    approx(getTechUltDmgMult(6), 1.84);
  });

  it('computes all 4 Co-op Synergies accurately inside/outside 3.2 cells on 26x18 map', () => {
    // Center pairs start at slotIdx 24 (C1..C14)
    assert.ok(gridDist(BUILD_SLOTS[24], BUILD_SLOTS[25]) <= SYNERGY_RADIUS);
    // A1 (2,1) and B1 (2,15) are 14.0 cells apart
    assert.ok(gridDist(BUILD_SLOTS[0], BUILD_SLOTS[12]) > SYNERGY_RADIUS);

    const links = computeSynergyLinks(
      [
        { slotIdx: 24, owner: 1, type: 'deer' },
        { slotIdx: 25, owner: 2, type: 'bunny' }, // shatter
        { slotIdx: 26, owner: 1, type: 'chef' },
        { slotIdx: 27, owner: 2, type: 'unicorn' }, // conductive
        { slotIdx: 28, owner: 1, type: 'barracks' },
        { slotIdx: 29, owner: 2, type: 'farm' }, // fortress
        { slotIdx: 30, owner: 1, type: 'elephant' },
        { slotIdx: 31, owner: 2, type: 'squirrel' }, // triumph
      ],
      false,
    );

    const ids = new Set(links.map((l) => l.id));
    assert.ok(ids.has('shatter'));
    assert.ok(ids.has('conductive'));
    assert.ok(ids.has('fortress'));
    assert.ok(ids.has('triumph'));

    const sameOwner = computeSynergyLinks(
      [
        { slotIdx: 24, owner: 1, type: 'deer' },
        { slotIdx: 25, owner: 1, type: 'bunny' },
      ],
      false,
    );
    assert.equal(sameOwner.length, 0);

    const soloSyn = computeSynergyLinks(
      [
        { slotIdx: 24, owner: 1, type: 'deer' },
        { slotIdx: 25, owner: 1, type: 'bunny' },
      ],
      true,
    );
    assert.equal(soloSyn.length, 1);
    assert.equal(soloSyn[0].id, 'shatter');

    const farSyn = computeSynergyLinks(
      [
        { slotIdx: 0, owner: 1, type: 'deer' },
        { slotIdx: 12, owner: 2, type: 'bunny' },
      ],
      false,
    );
    assert.equal(farSyn.length, 0);
  });
});
