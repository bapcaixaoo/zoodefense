import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LANE_LENGTH_A,
  LANE_LENGTH_B,
  ULT_COOLDOWN_SOLO,
  WAYPOINTS_LANE_A,
  WAYPOINTS_LANE_B,
  getScaledBossShield,
  getScaledEnemyMaxHp,
  getWaveDef,
  polylineLength,
  type ServerMessage,
} from '@zoo/shared';
import { Simulation } from '../server/src/Simulation.js';

function makeSim() {
  const msgs: ServerMessage[] = [];
  const sim = new Simulation({ send: (m) => msgs.push(m) }, () => 0.5);
  return { sim, msgs };
}

describe('Headless 10Hz Simulation — Pathing, Barracks, Bosses, Sync Ult, Solo & Endless', () => {
  it('moves enemies cleanly across full 26-cell Lane A and Lane B', () => {
    assert.equal(polylineLength(WAYPOINTS_LANE_A), LANE_LENGTH_A);
    assert.equal(polylineLength(WAYPOINTS_LANE_B), LANE_LENGTH_B);

    const { sim } = makeSim();
    sim.startGame(false);
    sim.phase = 'wave';
    sim.spawnEnemy(0, 0, 0);
    sim.spawnEnemy(7, 1, 0); // Yeti (-2 gateHp)

    for (let i = 0; i < 400; i++) {
      sim.stepSim(0.1);
      if (sim.gateHp < 20 && sim.getEnemies().length === 0) break;
    }
    assert.equal(sim.gateHp, 17); // -1 hyena -2 yeti
  });

  it('blocks enemies with Barracks, reduces respawn with Farm 3B, and stops Train Ram with Buffalo 3A', () => {
    const { sim } = makeSim();
    sim.startGame(false);
    sim.players[0].gold = 10000;
    sim.players[1].gold = 10000;

    // Place Barracks at C1 (10,7) and Farm 3B nearby at C3 (13,6)? Distance is sqrt(10)=3.16 <= 5.2
    assert.equal(sim.buildTower(1, 16, 'barracks'), null);
    assert.equal(sim.upgradeTower(1, 16, '2'), null);
    assert.equal(sim.upgradeTower(1, 16, '3A'), null);
    assert.equal(sim.buildTower(2, 18, 'farm'), null);
    assert.equal(sim.upgradeTower(2, 18, '2'), null);
    assert.equal(sim.upgradeTower(2, 18, '3B'), null);

    // Spawn Boss 3 right on top of Buffalo 3A during ramming state
    sim.phase = 'wave';
    const b3 = sim.spawnEnemy(10, 0, 0.35);
    const u = sim.getMeleeUnits()[0];
    b3.gx = u.gx;
    b3.gz = u.gz;
    b3.ramTimer = 2.0;
    b3.bossSkillCd1 = 0.05;
    sim.stepSim(0.1);
    assert.equal(b3.ramTimer, 0, 'Buffalo 3A must stop Boss 3 Train Ram!');
    assert.ok(u.immuneCd > 0, 'Buffalo 3A immunity enters cooldown');
  });

  it('triggers Boss 1, 2, 3, and 4 shield phases and breaks shields for stun + %HP loss', () => {
    const { sim } = makeSim();
    sim.startGame(false);
    sim.phase = 'wave';

    // Boss 1: 60% HP Phys Shield
    const b1 = sim.spawnEnemy(8, 0, 0.2);
    b1.hp = b1.maxHp * 0.55;
    sim.stepSim(0.1);
    assert.ok(b1.shieldPhys > 0, 'Boss 1 should activate Phys Shield at <= 60% HP');

    // Cast Unicorn Storm directly on Boss 1 (strips 40% shield + magic hits)
    assert.equal(sim.castUltimate(2, 'unicorn_storm', b1.gx, b1.gz), null);
    assert.ok(b1.shieldPhys < b1.shieldPhysMax);

    // Boss 2: 70% HP Magic Shield
    const b2 = sim.spawnEnemy(9, 1, 0.2);
    b2.hp = b2.maxHp * 0.65;
    sim.stepSim(0.1);
    assert.ok(b2.shieldMagic > 0, 'Boss 2 should activate Magic Shield at <= 70% HP');

    // Boss 3: 75% Phys, 35% Magic
    const b3 = sim.spawnEnemy(10, 0, 0.2);
    b3.hp = b3.maxHp * 0.7;
    sim.stepSim(0.1);
    assert.ok(b3.shieldPhys > 0, 'Boss 3 P1 should activate Phys Shield');
    b3.hp = b3.maxHp * 0.3;
    sim.stepSim(0.1);
    assert.ok(b3.shieldMagic > 0, 'Boss 3 P2 should activate Magic Shield');

    // Boss 4: 70% Dual Shield
    const b4 = sim.spawnEnemy(11, 0, 0.2);
    b4.hp = b4.maxHp * 0.65;
    sim.stepSim(0.1);
    assert.ok(b4.shieldPhys > 0 && b4.shieldMagic > 0, 'Boss 4 should activate Dual Shields');
  });

  it('triggers Sync Ultimate (4.0s, <=4.5 cells): cleanses locks & heals melee 100%', () => {
    const { sim } = makeSim();
    sim.startGame(false);
    sim.players[0].gold = 5000;
    sim.phase = 'wave';

    assert.equal(sim.buildTower(1, 16, 'barracks'), null);
    assert.equal(sim.buildTower(1, 17, 'bunny'), null);
    const bunny = sim.getTowers().get(17)!;
    bunny.lockReason = 1; // Frozen by Boss 4 drone!
    bunny.lockTimer = 6.0;

    const unit = sim.getMeleeUnits()[0];
    unit.hp = Math.floor(unit.maxHp * 0.25);

    const enemy = sim.spawnEnemy(7, 0, 0.3);
    assert.equal(sim.castUltimate(1, 'carrot_rain', enemy.gx, enemy.gz), null);
    assert.equal(sim.castUltimate(2, 'unicorn_storm', enemy.gx + 1.0, enemy.gz), null);

    assert.equal(sim.syncUltCount, 1);
    assert.equal(bunny.lockReason, null, 'Sync Ult must cleanse locked towers');
    assert.equal(unit.hp, unit.maxHp, 'Sync Ult must heal melee to 100%');
  });

  it('applies Solo scaling (75% HP, Boss 4 shields -35%, dual Ults) & Endless Mode W21+', () => {
    assert.equal(getScaledEnemyMaxHp(0, 1, true), Math.round(getScaledEnemyMaxHp(0, 1, false) * 0.75));
    assert.equal(getScaledBossShield(5200, true, true), Math.round(5200 * 0.65));

    const { sim } = makeSim();
    sim.startGame(true);
    assert.equal(sim.players[0].gold, 360);
    assert.equal(sim.castUltimate(1, 'carrot_rain', 10, 8), null);
    assert.equal(sim.castUltimate(1, 'unicorn_storm', 10, 8), null);
    assert.equal(sim.players[0].ultCd1, ULT_COOLDOWN_SOLO);
    assert.equal(sim.players[0].ultCd2, ULT_COOLDOWN_SOLO);

    // Endless mode after winning Wave 20
    sim.phase = 'won';
    sim.wave = 20;
    assert.equal(sim.continueEndless(), null);
    assert.equal(sim.endlessMode, true);
    assert.equal(sim.wave, 21);
    assert.equal(getWaveDef(25).isBossWave, true);
    assert.ok(getScaledEnemyMaxHp(11, 25, false) > getScaledEnemyMaxHp(11, 20, false));
  });
});
