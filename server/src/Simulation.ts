import {
  BUILD_SLOTS,
  CONFLUENCE_POS,
  ENEMY_DEFS,
  GATE_POS,
  GATE_REPAIR_HP,
  GATE_SHIELD_COSTS,
  GLOBAL_TECH_COSTS,
  GLOBAL_TECH_MAX_LEVEL,
  GRID_H,
  GRID_W,
  LANE_LENGTH_A,
  LANE_LENGTH_B,
  MAX_FARMS_PER_PLAYER,
  MAX_GATE_SHIELDS,
  MAX_OVERCLOCK,
  SELL_REFUND_RATE,
  STATUS_ARMOR_SHRED,
  STATUS_BLIND,
  STATUS_BURN,
  STATUS_FREEZE,
  STATUS_LION_BUFF,
  STATUS_MR_SHRED,
  STATUS_PARALYZE,
  STATUS_RAM,
  STATUS_SLOW,
  STATUS_SPICY,
  STATUS_STUN,
  SYNC_BONUS_MULT,
  SYNC_ULT_RADIUS,
  SYNC_WINDOW_SEC,
  TOWER_DEFS,
  TOWER_MOD_DEFS,
  TOTAL_WAVES,
  ULT_BASE_DMG,
  ULT_COOLDOWN_COOP,
  ULT_COOLDOWN_SOLO,
  ULT_RADIUS,
  applyCrit,
  calcEffectiveAPS,
  calcMagicDamage,
  calcPhysicalDamage,
  computeSynergyLinks,
  createDefaultTechState,
  getEarlyCallBonus,
  getGateRepairCost,
  getOverclockApsMult,
  getOverclockCost,
  getOverclockDmgMult,
  getOverclockFarmMult,
  getOverclockMeleeMult,
  getScaledBossShield,
  getScaledEnemyMaxHp,
  getSlotDefaultRally,
  getTechMagicDmgMult,
  getTechMagicPen,
  getTechMeleeArmorBonus,
  getTechMeleeHpMult,
  getTechMeleeRespawnMult,
  getTechPhysCritChance,
  getTechPhysDmgMult,
  getTechUltCdMult,
  getTechUltDmgMult,
  getTowerTier,
  getWaveBounty,
  getWaveDef,
  gridDistSq,
  isValidRallyPoint,
  isValidUpgradeTransition,
  sampleLaneGrid,
  type BossBarState,
  type EnemyTuple,
  type MatchSummaryPlayer,
  type MeleeTuple,
  type PlayerInfo,
  type PuddleTuple,
  type RoomPhase,
  type ServerMessage,
  type SyncWindowState,
  type SynergyLink,
  type TargetMode,
  type TechBranch,
  type TowerLevel,
  type TowerLockTuple,
  type TowerMod,
  type TowerNetState,
  type TowerType,
  type UltKind,
  type UpgradeTarget,
  type VfxEventItem,
  type WaveBountyState,
} from '@zoo/shared';

export interface SimEnemy {
  id: number;
  typeIdx: number;
  lane: 0 | 1;
  progress: number; // 0..1
  gx: number;
  gz: number;
  hp: number;
  maxHp: number;
  armor: number;
  mr: number;
  speed: number;
  meleeDmg: number;
  meleeAps: number;
  attackCd: number;
  gold: number;
  gateDmg: number;
  isBoss: boolean;
  isElite: boolean;
  bossNum?: 1 | 2 | 3 | 4;
  hitCount: number;
  // Shields
  shieldPhys: number;
  shieldPhysMax: number;
  shieldMagic: number;
  shieldMagicMax: number;
  shieldTimer: number;
  dualShieldActive: boolean;
  // Status timers & dynamic multipliers
  slowPct: number;
  slowTimer: number;
  freezeTimer: number;
  freezeStacks: number;
  freezeVulnTimer: number;
  freezeVulnMult: number;
  burnDps: number;
  burnTimer: number;
  burnSourceSlot: number;
  armorShredPct: number;
  armorShredTimer: number;
  mrShredPct: number;
  mrShredTimer: number;
  spicyTimer: number;
  spicyMult: number;
  magicVulnTimer: number;
  magicVulnMult: number;
  sonicVulnTimer: number;
  sonicVulnMult: number;
  blindPct: number;
  blindTimer: number;
  paralyzeTimer: number;
  stunTimer: number;
  lionBuffTimer: number;
  lionCd: number;
  // Melee engagement
  engagedById: number | null;
  // Boss state
  triggeredFlags: Set<string>;
  bossSkillCd1: number;
  bossSkillCd2: number;
  bossSkillCd3: number;
  ramTimer: number;
}

export interface SimTower {
  slotIdx: number;
  owner: 1 | 2;
  type: TowerType;
  level: TowerLevel;
  overclock: number;
  mod: TowerMod | null;
  invested: number;
  totalDmg: number;
  targetMode: TargetMode;
  rallyGx: number;
  rallyGz: number;
  attackCd: number;
  shotCount: number;
  lastTargetId: number | null;
  rampStacks: number;
  incomeTimer: number;
  waveTimer: number;
  bloomTimer: number;
  lastTargetX?: number;
  lastTargetZ?: number;
  lockReason: 0 | 1 | 2 | null; // 0=net, 1=freeze, 2=smoke
  lockTimer: number;
}

export interface SimMeleeUnit {
  id: number;
  slotIdx: number;
  owner: 1 | 2;
  unitKind: 0 | 1; // 0=buffalo, 1=goat
  gx: number;
  gz: number;
  homeOffsetGx: number;
  homeOffsetGz: number;
  hp: number;
  maxHp: number;
  armor: number;
  dmg: number;
  aps: number;
  blockMax: number;
  attackCd: number;
  hitCount: number;
  respawnTimer: number;
  oocTimer: number;
  stunTimer: number;
  immuneCd: number;
  engagedIds: number[];
}

export interface SimPuddle {
  id: number;
  gx: number;
  gz: number;
  radius: number;
  kind: 0 | 1 | 2 | 3; // 0=honey, 1=spicy, 2=cake, 3=scorch
  slowPct: number;
  dmgReduce: number;
  burnDps: number;
  burnType: 'phys' | 'magic';
  spicyMult: number;
  stripDual: boolean;
  stripDualPct: number;
  timeLeft: number;
  ownerSlotIdx: number;
}

interface PendingSpawn {
  typeIdx: number;
  lane: 0 | 1;
  timeAt: number;
}

export interface SimEmitCallbacks {
  send: (msg: ServerMessage) => void;
}

function makePlayer(slot: 1 | 2, name: string, gold: number): PlayerInfo {
  return {
    slot,
    name,
    connected: false,
    readyWave: false,
    gold,
    ultCd1: 0,
    ultCd2: 0,
    tech: createDefaultTechState(),
    totalDmg: 0,
    kills: 0,
    goldSpent: 0,
    goldSent: 0,
  };
}

const ULTIMATE_SYNC_RADIUS_SQ = SYNC_ULT_RADIUS * SYNC_ULT_RADIUS;
const ULT_RADIUS_SQ = ULT_RADIUS * ULT_RADIUS;
const MAX_DMG_VFX_PER_TICK = 8;

export class Simulation {
  public phase: RoomPhase = 'lobby';
  public isSolo = false;
  public wave = 0;
  public prepLeft = 12;
  public speed: 1 | 2 = 1;
  public gateHp = 20;
  public maxGateHp = 20;
  public gateShields = 0;
  public maxGateShields = MAX_GATE_SHIELDS;
  public gateRepairCount = 0;
  public endlessMode = false;
  public simTime = 0;
  public totalKills = 0;
  public startedAt = 0;
  public syncUltCount = 0;

  public players: [PlayerInfo, PlayerInfo];
  private enemies: SimEnemy[] = [];
  private enemyById = new Map<number, SimEnemy>();
  private towers = new Map<number, SimTower>();
  private synergies: SynergyLink[] = [];
  private synergyMaskBySlot = new Map<number, number>(); // bit 0=shatter, 1=conductive, 2=fortress, 3=triumph
  private meleeUnits: SimMeleeUnit[] = [];
  private puddles: SimPuddle[] = [];
  private pendingSpawns: PendingSpawn[] = [];
  private vfxQueue: VfxEventItem[] = [];
  private dmgVfxThisTick = 0;
  private syncWin: SyncWindowState | null = null;
  private activeBounty: WaveBountyState | null = null;
  private waveStartedAtSim = 0;
  private waveStartGateHp = 20;
  private nextId = 1;
  private goldSplitFlip = false;
  private lastBossWarning = '';
  private lastBossWarnTimer = 0;
  private emit: SimEmitCallbacks;
  private rng: () => number;

  // Preallocated scratch buffers to avoid allocations in hot loops
  private hitIdSet = new Set<number>();

  constructor(emit: SimEmitCallbacks, rng: () => number = Math.random) {
    this.emit = emit;
    this.rng = rng;
    this.players = [
      makePlayer(1, 'Đội Trưởng 1', 250),
      makePlayer(2, 'Đội Trưởng 2', 250),
    ];
  }

  public startGame(isSolo: boolean): void {
    this.isSolo = isSolo;
    this.phase = 'prep';
    this.wave = 1;
    this.prepLeft = 12;
    this.speed = 1;
    this.gateHp = 20;
    this.maxGateHp = 20;
    this.gateShields = 0;
    this.gateRepairCount = 0;
    this.endlessMode = false;
    this.simTime = 0;
    this.totalKills = 0;
    this.syncUltCount = 0;
    this.startedAt = Date.now();
    this.enemies = [];
    this.enemyById.clear();
    this.towers.clear();
    this.synergies = [];
    this.synergyMaskBySlot.clear();
    this.meleeUnits = [];
    this.puddles = [];
    this.pendingSpawns = [];
    this.vfxQueue = [];
    this.dmgVfxThisTick = 0;
    this.syncWin = null;
    this.activeBounty = null;
    this.waveStartedAtSim = 0;
    this.waveStartGateHp = 20;
    this.lastBossWarning = '';
    this.lastBossWarnTimer = 0;

    const p1Name = this.players[0].name;
    const p1Conn = this.players[0].connected;
    const p2Name = this.players[1].name;
    const p2Conn = this.players[1].connected;

    this.players = [
      makePlayer(1, p1Name, isSolo ? 400 : 250),
      makePlayer(2, p2Name, isSolo ? 0 : 250),
    ];
    this.players[0].connected = p1Conn;
    this.players[1].connected = p2Conn;

    this.setupWaveBounty(1);
    this.flushTowersSync();
    this.emitSnap();
  }

  public continueEndless(): string | null {
    if (this.phase !== 'won') return 'Chỉ có thể chơi tiếp Vô Tận sau khi thắng Wave 20.';
    this.endlessMode = true;
    this.wave++;
    this.phase = 'prep';
    this.prepLeft = 12;
    this.setupWaveBounty(this.wave);
    this.vfxQueue.push({ k: 'sfx', kind: 'wave_horn' });
    this.emitSnap();
    return null;
  }

  public setSpeed(speed: 1 | 2): void {
    this.speed = speed === 2 ? 2 : 1;
  }

  public readyWave(playerSlot: 1 | 2): void {
    if (this.phase !== 'prep') return;
    const p = this.players[playerSlot - 1];
    p.readyWave = true;

    const allReady = this.isSolo
      ? this.players[0].readyWave
      : this.players[0].readyWave && (this.players[1].readyWave || !this.players[1].connected);

    if (allReady) {
      const bonus = getEarlyCallBonus(this.wave);
      if (this.isSolo) {
        this.players[0].gold += bonus;
      } else {
        this.players[0].gold += bonus;
        this.players[1].gold += bonus;
      }
      this.vfxQueue.push({ k: 'gold', x: CONFLUENCE_POS.gx, z: CONFLUENCE_POS.gz, val: bonus, sub: 'early' });
      this.beginWave(this.wave);
    }
  }

  public buildTower(playerSlot: 1 | 2, slotIdx: number, towerType: TowerType): string | null {
    if (this.phase === 'lobby' || this.phase === 'won' || this.phase === 'lost') {
      return 'Trận đấu chưa bắt đầu.';
    }
    const slot = BUILD_SLOTS[slotIdx];
    if (!slot) return 'Ô đặt tháp không hợp lệ.';
    if (this.towers.has(slotIdx)) return 'Ô này đã có tháp.';
    const def = TOWER_DEFS[towerType];
    if (!def) return 'Loại tháp không hợp lệ.';
    const p = this.players[playerSlot - 1];
    if (p.gold < def.cost) return `Không đủ Vàng (cần ${def.cost}G).`;

    if (towerType === 'farm') {
      let ownFarms = 0;
      for (const t of this.towers.values()) {
        if (t.owner === playerSlot && t.type === 'farm') ownFarms++;
      }
      if (ownFarms >= MAX_FARMS_PER_PLAYER) {
        return `Tối đa ${MAX_FARMS_PER_PLAYER} Nông Trại / người chơi!`;
      }
    }

    p.gold -= def.cost;
    p.goldSpent += def.cost;
    const defRally = getSlotDefaultRally(slotIdx);
    const prevSynCount = this.synergies.length;
    const tower: SimTower = {
      slotIdx,
      owner: playerSlot,
      type: towerType,
      level: '1',
      overclock: 0,
      mod: null,
      invested: def.cost,
      totalDmg: 0,
      targetMode: 'first',
      rallyGx: defRally.gx,
      rallyGz: defRally.gz,
      attackCd: 0.15,
      shotCount: 0,
      lastTargetId: null,
      rampStacks: 0,
      incomeTimer: def.levels['1'].incomeInterval ?? 13,
      waveTimer: 1.5,
      bloomTimer: 4.0,
      lockReason: null,
      lockTimer: 0,
    };
    this.towers.set(slotIdx, tower);
    this.recomputeSynergies();
    if (towerType === 'barracks') {
      this.syncBarracksUnits(tower);
    }
    this.vfxQueue.push({ k: 'levelup', x: slot.gx, z: slot.gz, kind: 'build' });
    if (this.synergies.length > prevSynCount) {
      this.vfxQueue.push({ k: 'sfx', kind: 'coop_synergy' });
    }
    this.flushTowersSync();
    return null;
  }

  public upgradeTower(
    playerSlot: 1 | 2,
    slotIdx: number,
    targetLevel: UpgradeTarget,
  ): string | null {
    if (this.phase === 'lobby' || this.phase === 'won' || this.phase === 'lost') {
      return 'Trận đấu chưa bắt đầu.';
    }
    const tower = this.towers.get(slotIdx);
    if (!tower) return 'Không tìm thấy tháp.';
    if (!this.isSolo && tower.owner !== playerSlot) {
      return 'Chỉ chủ sở hữu mới được nâng cấp tháp này.';
    }
    if (!isValidUpgradeTransition(tower.level, targetLevel)) {
      return 'Bậc nâng cấp không hợp lệ.';
    }

    const p = this.players[playerSlot - 1];
    const slot = BUILD_SLOTS[slotIdx];

    if (targetLevel === 'overclock') {
      const cost = getOverclockCost(tower.overclock);
      if (cost === null) {
        return `Quá Tải đã đạt tối đa (+${MAX_OVERCLOCK}).`;
      }
      if (p.gold < cost) return `Không đủ Vàng Quá Tải (cần ${cost}G).`;
      p.gold -= cost;
      p.goldSpent += cost;
      tower.overclock += 1;
      tower.invested += cost;
      if (tower.type === 'barracks') {
        this.syncBarracksUnits(tower);
      }
      this.vfxQueue.push({
        k: 'overclock',
        x: slot.gx,
        z: slot.gz,
        val: tower.overclock,
        slotIdx,
      });
      this.flushTowersSync();
      return null;
    }

    const def = TOWER_DEFS[tower.type];
    const stats = def.levels[targetLevel];
    if (p.gold < stats.upgradeCost) return `Không đủ Vàng (cần ${stats.upgradeCost}G).`;

    p.gold -= stats.upgradeCost;
    p.goldSpent += stats.upgradeCost;
    tower.level = targetLevel;
    tower.invested += stats.upgradeCost;
    this.recomputeSynergies();
    if (tower.type === 'barracks') {
      this.syncBarracksUnits(tower);
    }
    this.vfxQueue.push({
      k: 'levelup',
      x: slot.gx,
      z: slot.gz,
      kind: targetLevel,
      sub: def.levels[targetLevel].title,
      slotIdx,
    });
    this.flushTowersSync();
    return null;
  }

  public equipTowerMod(playerSlot: 1 | 2, slotIdx: number, mod: TowerMod): string | null {
    if (this.phase === 'lobby' || this.phase === 'won' || this.phase === 'lost') {
      return 'Trận đấu chưa bắt đầu.';
    }
    const tower = this.towers.get(slotIdx);
    if (!tower) return 'Không tìm thấy tháp.';
    if (!this.isSolo && tower.owner !== playerSlot) {
      return 'Chỉ chủ sở hữu mới được gắn Ấn Ký cho tháp này.';
    }
    if (getTowerTier(tower.level) < 3) {
      return 'Cần nâng tháp lên Cấp 3 trở lên mới có thể gắn Ấn Ký.';
    }
    const modDef = TOWER_MOD_DEFS[mod];
    if (!modDef) return 'Ấn Ký không hợp lệ.';
    if (tower.mod === mod) return `Tháp đã gắn ${modDef.name}.`;
    const p = this.players[playerSlot - 1];
    if (p.gold < modDef.cost) return `Không đủ Vàng gắn Ấn Ký (cần ${modDef.cost}G).`;

    p.gold -= modDef.cost;
    p.goldSpent += modDef.cost;
    tower.mod = mod;
    tower.invested += modDef.cost;

    if (tower.type === 'barracks') {
      this.syncBarracksUnits(tower);
    }
    const slot = BUILD_SLOTS[slotIdx];
    this.vfxQueue.push({
      k: 'mod_equip',
      x: slot.gx,
      z: slot.gz,
      kind: mod,
      sub: modDef.name,
      slotIdx,
    });
    this.flushTowersSync();
    return null;
  }

  public upgradeTech(playerSlot: 1 | 2, branch: TechBranch): string | null {
    if (this.phase === 'lobby' || this.phase === 'won' || this.phase === 'lost') {
      return 'Trận đấu chưa bắt đầu.';
    }
    const p = this.players[playerSlot - 1];
    const cur = p.tech[branch];
    if (typeof cur !== 'number') return 'Nhánh nghiên cứu không hợp lệ.';
    if (cur >= GLOBAL_TECH_MAX_LEVEL) return `Đã đạt cấp tối đa (${GLOBAL_TECH_MAX_LEVEL}/${GLOBAL_TECH_MAX_LEVEL}).`;
    const cost = GLOBAL_TECH_COSTS[cur];
    if (p.gold < cost) return `Không đủ Vàng nghiên cứu (cần ${cost}G).`;

    p.gold -= cost;
    p.goldSpent += cost;
    p.tech[branch] = cur + 1;

    if (branch === 'melee') {
      for (const t of this.towers.values()) {
        if (t.type === 'barracks' && (this.isSolo || t.owner === playerSlot)) {
          this.syncBarracksUnits(t);
        }
      }
    }

    this.vfxQueue.push({ k: 'sfx', kind: 'tech_research' });
    this.vfxQueue.push({
      k: 'levelup',
      x: CONFLUENCE_POS.gx,
      z: CONFLUENCE_POS.gz,
      kind: `tech_${branch}`,
      val: cur + 1,
    });
    return null;
  }

  public repairGate(playerSlot: 1 | 2): string | null {
    if (this.phase === 'lobby' || this.phase === 'won' || this.phase === 'lost') {
      return 'Trận đấu chưa bắt đầu.';
    }
    if (this.gateHp >= this.maxGateHp) return 'Cổng Sở Thú đã đầy HP.';
    const cost = getGateRepairCost(this.gateRepairCount);
    const p = this.players[playerSlot - 1];
    if (p.gold < cost) return `Không đủ Vàng sửa cổng (cần ${cost}G).`;

    p.gold -= cost;
    p.goldSpent += cost;
    this.gateRepairCount++;
    this.gateHp = Math.min(this.maxGateHp, this.gateHp + GATE_REPAIR_HP);
    this.vfxQueue.push({ k: 'gate_shield', kind: 'repair', x: GATE_POS.gx, z: GATE_POS.gz, val: GATE_REPAIR_HP });
    return null;
  }

  public buyGateShield(playerSlot: 1 | 2): string | null {
    if (this.phase === 'lobby' || this.phase === 'won' || this.phase === 'lost') {
      return 'Trận đấu chưa bắt đầu.';
    }
    if (this.gateShields >= this.maxGateShields) return 'Khiên Năng Lượng Cổng đã đạt tối đa (3/3).';
    const cost = GATE_SHIELD_COSTS[this.gateShields];
    const p = this.players[playerSlot - 1];
    if (p.gold < cost) return `Không đủ Vàng mua Khiên Cổng (cần ${cost}G).`;

    p.gold -= cost;
    p.goldSpent += cost;
    this.gateShields++;
    this.vfxQueue.push({ k: 'gate_shield', kind: 'shield', x: GATE_POS.gx, z: GATE_POS.gz, val: this.gateShields });
    return null;
  }

  public sellTower(playerSlot: 1 | 2, slotIdx: number): string | null {
    const tower = this.towers.get(slotIdx);
    if (!tower) return 'Không tìm thấy tháp.';
    if (!this.isSolo && tower.owner !== playerSlot) {
      return 'Chỉ chủ sở hữu mới được bán tháp này.';
    }
    const refund = Math.floor(tower.invested * SELL_REFUND_RATE);
    this.players[playerSlot - 1].gold += refund;
    const slot = BUILD_SLOTS[slotIdx];
    this.towers.delete(slotIdx);
    for (const u of this.meleeUnits) {
      if (u.slotIdx === slotIdx) {
        for (const eid of u.engagedIds) {
          const e = this.enemyById.get(eid);
          if (e && e.engagedById === u.id) e.engagedById = null;
        }
      }
    }
    this.meleeUnits = this.meleeUnits.filter((u) => u.slotIdx !== slotIdx);
    this.recomputeSynergies();
    this.vfxQueue.push({ k: 'gold', x: slot.gx, z: slot.gz, val: refund });
    this.flushTowersSync();
    return null;
  }

  public setRally(playerSlot: 1 | 2, slotIdx: number, gx: number, gz: number): string | null {
    const tower = this.towers.get(slotIdx);
    if (!tower || tower.type !== 'barracks') return 'Tháp này không phải Đồn Gác.';
    if (!this.isSolo && tower.owner !== playerSlot) {
      return 'Chỉ chủ sở hữu mới được điều động Đồn Gác.';
    }
    const valid = isValidRallyPoint(slotIdx, gx, gz);
    if (!valid) return 'Điểm Rally phải nằm trên đường và trong tầm 4.5 ô.';
    tower.rallyGx = valid.gx;
    tower.rallyGz = valid.gz;
    for (const u of this.meleeUnits) {
      if (u.slotIdx !== slotIdx) continue;
      for (const eid of u.engagedIds) {
        const e = this.enemyById.get(eid);
        if (e && e.engagedById === u.id) e.engagedById = null;
      }
      u.engagedIds = [];
    }
    this.recomputeSynergies();
    this.syncBarracksUnits(tower);
    this.vfxQueue.push({ k: 'sfx', kind: 'rally_flag' });
    this.flushTowersSync();
    return null;
  }

  public setTargetMode(playerSlot: 1 | 2, slotIdx: number, mode: TargetMode): string | null {
    const tower = this.towers.get(slotIdx);
    if (!tower) return 'Không tìm thấy tháp.';
    if (!this.isSolo && tower.owner !== playerSlot) return 'Chỉ chủ sở hữu mới đổi ưu tiên.';
    tower.targetMode = mode;
    this.flushTowersSync();
    return null;
  }

  public sendGold(fromSlot: 1 | 2, amount: 50 | 100): string | null {
    if (this.isSolo) return 'Đang ở chế độ Solo.';
    const amt = amount === 100 ? 100 : 50;
    const from = this.players[fromSlot - 1];
    const to = this.players[fromSlot === 1 ? 1 : 0];
    if (from.gold < amt) return `Bạn không đủ ${amt}G để chuyển.`;
    from.gold -= amt;
    from.goldSent += amt;
    to.gold += amt;
    this.vfxQueue.push({
      k: 'gold',
      x: CONFLUENCE_POS.gx,
      z: CONFLUENCE_POS.gz,
      val: amt,
      sub: `transfer_${fromSlot}_${to.slot}`,
    });
    this.vfxQueue.push({ k: 'sfx', kind: 'coop_gold_send' });
    return null;
  }

  public castUltimate(
    playerSlot: 1 | 2,
    kind: UltKind,
    gx: number,
    gz: number,
  ): string | null {
    if (this.phase === 'lobby' || this.phase === 'won' || this.phase === 'lost') {
      return 'Trận đấu chưa diễn ra.';
    }
    const p = this.players[playerSlot - 1];
    const baseCd = this.isSolo ? ULT_COOLDOWN_SOLO : ULT_COOLDOWN_COOP;
    const cd = baseCd * getTechUltCdMult(p.tech.ult);

    if (this.isSolo) {
      if (kind === 'carrot_rain') {
        if (p.ultCd1 > 0) return `Mưa Cà Rốt đang hồi (${Math.ceil(p.ultCd1)}s).`;
        p.ultCd1 = cd;
      } else {
        if (p.ultCd2 > 0) return `Bão Tố Kỳ Lân đang hồi (${Math.ceil(p.ultCd2)}s).`;
        p.ultCd2 = cd;
      }
    } else {
      const allowedKind: UltKind = playerSlot === 1 ? 'carrot_rain' : 'unicorn_storm';
      if (kind !== allowedKind) return 'Bạn không giữ kỹ năng Ultimate này.';
      if (p.ultCd1 > 0) return `Ultimate đang hồi (${Math.ceil(p.ultCd1)}s).`;
      p.ultCd1 = cd;
    }

    const tx = Math.max(0.5, Math.min(GRID_W - 0.5, gx));
    const tz = Math.max(0.5, Math.min(GRID_H - 0.5, gz));
    const ultDmgMult = getTechUltDmgMult(p.tech.ult);

    this.applyUltimateEffect(kind, tx, tz, ultDmgMult, playerSlot);
    this.vfxQueue.push({ k: 'ult', x: tx, z: tz, r: ULT_RADIUS, kind });

    // Check Sync Window
    if (
      this.syncWin &&
      this.syncWin.timeLeft > 0 &&
      this.syncWin.ultKind !== kind &&
      (this.isSolo || this.syncWin.byPlayer !== playerSlot) &&
      gridDistSq(tx, tz, this.syncWin.gx, this.syncWin.gz) <= ULTIMATE_SYNC_RADIUS_SQ
    ) {
      const sx = (tx + this.syncWin.gx) * 0.5;
      const sz = (tz + this.syncWin.gz) * 0.5;
      const maxUltTech = Math.max(
        this.players[playerSlot - 1].tech.ult,
        this.players[this.syncWin.byPlayer - 1].tech.ult,
      );
      this.triggerSyncUltimate(sx, sz, getTechUltDmgMult(maxUltTech), playerSlot);
      this.syncWin = null;
    } else {
      this.syncWin = {
        byPlayer: playerSlot,
        ultKind: kind,
        gx: tx,
        gz: tz,
        timeLeft: SYNC_WINDOW_SEC,
      };
    }

    return null;
  }

  private applyUltimateEffect(
    kind: UltKind,
    tx: number,
    tz: number,
    mult: number,
    ownerSlot: 1 | 2,
  ): void {
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (gridDistSq(e.gx, e.gz, tx, tz) > ULT_RADIUS_SQ) continue;

      if (kind === 'carrot_rain') {
        if (e.isBoss && e.shieldMagic > 0) {
          const strip = e.shieldMagicMax * 0.4;
          e.shieldMagic = Math.max(0, e.shieldMagic - strip);
          this.checkBossShieldBreak(e);
        }
        this.dealDamage(e, ULT_BASE_DMG * mult, 'phys', -1, true, ownerSlot);
        if (!e.isBoss) e.stunTimer = Math.max(e.stunTimer, 1.5);
      } else {
        if (e.isBoss && e.shieldPhys > 0) {
          const strip = e.shieldPhysMax * 0.4;
          e.shieldPhys = Math.max(0, e.shieldPhys - strip);
          this.checkBossShieldBreak(e);
        }
        this.dealDamage(e, ULT_BASE_DMG * mult, 'magic', -1, true, ownerSlot);
        if (!e.isBoss) e.freezeTimer = Math.max(e.freezeTimer, 2.5);
      }
    }
    if (kind === 'carrot_rain') {
      this.vfxQueue.push({ k: 'scorch', x: tx, z: tz, r: ULT_RADIUS * 0.9 });
    } else {
      this.vfxQueue.push({ k: 'bolt_sky', x: tx, z: tz, r: ULT_RADIUS * 0.85 });
    }
  }

  private triggerSyncUltimate(sx: number, sz: number, ultMult: number, ownerSlot: 1 | 2): void {
    this.syncUltCount++;
    const bonusHalf = ULT_BASE_DMG * SYNC_BONUS_MULT * ultMult * 0.5;
    const rad = ULT_RADIUS + 1.5;
    const radSq = rad * rad;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (gridDistSq(e.gx, e.gz, sx, sz) > radSq) continue;
      this.dealDamage(e, bonusHalf, 'phys', -1, true, ownerSlot);
      this.dealDamage(e, bonusHalf, 'magic', -1, true, ownerSlot);
    }

    for (const t of this.towers.values()) {
      t.lockReason = null;
      t.lockTimer = 0;
    }

    for (const u of this.meleeUnits) {
      if (u.respawnTimer <= 0 && u.hp > 0) {
        u.hp = u.maxHp;
        this.vfxQueue.push({ k: 'heal', x: u.gx, z: u.gz, val: u.maxHp });
      }
    }

    this.vfxQueue.push({ k: 'sync_ult', x: sx, z: sz, r: rad });
    this.emit.send({
      type: 'boss_skill',
      bossName: 'ĐẠI HỘI SỞ THÚ',
      skillName: 'SYNC ULTIMATE!',
      hint: '+60% ST hỗn hợp • Giải khóa mọi tháp • Hồi 100% HP Cận chiến!',
      kind: 'break',
      gx: sx,
      gz: sz,
      radius: rad,
    });
  }

  private isFinished(): boolean {
    return this.phase === 'won' || this.phase === 'lost';
  }

  public tick10Hz(): void {
    if (this.phase === 'lobby' || this.isFinished()) return;
    const steps = this.speed === 2 ? 2 : 1;
    for (let i = 0; i < steps; i++) {
      this.stepSim(0.1);
      if (this.isFinished()) break;
    }
    this.flushVfx();
    this.emitSnap();
  }

  public stepSim(dt: number): void {
    this.simTime += dt;
    this.dmgVfxThisTick = 0;

    for (const p of this.players) {
      if (p.ultCd1 > 0) p.ultCd1 = Math.max(0, p.ultCd1 - dt);
      if (p.ultCd2 > 0) p.ultCd2 = Math.max(0, p.ultCd2 - dt);
    }
    if (this.syncWin) {
      this.syncWin.timeLeft -= dt;
      if (this.syncWin.timeLeft <= 0) this.syncWin = null;
    }
    if (this.lastBossWarnTimer > 0) {
      this.lastBossWarnTimer -= dt;
      if (this.lastBossWarnTimer <= 0) this.lastBossWarning = '';
    }

    if (this.phase === 'prep') {
      this.prepLeft -= dt;
      this.updateMeleeUnits(dt);
      this.updateTowerLocks(dt);
      if (this.prepLeft <= 0) {
        this.beginWave(this.wave);
      }
      return;
    }

    if (this.phase === 'wave') {
      if (this.activeBounty && this.activeBounty.status === 'active') {
        this.activeBounty.elapsedSec = Math.round((this.simTime - this.waveStartedAtSim) * 10) / 10;
        if (
          this.activeBounty.timeLimitSec &&
          this.simTime - this.waveStartedAtSim > this.activeBounty.timeLimitSec
        ) {
          this.activeBounty.status = 'failed';
        }
      }

      this.updateSpawns();
      this.updatePuddles(dt);
      this.updateEnemies(dt);
      this.updateTowerLocks(dt);
      this.updateTowers(dt);
      this.updateMeleeUnits(dt);
      this.cleanupDeadEnemies();

      if (this.gateHp <= 0) {
        this.gateHp = 0;
        this.phase = 'lost';
        this.emit.send({
          type: 'game_over',
          won: false,
          wave: this.wave,
          gateHp: 0,
          totalKills: this.totalKills,
          durationSec: Math.round((Date.now() - this.startedAt) / 1000),
          syncUlts: this.syncUltCount,
          endlessMode: this.endlessMode,
          mvp: this.buildMvpSummary(),
        });
        return;
      }

      if (this.pendingSpawns.length === 0 && this.enemies.length === 0) {
        this.onWaveCleared();
      }
    }
  }

  private setupWaveBounty(waveNum: number): void {
    const def = getWaveBounty(waveNum);
    if (!def) {
      this.activeBounty = null;
      return;
    }
    this.activeBounty = {
      wave: def.wave,
      kind: def.kind,
      title: def.title,
      desc: def.desc,
      rewardPerPlayer: def.rewardPerPlayer,
      status: 'active',
      elapsedSec: 0,
      timeLimitSec: def.timeLimitSec,
    };
  }

  private evaluateBountyAtClear(): void {
    if (!this.activeBounty || this.activeBounty.status !== 'active') return;
    let passed = false;
    const elapsed = this.simTime - this.waveStartedAtSim;
    switch (this.activeBounty.kind) {
      case 'no_leak':
        passed = this.gateHp >= this.waveStartGateHp;
        break;
      case 'fast_clear':
        passed = elapsed <= (this.activeBounty.timeLimitSec ?? 45);
        break;
      case 'synergy_2':
        passed = this.synergies.length >= 2;
        break;
      case 'tier4_ready': {
        let count = 0;
        for (const t of this.towers.values()) {
          if (getTowerTier(t.level) >= 4) count++;
        }
        passed = count >= 2;
        break;
      }
    }
    this.activeBounty.status = passed ? 'passed' : 'failed';
    if (passed) {
      const reward = this.activeBounty.rewardPerPlayer;
      if (this.isSolo) {
        this.players[0].gold += reward;
      } else {
        this.players[0].gold += reward;
        this.players[1].gold += reward;
      }
      this.vfxQueue.push({
        k: 'bounty',
        x: CONFLUENCE_POS.gx,
        z: CONFLUENCE_POS.gz,
        val: reward,
        sub: this.activeBounty.title,
      });
    }
  }

  private beginWave(waveNum: number): void {
    this.phase = 'wave';
    this.players[0].readyWave = false;
    this.players[1].readyWave = false;
    this.waveStartedAtSim = this.simTime;
    this.waveStartGateHp = this.gateHp;
    this.setupWaveBounty(waveNum);
    const def = getWaveDef(waveNum);

    this.pendingSpawns = [];
    for (const g of def.groups) {
      const startDelay = g.delay ?? 0;
      for (let i = 0; i < g.count; i++) {
        let lane: 0 | 1 = 0;
        if (g.laneMode === 'A') lane = 0;
        else if (g.laneMode === 'B') lane = 1;
        else lane = i % 2 === 0 ? 0 : 1;
        this.pendingSpawns.push({
          typeIdx: g.typeIdx,
          lane,
          timeAt: this.simTime + startDelay + i * g.interval,
        });
      }
    }
    this.pendingSpawns.sort((a, b) => a.timeAt - b.timeAt);
    this.vfxQueue.push({ k: 'sfx', kind: def.isBossWave ? 'boss_warning' : 'wave_horn' });
  }

  private onWaveCleared(): void {
    const def = getWaveDef(this.wave);
    const clearBonus = def.clearBonusPerPlayer;

    if (this.isSolo) {
      this.players[0].gold += clearBonus;
    } else {
      this.players[0].gold += clearBonus;
      this.players[1].gold += clearBonus;
    }

    this.evaluateBountyAtClear();

    // Farm end-of-wave bonus, 5B/6B gate healing & 6B gate shield every 3 waves
    for (const t of this.towers.values()) {
      if (t.type !== 'farm') continue;
      const stats = TOWER_DEFS.farm.levels[t.level];
      const ocMult = getOverclockFarmMult(t.overclock);
      const bonus = Math.round((stats.waveBonus ?? 0) * ocMult);
      this.players[t.owner - 1].gold += bonus;
      const slot = BUILD_SLOTS[t.slotIdx];
      this.vfxQueue.push({ k: 'farm_coins', x: slot.gx, z: slot.gz, val: bonus });
      if (!this.isSolo && stats.allyDividend && stats.allyDividend > 0) {
        const ally = this.players[t.owner === 1 ? 1 : 0];
        const div = Math.round(bonus * stats.allyDividend);
        ally.gold += div;
        this.vfxQueue.push({ k: 'gold', x: slot.gx, z: slot.gz, val: div, sub: 'div' });
      }
      if ((t.level === '5B' || t.level === '6B') && this.gateHp < this.maxGateHp) {
        this.gateHp = Math.min(this.maxGateHp, this.gateHp + 1);
        this.vfxQueue.push({ k: 'gate_shield', kind: 'repair', x: GATE_POS.gx, z: GATE_POS.gz, val: 1 });
      }
      if (t.level === '6B' && this.wave % 3 === 0 && this.gateShields < this.maxGateShields) {
        this.gateShields++;
        this.vfxQueue.push({ k: 'gate_shield', kind: 'shield', x: GATE_POS.gx, z: GATE_POS.gz, val: this.gateShields });
      }
    }

    if (!this.endlessMode && this.wave >= TOTAL_WAVES) {
      this.phase = 'won';
      this.emit.send({
        type: 'game_over',
        won: true,
        wave: this.wave,
        gateHp: this.gateHp,
        totalKills: this.totalKills,
        durationSec: Math.round((Date.now() - this.startedAt) / 1000),
        syncUlts: this.syncUltCount,
        endlessMode: false,
        mvp: this.buildMvpSummary(),
      });
      return;
    }

    this.wave++;
    this.phase = 'prep';
    this.prepLeft = 12;
    this.setupWaveBounty(this.wave);
  }

  public spawnEnemy(typeIdx: number, lane: 0 | 1, progress = 0): SimEnemy {
    const def = ENEMY_DEFS[typeIdx] ?? ENEMY_DEFS[0];
    const maxHp = getScaledEnemyMaxHp(typeIdx, this.wave, this.isSolo);
    const pos = sampleLaneGrid(lane, progress);
    const e: SimEnemy = {
      id: this.nextId++,
      typeIdx,
      lane,
      progress,
      gx: pos.gx,
      gz: pos.gz,
      hp: maxHp,
      maxHp,
      armor: def.armor,
      mr: def.mr,
      speed: def.speed,
      meleeDmg: def.meleeDmg,
      meleeAps: def.meleeAps,
      attackCd: 0.4,
      gold: def.gold,
      gateDmg: def.gateDmg,
      isBoss: def.isBoss,
      isElite: !!def.isElite,
      bossNum: def.bossNum,
      hitCount: 0,
      shieldPhys: 0,
      shieldPhysMax: 0,
      shieldMagic: 0,
      shieldMagicMax: 0,
      shieldTimer: 0,
      dualShieldActive: false,
      slowPct: 0,
      slowTimer: 0,
      freezeTimer: 0,
      freezeStacks: 0,
      freezeVulnTimer: 0,
      freezeVulnMult: 1.2,
      burnDps: 0,
      burnTimer: 0,
      burnSourceSlot: -1,
      armorShredPct: 0,
      armorShredTimer: 0,
      mrShredPct: 0,
      mrShredTimer: 0,
      spicyTimer: 0,
      spicyMult: 1.2,
      magicVulnTimer: 0,
      magicVulnMult: 1.18,
      sonicVulnTimer: 0,
      sonicVulnMult: 1.2,
      blindPct: 0,
      blindTimer: 0,
      paralyzeTimer: 0,
      stunTimer: 0,
      lionBuffTimer: 0,
      lionCd: 5.0,
      engagedById: null,
      triggeredFlags: new Set(),
      bossSkillCd1: def.bossNum === 1 ? 10 : def.bossNum === 2 ? 12 : def.bossNum === 3 ? 14 : 13,
      bossSkillCd2: def.bossNum === 4 ? 16 : 99,
      bossSkillCd3: 99,
      ramTimer: 0,
    };
    this.enemies.push(e);
    this.enemyById.set(e.id, e);
    return e;
  }

  private updateSpawns(): void {
    while (this.pendingSpawns.length > 0 && this.pendingSpawns[0].timeAt <= this.simTime) {
      const s = this.pendingSpawns.shift()!;
      this.spawnEnemy(s.typeIdx, s.lane, 0);
    }
  }

  private updatePuddles(dt: number): void {
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const p = this.puddles[i];
      p.timeLeft -= dt;
      if (p.timeLeft <= 0) {
        this.puddles.splice(i, 1);
        continue;
      }
      const rSq = p.radius * p.radius;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if (gridDistSq(e.gx, e.gz, p.gx, p.gz) <= rSq) {
          e.slowPct = Math.max(e.slowPct, p.slowPct);
          e.slowTimer = Math.max(e.slowTimer, 0.35);
          if (p.dmgReduce > 0) {
            e.blindPct = Math.max(e.blindPct, p.dmgReduce);
            e.blindTimer = Math.max(e.blindTimer, 0.35);
          }
          if (p.kind === 1) {
            e.spicyTimer = Math.max(e.spicyTimer, 0.45);
            e.spicyMult = Math.max(e.spicyMult, p.spicyMult);
            if (p.stripDual) {
              e.armorShredPct = Math.max(e.armorShredPct, p.stripDualPct);
              e.armorShredTimer = Math.max(e.armorShredTimer, 4.0);
              e.mrShredPct = Math.max(e.mrShredPct, p.stripDualPct);
              e.mrShredTimer = Math.max(e.mrShredTimer, 4.0);
            }
          }
          if (p.burnDps > 0) {
            this.dealDamage(e, p.burnDps * dt, p.burnType, p.ownerSlotIdx, false);
          }
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;

      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        if (e.slowTimer <= 0) e.slowPct = 0;
      }
      if (e.freezeTimer > 0) e.freezeTimer -= dt;
      if (e.freezeVulnTimer > 0) {
        e.freezeVulnTimer -= dt;
        if (e.freezeVulnTimer <= 0) e.freezeVulnMult = 1.2;
      }
      if (e.armorShredTimer > 0) {
        e.armorShredTimer -= dt;
        if (e.armorShredTimer <= 0) e.armorShredPct = 0;
      }
      if (e.mrShredTimer > 0) {
        e.mrShredTimer -= dt;
        if (e.mrShredTimer <= 0) e.mrShredPct = 0;
      }
      if (e.spicyTimer > 0) {
        e.spicyTimer -= dt;
        if (e.spicyTimer <= 0) e.spicyMult = 1.2;
      }
      if (e.magicVulnTimer > 0) {
        e.magicVulnTimer -= dt;
        if (e.magicVulnTimer <= 0) e.magicVulnMult = 1.18;
      }
      if (e.sonicVulnTimer > 0) {
        e.sonicVulnTimer -= dt;
        if (e.sonicVulnTimer <= 0) e.sonicVulnMult = 1.2;
      }
      if (e.blindTimer > 0) {
        e.blindTimer -= dt;
        if (e.blindTimer <= 0) e.blindPct = 0;
      }
      if (e.paralyzeTimer > 0) e.paralyzeTimer -= dt;
      if (e.stunTimer > 0) e.stunTimer -= dt;
      if (e.lionBuffTimer > 0) e.lionBuffTimer -= dt;
      if (e.ramTimer > 0) e.ramTimer -= dt;

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        this.dealDamage(e, e.burnDps * dt, 'magic', e.burnSourceSlot, false);
        if (e.hp <= 0) continue;
      }

      if (e.shieldTimer > 0) {
        e.shieldTimer -= dt;
        if (e.shieldTimer <= 0) {
          e.shieldPhys = 0;
          e.shieldMagic = 0;
          e.dualShieldActive = false;
        }
      }

      if (e.typeIdx === 6) {
        e.lionCd -= dt;
        if (e.lionCd <= 0) {
          e.lionCd = 5.0;
          for (const ally of this.enemies) {
            if (ally.hp <= 0) continue;
            if (gridDistSq(ally.gx, ally.gz, e.gx, e.gz) <= 9.0) {
              ally.lionBuffTimer = 4.0;
              ally.hp = Math.min(ally.maxHp, ally.hp + ally.maxHp * 0.12);
            }
          }
          this.vfxQueue.push({ k: 'sonic', x: e.gx, z: e.gz, r: 3.0, color: 0xf59e0b });
          this.vfxQueue.push({ k: 'sfx', kind: 'enemy_lion_roar' });
        }
      }

      if (e.isBoss) {
        this.updateBossSkills(e, dt);
      }

      let blocker: SimMeleeUnit | undefined;
      if (e.engagedById !== null) {
        for (let m = 0; m < this.meleeUnits.length; m++) {
          const u = this.meleeUnits[m];
          if (u.id === e.engagedById && u.respawnTimer <= 0 && u.hp > 0) {
            blocker = u;
            break;
          }
        }
        if (!blocker) e.engagedById = null;
      }

      const isImmobilized = e.stunTimer > 0 || (!e.isBoss && e.freezeTimer > 0);
      if (isImmobilized) continue;

      if (blocker && e.ramTimer <= 0) {
        e.attackCd -= dt * (e.paralyzeTimer > 0 ? 0.75 : 1.0);
        if (e.attackCd <= 0) {
          e.attackCd = 1 / e.meleeAps;
          e.hitCount++;
          const raw = e.meleeDmg * (1 - e.blindPct);
          const taken = calcPhysicalDamage(raw, blocker.armor, 0);
          blocker.hp -= taken;
          blocker.oocTimer = 3.0;

          if (e.typeIdx === 4 && e.hitCount % 4 === 0 && blocker.immuneCd <= 0) {
            blocker.stunTimer = Math.max(blocker.stunTimer, 0.5);
          }

          const bTower = this.towers.get(blocker.slotIdx);
          if (bTower && bTower.type === 'barracks') {
            const refl =
              bTower.level === '3A'
                ? 0.2
                : bTower.level === '4A'
                  ? 0.28
                  : bTower.level === '5A'
                    ? 0.35
                    : bTower.level === '6A'
                      ? 0.42
                      : 0;
            if (refl > 0) {
              this.dealDamage(e, raw * refl, 'phys', bTower.slotIdx, false);
            }
          }

          if (blocker.hp <= 0) {
            this.killMeleeUnit(blocker);
            e.engagedById = null;
          }
        }
        continue;
      }

      const laneLen = e.lane === 0 ? LANE_LENGTH_A : LANE_LENGTH_B;
      let spdMult = 1 - Math.min(0.68, e.slowPct);
      if (e.lionBuffTimer > 0) spdMult *= 1.3;
      if (e.ramTimer > 0) spdMult *= 2.0;
      const moveDist = e.speed * spdMult * dt;
      e.progress += moveDist / laneLen;

      if (e.progress >= 1) {
        this.applyGateLeak(e);
        e.hp = 0;
        e.progress = 1;
        continue;
      }

      const pos = sampleLaneGrid(e.lane, e.progress);
      e.gx = pos.gx;
      e.gz = pos.gz;
    }
  }

  private applyGateLeak(e: SimEnemy): void {
    if (this.gateShields > 0) {
      this.gateShields--;
      if (e.isBoss) {
        const reduced = Math.ceil(e.gateDmg * 0.5);
        this.gateHp -= reduced;
        this.vfxQueue.push({ k: 'gate_shield', kind: 'absorb_boss', x: GATE_POS.gx, z: GATE_POS.gz, val: reduced });
      } else {
        this.vfxQueue.push({ k: 'gate_shield', kind: 'absorb', x: GATE_POS.gx, z: GATE_POS.gz, val: 0 });
      }
      return;
    }
    this.gateHp -= e.gateDmg;
    this.vfxQueue.push({ k: 'boom', x: GATE_POS.gx, z: GATE_POS.gz, r: 2.2, color: 0xef4444 });
    this.vfxQueue.push({ k: 'sfx', kind: 'gate_hit' });
  }

  private updateBossSkills(e: SimEnemy, dt: number): void {
    const hpRatio = e.hp / e.maxHp;
    const def = ENEMY_DEFS[e.typeIdx];

    if (e.bossNum === 1) {
      if (hpRatio <= 0.6 && !e.triggeredFlags.has('b1_shield')) {
        e.triggeredFlags.add('b1_shield');
        const sh = getScaledBossShield(def?.physShieldBase ?? 1600, false, this.isSolo);
        e.shieldPhys = sh;
        e.shieldPhysMax = sh;
        e.shieldTimer = 14;
        this.broadcastBossSkill(e, 'KHIÊN GIÁP THÉP', `Khiên Giáp ${sh} — Dồn STPT / Bão Tố Kỳ Lân!`, 'shield_phys', 2.8);
      }
      e.bossSkillCd1 -= dt;
      if (e.bossSkillCd1 <= 0) {
        e.bossSkillCd1 = 10;
        this.knockbackNearbyMelee(e, 2.8, 2.0, 42, true);
        this.broadcastBossSkill(e, 'QUÉT CƯA HÚC VĂNG', 'Cận chiến bị choáng 2.0s!', 'sweep', 2.8);
      }
    }

    if (e.bossNum === 2) {
      for (const [flag, thr] of [['b2_s1', 0.7], ['b2_s2', 0.35]] as const) {
        if (hpRatio <= thr && !e.triggeredFlags.has(flag)) {
          e.triggeredFlags.add(flag);
          const sh = getScaledBossShield(def?.magicShieldBase ?? 4800, false, this.isSolo);
          e.shieldMagic = sh;
          e.shieldMagicMax = sh;
          e.shieldTimer = 15;
          this.broadcastBossSkill(e, 'MÀN PHÉP NGỤY TRANG', `Khiên Phép ${sh} — Dồn STVL / Mưa Cà Rốt!`, 'shield_magic', 2.8);
        }
      }
      if (hpRatio <= 0.5 && !e.triggeredFlags.has('b2_sum')) {
        e.triggeredFlags.add('b2_sum');
        for (let i = 0; i < 6; i++) this.spawnEnemy(0, e.lane, Math.max(0, e.progress - 0.02 - i * 0.01));
        for (let i = 0; i < 4; i++) this.spawnEnemy(1, e.lane, Math.max(0, e.progress - 0.01 - i * 0.012));
        this.broadcastBossSkill(e, 'CÒI TRIỆU HỒI', '6 Linh Cẩu + 4 Cáo Chớp xuất hiện!', 'summon', 2.8);
      }
      e.bossSkillCd1 -= dt;
      if (e.bossSkillCd1 <= 0) {
        e.bossSkillCd1 = 12;
        e.ramTimer = 0.85; // Short shadow-step dash slips past blocker while throwing net!
        this.knockbackNearbyMelee(e, 2.8, 1.5, 45, false);
        const targetTower = this.findHighestDpsTowerNear(e.gx, e.gz, 7.0);
        if (targetTower) {
          targetTower.lockReason = 0;
          targetTower.lockTimer = 5.0;
          const s = BUILD_SLOTS[targetTower.slotIdx];
          this.broadcastBossSkill(e, 'BẮN LƯỚI BẮT THÚ', `Khóa ${TOWER_DEFS[targetTower.type].shortName} 5s & hất cận chiến!`, 'net', 1.8, s.gx, s.gz);
        }
      }
    }

    if (e.bossNum === 3) {
      if (hpRatio <= 0.75 && !e.triggeredFlags.has('b3_p1')) {
        e.triggeredFlags.add('b3_p1');
        const sh = getScaledBossShield(def?.physShieldBase ?? 12000, false, this.isSolo);
        e.shieldPhys = sh;
        e.shieldPhysMax = sh;
        e.shieldMagic = 0;
        e.shieldTimer = 16;
        this.broadcastBossSkill(e, 'PHASE 1: GIÁP LÒ HƠI', `Khiên Giáp ${sh} — Dồn STPT!`, 'shield_phys', 3.4);
      }
      if (hpRatio <= 0.35 && !e.triggeredFlags.has('b3_p2')) {
        e.triggeredFlags.add('b3_p2');
        const sh = getScaledBossShield(def?.magicShieldBase ?? 12000, false, this.isSolo);
        e.shieldMagic = sh;
        e.shieldMagicMax = sh;
        e.shieldPhys = 0;
        e.shieldTimer = 16;
        this.broadcastBossSkill(e, 'PHASE 2: QUÁ NHIỆT TỪ TRƯỜNG', `Khiên Phép ${sh} — Dồn STVL!`, 'shield_magic', 3.4);
      }
      e.bossSkillCd1 -= dt;
      if (e.bossSkillCd1 <= 0) {
        e.bossSkillCd1 = 14;
        e.ramTimer = 2.0;
        this.knockbackNearbyMelee(e, 3.0, 2.0, 75, true);
        for (const t of this.towers.values()) {
          const s = BUILD_SLOTS[t.slotIdx];
          if (gridDistSq(s.gx, s.gz, e.gx, e.gz) <= 10.24 && t.lockReason === null) {
            t.lockReason = 2;
            t.lockTimer = 4.0;
          }
        }
        this.broadcastBossSkill(e, 'TRAIN RAM & KHÓI MÙ', 'Tăng tốc 2x! Chỉ Trâu 3A+ chặn được!', 'ram', 3.2);
      }
    }

    if (e.bossNum === 4) {
      for (const [flag, thr] of [['b4_d1', 0.7], ['b4_d2', 0.3]] as const) {
        if (hpRatio <= thr && !e.triggeredFlags.has(flag)) {
          e.triggeredFlags.add(flag);
          const sh = getScaledBossShield(def?.physShieldBase ?? 26000, true, this.isSolo);
          e.shieldPhys = sh;
          e.shieldPhysMax = sh;
          e.shieldMagic = sh;
          e.shieldMagicMax = sh;
          e.dualShieldActive = true;
          e.shieldTimer = 24;
          this.broadcastBossSkill(e, 'KHIÊN SONG HỆ', `Song Khiên ${sh} — Phá bằng STVL+STPT & Sync Ult!`, 'shield_dual', 3.8);
        }
      }
      if (hpRatio <= 0.5 && !e.triggeredFlags.has('b4_sum')) {
        e.triggeredFlags.add('b4_sum');
        for (let i = 0; i < 3; i++) {
          this.spawnEnemy(2, 0, Math.max(0, e.progress - 0.02 - i * 0.01));
          this.spawnEnemy(3, 1, Math.max(0, e.progress - 0.02 - i * 0.01));
          this.spawnEnemy(5, i % 2 === 0 ? 0 : 1, Math.max(0, e.progress - 0.01));
        }
        this.broadcastBossSkill(e, 'TRIỆU HỒI TINH NHUỆ', '3 Gấu Trắng + 3 Đại Bàng + 3 Hổ!', 'summon', 3.2);
      }
      e.bossSkillCd1 -= dt;
      if (e.bossSkillCd1 <= 0) {
        e.bossSkillCd1 = 13;
        const p1Tower = this.findHighestDpsTowerForOwner(1);
        const p2Tower = this.findHighestDpsTowerForOwner(2);
        for (const t of [p1Tower, p2Tower]) {
          if (t) {
            t.lockReason = 1;
            t.lockTimer = 6.0;
          }
        }
        this.broadcastBossSkill(e, 'TIA ĐÓNG BĂNG DRONE', 'Đóng băng 2 tháp 6s — Giải bằng Sync Ult!', 'freeze', 3.4);
      }
      e.bossSkillCd2 -= dt;
      if (e.bossSkillCd2 <= 0) {
        e.bossSkillCd2 = 16;
        this.knockbackNearbyMelee(e, 3.6, 1.5, 130, false);
        this.broadcastBossSkill(e, 'CHẤN ĐỘNG TITAN', '130 ST lan & choáng cận chiến 1.5s!', 'quake', 3.6);
      }
    }
  }

  private knockbackNearbyMelee(
    boss: SimEnemy,
    radius: number,
    stunSec: number,
    rawDmg: number,
    respectBuffaloImmunity: boolean,
  ): void {
    const rSq = radius * radius;
    for (const u of this.meleeUnits) {
      if (u.respawnTimer > 0 || u.hp <= 0) continue;
      if (gridDistSq(u.gx, u.gz, boss.gx, boss.gz) > rSq) continue;
      const t = this.towers.get(u.slotIdx);
      const isBuffA =
        t &&
        t.type === 'barracks' &&
        (t.level === '3A' || t.level === '4A' || t.level === '5A' || t.level === '6A');
      if (respectBuffaloImmunity && isBuffA && u.immuneCd <= 0) {
        u.immuneCd = t.level === '6A' ? 5.5 : t.level === '5A' ? 7.0 : t.level === '4A' ? 9.0 : 12.0;
        if (boss.ramTimer > 0) boss.ramTimer = 0;
        this.vfxQueue.push({ k: 'shield_block', x: u.gx, z: u.gz, r: 2.0, color: 0xfacc15 });
        continue;
      }
      u.stunTimer = Math.max(u.stunTimer, stunSec);
      u.hp -= calcPhysicalDamage(rawDmg, u.armor, 0);
      u.oocTimer = 3.0;
      if (u.hp <= 0) this.killMeleeUnit(u);
    }
  }

  private findHighestDpsTowerNear(gx: number, gz: number, radius: number): SimTower | null {
    const rSq = radius * radius;
    let best: SimTower | null = null;
    for (const t of this.towers.values()) {
      if (t.type === 'farm' || t.type === 'barracks') continue;
      const s = BUILD_SLOTS[t.slotIdx];
      if (gridDistSq(s.gx, s.gz, gx, gz) > rSq) continue;
      if (!best || t.totalDmg > best.totalDmg) best = t;
    }
    return best;
  }

  private findHighestDpsTowerForOwner(owner: 1 | 2): SimTower | null {
    let best: SimTower | null = null;
    for (const t of this.towers.values()) {
      if (t.owner !== owner || t.type === 'farm') continue;
      if (!best || t.totalDmg > best.totalDmg) best = t;
    }
    return best;
  }

  private broadcastBossSkill(
    boss: SimEnemy,
    skillName: string,
    hint: string,
    kind: 'shield_phys' | 'shield_magic' | 'shield_dual' | 'net' | 'freeze' | 'ram' | 'quake' | 'summon' | 'break' | 'sweep',
    radius: number,
    gx?: number,
    gz?: number,
  ): void {
    this.lastBossWarning = `${skillName}: ${hint}`;
    this.lastBossWarnTimer = 4.5;
    this.emit.send({
      type: 'boss_skill',
      bossName: ENEMY_DEFS[boss.typeIdx]?.name ?? 'BOSS',
      skillName,
      hint,
      kind,
      gx: gx ?? boss.gx,
      gz: gz ?? boss.gz,
      radius,
    });
  }

  private updateTowerLocks(dt: number): void {
    for (const t of this.towers.values()) {
      if (t.lockTimer > 0) {
        t.lockTimer -= dt;
        if (t.lockTimer <= 0) {
          t.lockTimer = 0;
          t.lockReason = null;
        }
      }
    }
  }

  private getTowerBuffs(t: SimTower): {
    haste: number;
    rangeMult: number;
    dmgAmp: number;
    triumphAlly: boolean;
    triumphPct: number;
  } {
    let haste = t.mod === 'rapid' ? 0.22 : 0;
    let rangeMult = 1.0;
    let dmgAmp = 0;
    let triumphAlly = false;
    let triumphPct = 0.15;
    const s = BUILD_SLOTS[t.slotIdx];
    for (const other of this.towers.values()) {
      if (other.slotIdx === t.slotIdx) continue;
      if (other.lockReason === 0 || other.lockReason === 1) continue;
      const os = BUILD_SLOTS[other.slotIdx];
      if (other.type === 'elephant') {
        const stats = TOWER_DEFS.elephant.levels[other.level];
        const rad = stats.range ?? 3.8;
        if (gridDistSq(s.gx, s.gz, os.gx, os.gz) <= rad * rad) {
          const isAlly = this.isSolo ? other.type !== t.type : other.owner !== t.owner;
          const baseHaste = isAlly ? (stats.hasteAlly ?? 0.25) : (stats.hasteSelf ?? 0.15);
          haste = Math.max(haste, baseHaste + (t.mod === 'rapid' ? 0.22 : 0));
          rangeMult = Math.max(rangeMult, 1 + (stats.rangeBuff ?? 0.08));
          dmgAmp = Math.max(dmgAmp, stats.dmgAmpAura ?? 0);
          if (isAlly) {
            triumphAlly = true;
            if (other.level === '6A') triumphPct = 0.26;
            else if (other.level === '5A') triumphPct = Math.max(triumphPct, 0.22);
          }
        }
      } else if (other.type === 'chef' && (other.level === '5B' || other.level === '6B')) {
        const rad = other.level === '6B' ? 4.8 : 4.2;
        if (gridDistSq(s.gx, s.gz, os.gx, os.gz) <= rad * rad) {
          dmgAmp = Math.max(dmgAmp, other.level === '6B' ? 0.16 : 0.1);
        }
      }
    }
    if (t.lockReason === 2) rangeMult *= 0.7;
    return { haste, rangeMult, dmgAmp, triumphAlly, triumphPct };
  }

  private hasSynergy(slotIdx: number, bit: number): boolean {
    return ((this.synergyMaskBySlot.get(slotIdx) ?? 0) & bit) !== 0;
  }

  private updateTowers(dt: number): void {
    for (const t of this.towers.values()) {
      const slot = BUILD_SLOTS[t.slotIdx];
      const stats = TOWER_DEFS[t.type].levels[t.level];

      if (t.lockReason === 0 || t.lockReason === 1) continue;

      // Farm
      if (t.type === 'farm') {
        const ocMult = getOverclockFarmMult(t.overclock);
        const modSpeed = t.mod === 'rapid' ? 0.82 : 1.0;
        t.incomeTimer -= dt;
        if (t.incomeTimer <= 0) {
          t.incomeTimer = (stats.incomeInterval ?? 13) * modSpeed;
          const gain = Math.round((stats.incomeGold ?? 10) * ocMult);
          this.players[t.owner - 1].gold += gain;
          this.vfxQueue.push({ k: 'farm_coins', x: slot.gx, z: slot.gz, val: gain });
          this.vfxQueue.push({ k: 'sfx', kind: 'farm_harvest' });
          if (!this.isSolo && stats.allyDividend && stats.allyDividend > 0) {
            const ally = this.players[t.owner === 1 ? 1 : 0];
            const div = Math.round(gain * stats.allyDividend);
            ally.gold += div;
            this.vfxQueue.push({ k: 'gold', x: slot.gx, z: slot.gz, val: div, sub: 'div' });
          }
        }
        const hps = (stats.healPerSec ?? 5) * ocMult;
        const hRad = stats.healRadius ?? 4.0;
        const hRadSq = hRad * hRad;
        for (const u of this.meleeUnits) {
          if (u.respawnTimer <= 0 && u.hp > 0 && u.hp < u.maxHp) {
            if (gridDistSq(u.gx, u.gz, slot.gx, slot.gz) <= hRadSq) {
              u.hp = Math.min(u.maxHp, u.hp + hps * dt);
            }
          }
        }
        // Farm 5B/6B Vitality Bloom every 4s
        if (t.level === '5B' || t.level === '6B') {
          t.bloomTimer -= dt;
          if (t.bloomTimer <= 0) {
            t.bloomTimer = 4.0;
            const pulseHeal = t.level === '6B' ? 65 : 45;
            for (const u of this.meleeUnits) {
              if (u.respawnTimer <= 0 && u.hp > 0 && gridDistSq(u.gx, u.gz, slot.gx, slot.gz) <= hRadSq) {
                u.hp = Math.min(u.maxHp, u.hp + pulseHeal);
                this.vfxQueue.push({ k: 'heal_beam', x: slot.gx, z: slot.gz, x2: u.gx, z2: u.gz, val: pulseHeal });
              }
            }
          }
        }
        continue;
      }

      if (t.type === 'barracks') continue;

      // Elephant sonic wave
      if (t.type === 'elephant') {
        const ocAps = getOverclockApsMult(t.overclock);
        const ocDmg = getOverclockDmgMult(t.overclock);
        const magicTech = getTechMagicDmgMult(this.players[t.owner - 1].tech.magic);
        const rapidMult = t.mod === 'rapid' ? 1.22 : 1.0;
        t.waveTimer -= dt * ocAps * rapidMult;
        if (t.waveTimer <= 0) {
          t.waveTimer = stats.waveInterval ?? 5.5;
          const rad = stats.range ?? 3.8;
          const radSq = rad * rad;
          const dmg = (stats.waveDmg ?? 14) * ocDmg * magicTech;
          const kb = stats.knockbackDist ?? 1.0;
          const isBBranch = t.level.endsWith('B');
          let hitAny = false;
          for (const e of this.enemies) {
            if (e.hp <= 0) continue;
            if (gridDistSq(e.gx, e.gz, slot.gx, slot.gz) <= radSq) {
              hitAny = true;
              this.dealDamage(e, dmg, 'magic', t.slotIdx, false);
              if (!e.isBoss) {
                const laneLen = e.lane === 0 ? LANE_LENGTH_A : LANE_LENGTH_B;
                e.progress = Math.max(0, e.progress - kb / laneLen);
                const np = sampleLaneGrid(e.lane, e.progress);
                e.gx = np.gx;
                e.gz = np.gz;
                if (isBBranch) e.lionBuffTimer = 0;
                if (t.level === '5B') e.stunTimer = Math.max(e.stunTimer, 0.7);
                else if (t.level === '6B') e.stunTimer = Math.max(e.stunTimer, 1.0);
              } else if (isBBranch) {
                const cdAdd = t.level === '6B' ? 3.5 : t.level === '5B' ? 3.0 : t.level === '4B' ? 2.5 : 2.0;
                e.bossSkillCd1 = Math.min(e.bossSkillCd1 + cdAdd, 24);
                e.bossSkillCd2 = Math.min(e.bossSkillCd2 + cdAdd, 26);
              }
              if (t.level === '5B' || t.level === '6B') {
                e.sonicVulnTimer = Math.max(e.sonicVulnTimer, t.level === '6B' ? 4.0 : 3.5);
                e.sonicVulnMult = Math.max(e.sonicVulnMult, t.level === '6B' ? 1.28 : 1.2);
              }
            }
          }
          if (hitAny) {
            this.vfxQueue.push({ k: 'sonic', x: slot.gx, z: slot.gz, r: rad, color: 0x22d3ee, val: 3 });
            this.vfxQueue.push({ k: 'tower_fire', slotIdx: t.slotIdx, kind: 'elephant' });
          }
        }
        continue;
      }

      // Attacking towers
      const buffs = this.getTowerBuffs(t);
      const effRange = (stats.range ?? 4.6) * buffs.rangeMult;
      const isBunnyB = t.type === 'bunny' && t.level.endsWith('B');
      const maxRampStacks = t.level === '6B' ? 12 : t.level === '5B' ? 10 : t.level === '4B' ? 9 : 8;
      const rampBonus = isBunnyB ? Math.min(maxRampStacks * 0.05, t.rampStacks * 0.05) : 0;
      const ocApsBonus = getOverclockApsMult(t.overclock) - 1;
      const effAps = calcEffectiveAPS(stats.aps ?? 1.0, buffs.haste + rampBonus + ocApsBonus);

      t.attackCd -= dt;
      if (t.attackCd > 0) continue;

      const target = this.pickTarget(slot, effRange, t.targetMode);
      if (!target) {
        t.rampStacks = 0;
        t.lastTargetId = null;
        continue;
      }

      t.attackCd = 1 / effAps;
      t.shotCount++;
      t.lastTargetX = target.gx;
      t.lastTargetZ = target.gz;

      if (t.lastTargetId === target.id) {
        t.rampStacks = Math.min(maxRampStacks, t.rampStacks + 1);
      } else {
        t.lastTargetId = target.id;
        t.rampStacks = 0;
      }

      const ownerTech = this.players[t.owner - 1].tech;
      const dmgType = stats.dmgType ?? 'phys';
      const techDmgMult =
        dmgType === 'phys' ? getTechPhysDmgMult(ownerTech.phys) : getTechMagicDmgMult(ownerTech.magic);
      const ocDmgMult = getOverclockDmgMult(t.overclock);
      let rawDmg = (stats.damage ?? 20) * (1 + buffs.dmgAmp) * techDmgMult * ocDmgMult;
      if (dmgType === 'phys') {
        rawDmg = applyCrit(rawDmg, getTechPhysCritChance(ownerTech.phys), this.rng()).dmg;
      }
      const hasTriumphTrue = buffs.triumphAlly && t.shotCount % 5 === 0;
      const triumphPct = buffs.triumphPct;

      this.vfxQueue.push({ k: 'tower_fire', slotIdx: t.slotIdx, kind: t.type });

      // Bunny
      if (t.type === 'bunny') {
        const isA = t.level.endsWith('A');
        const isCritShot = isA && t.shotCount % 3 === 0;
        let dmg = rawDmg;
        if (isCritShot) {
          const shred = stats.armorShred ?? 0.35;
          const dur = t.level === '6A' ? 5.5 : t.level === '5A' ? 5.0 : t.level === '4A' ? 4.5 : 4.0;
          target.armorShredPct = Math.max(target.armorShredPct, shred);
          target.armorShredTimer = Math.max(target.armorShredTimer, dur);
          if (target.isBoss || target.mr >= 80) {
            dmg *= t.level === '6A' ? 2.8 : t.level === '5A' ? 2.5 : t.level === '4A' ? 2.35 : 2.2;
          }
          if (t.level === '6A' && target.isBoss && target.shieldMagic > 0) {
            dmg *= 1.25;
          }
          this.vfxQueue.push({ k: 'sfx', kind: 'sniper_crit' });
          this.vfxQueue.push({
            k: 'beam',
            x: slot.gx,
            z: slot.gz,
            x2: target.gx,
            z2: target.gz,
            color: t.level === '6A' ? 0xfef08a : 0xf97316,
            r: t.level === '6A' ? 0.34 : 0.24,
          });
        } else if (isBunnyB && t.level === '4B' && t.shotCount % 6 === 0) {
          dmg *= 1.35;
        }
        this.applyTowerHit(t, target, dmg, 'phys', hasTriumphTrue, triumphPct);

        // Bunny 5A (2 pierce) / 6A (4 pierce rail-carrot)
        if (t.level === '5A' || t.level === '6A') {
          const maxPierce = t.level === '6A' ? 4 : 2;
          const pierceMult = t.level === '6A' ? 0.8 : 0.7;
          const pRadSq = t.level === '6A' ? 9.0 : 5.76;
          let pierced = 0;
          for (const extra of this.enemies) {
            if (pierced >= maxPierce || extra.id === target.id || extra.hp <= 0) continue;
            if (gridDistSq(extra.gx, extra.gz, target.gx, target.gz) <= pRadSq) {
              this.dealDamage(extra, dmg * pierceMult, 'phys', t.slotIdx, false);
              if (t.level === '6A') {
                this.vfxQueue.push({
                  k: 'beam',
                  x: target.gx,
                  z: target.gz,
                  x2: extra.gx,
                  z2: extra.gz,
                  color: 0xfacc15,
                  r: 0.18,
                });
              }
              pierced++;
            }
          }
          if (isCritShot) {
            const boomR = t.level === '6A' ? 2.2 : 1.8;
            const boomRSq = boomR * boomR;
            this.vfxQueue.push({ k: 'boom', x: target.gx, z: target.gz, r: boomR, color: 0xfacc15 });
            for (const other of this.enemies) {
              if (other.id !== target.id && other.hp > 0 && gridDistSq(other.gx, other.gz, target.gx, target.gz) <= boomRSq) {
                this.dealDamage(other, dmg * 0.45, 'phys', t.slotIdx, false);
              }
            }
          }
        }

        // Bunny 5B (every 3rd) / 6B (every 2nd) Carrot Rocket
        if ((t.level === '5B' && t.shotCount % 3 === 0) || (t.level === '6B' && t.shotCount % 2 === 0)) {
          const rBoom = t.level === '6B' ? 1.9 : 1.6;
          const rBoomSq = rBoom * rBoom;
          const rMult = t.level === '6B' ? 1.55 : 1.4;
          const shBonus = t.level === '6B' ? 1.4 : 1.25;
          this.vfxQueue.push({ k: 'boom', x: target.gx, z: target.gz, r: rBoom, color: 0xf97316 });
          for (const other of this.enemies) {
            if (other.hp <= 0) continue;
            if (gridDistSq(other.gx, other.gz, target.gx, target.gz) <= rBoomSq) {
              const sm = other.isBoss && other.shieldMagic > 0 ? shBonus : 1.0;
              this.dealDamage(other, rawDmg * rMult * sm, 'phys', t.slotIdx, false);
            }
          }
        }

        this.vfxQueue.push({
          k: 'proj',
          x: slot.gx,
          z: slot.gz,
          x2: target.gx,
          z2: target.gz,
          kind: isBunnyB ? 'bullet' : isCritShot ? 'carrot' : 'arrow',
        });
      }

      // Squirrel
      else if (t.type === 'squirrel') {
        const splash = stats.splashRadius ?? 2.0;
        const splashSq = splash * splash;
        const isA = t.level.endsWith('A');
        const isB = t.level.endsWith('B');
        this.vfxQueue.push({
          k: 'proj',
          x: slot.gx,
          z: slot.gz,
          x2: target.gx,
          z2: target.gz,
          kind: isA ? 'pumpkin' : 'cannonball',
        });
        this.vfxQueue.push({ k: 'boom', x: target.gx, z: target.gz, r: splash, color: t.level === '6A' ? 0xf59e0b : 0xf97316 });
        this.vfxQueue.push({ k: 'scorch', x: target.gx, z: target.gz, r: splash * 0.85 });
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          if (gridDistSq(e.gx, e.gz, target.gx, target.gz) <= splashSq) {
            if (isB) {
              const shred = stats.armorShred ?? 0.25;
              const dur = t.level === '6B' ? 6.5 : t.level === '5B' ? 6.0 : t.level === '4B' ? 5.5 : 5.0;
              e.armorShredPct = Math.max(e.armorShredPct, shred);
              e.armorShredTimer = Math.max(e.armorShredTimer, dur);
            }
            const shieldBonus =
              t.level === '6B'
                ? 1.75
                : t.level === '5B'
                  ? 1.6
                  : t.level === '4B'
                    ? 1.45
                    : t.level === '3B'
                      ? 1.35
                      : 1.0;
            const shieldMult = isB && e.isBoss && e.shieldMagic > 0 ? shieldBonus : 1.0;
            this.applyTowerHit(t, e, rawDmg * shieldMult, 'phys', hasTriumphTrue && e.id === target.id, triumphPct);
            const execTrig =
              (t.level === '5B' && t.shotCount % 3 === 0) || (t.level === '6B' && t.shotCount % 2 === 0);
            if (execTrig && e.hp > 0) {
              const missing = Math.max(0, e.maxHp - e.hp);
              const pct = t.level === '6B' ? 0.1 : 0.08;
              const cap = t.level === '6B' ? 620 : 380;
              const execDmg = Math.min(e.isBoss ? cap : 1400, missing * pct);
              if (execDmg > 0) this.dealDamage(e, execDmg, 'true', t.slotIdx, false);
            }
            if (isA && !e.isBoss) {
              const stunDur = t.level === '6A' ? 1.1 : t.level === '5A' ? 0.9 : t.level === '4A' ? 0.75 : 0.6;
              e.stunTimer = Math.max(e.stunTimer, stunDur);
            }
          }
        }
        // Cluster mini-bombs (3A=3, 4A=4, 5A=5, 6A=6)
        if (isA) {
          const cnt = stats.clusterCount ?? 3;
          const bDmg = (stats.clusterDmg ?? 46) * techDmgMult * ocDmgMult;
          const bRad = t.level === '6A' ? 1.45 : 1.2;
          const bRadSq = bRad * bRad;
          for (let b = 0; b < cnt; b++) {
            const ang = (b * Math.PI * 2) / cnt + t.shotCount * 0.4;
            const bx = target.gx + Math.cos(ang) * 1.3;
            const bz = target.gz + Math.sin(ang) * 1.3;
            this.vfxQueue.push({ k: 'boom', x: bx, z: bz, r: bRad, color: 0xfacc15 });
            for (const e of this.enemies) {
              if (e.hp > 0 && gridDistSq(e.gx, e.gz, bx, bz) <= bRadSq) {
                this.dealDamage(e, bDmg, 'phys', t.slotIdx, false);
              }
            }
          }
          if (t.level === '5A' || t.level === '6A') {
            if (this.puddles.length >= 16) this.puddles.shift();
            this.puddles.push({
              id: this.nextId++,
              gx: target.gx,
              gz: target.gz,
              radius: t.level === '6A' ? 2.8 : 2.1,
              kind: 3,
              slowPct: t.level === '6A' ? 0.35 : 0.25,
              dmgReduce: 0,
              burnDps: (t.level === '6A' ? 75 : 42) * techDmgMult * ocDmgMult,
              burnType: 'phys',
              spicyMult: 1.0,
              stripDual: false,
              stripDualPct: 0,
              timeLeft: t.level === '6A' ? 3.2 : 2.5,
              ownerSlotIdx: t.slotIdx,
            });
          }
        }
      }

      // Unicorn
      else if (t.type === 'unicorn') {
        const isB = t.level.endsWith('B');
        if (isB) {
          const splash = stats.splashRadius ?? 1.4;
          const splashSq = splash * splash;
          const shieldBonus =
            t.level === '6B' ? 1.8 : t.level === '5B' ? 1.6 : t.level === '4B' ? 1.45 : 1.3;
          const burnPct = t.level === '6B' ? 0.042 : t.level === '5B' ? 0.035 : t.level === '4B' ? 0.03 : 0.025;
          const bossCap = (stats.burnCapBoss ?? 80) * techDmgMult * ocDmgMult;
          const burnDur = t.level === '6B' ? 4.5 : t.level === '5B' ? 4.0 : 3.0;
          this.vfxQueue.push({
            k: 'proj',
            x: slot.gx,
            z: slot.gz,
            x2: target.gx,
            z2: target.gz,
            kind: 'emerald_orb',
          });
          this.vfxQueue.push({ k: 'boom', x: target.gx, z: target.gz, r: splash, color: 0x22c55e });
          for (const e of this.enemies) {
            if (e.hp <= 0) continue;
            if (gridDistSq(e.gx, e.gz, target.gx, target.gz) <= splashSq) {
              const shieldMult = e.isBoss && e.shieldPhys > 0 ? shieldBonus : 1.0;
              this.applyTowerHit(t, e, rawDmg * shieldMult, 'magic', hasTriumphTrue && e.id === target.id, triumphPct);
              const burn = Math.min(e.isBoss ? bossCap : 1400, e.maxHp * burnPct);
              e.burnDps = Math.max(e.burnDps, burn);
              e.burnTimer = Math.max(e.burnTimer, burnDur);
              e.burnSourceSlot = t.slotIdx;
            }
          }
          // Solar Nova (5B every 3rd, 6B every 2nd)
          const novaTrig =
            (t.level === '5B' && t.shotCount % 3 === 0) || (t.level === '6B' && t.shotCount % 2 === 0);
          if (novaTrig) {
            const nr = t.level === '6B' ? 2.9 : 2.5;
            const nrSq = nr * nr;
            this.vfxQueue.push({ k: 'sonic', x: target.gx, z: target.gz, r: nr, color: 0x4ade80, val: 2 });
            for (const e of this.enemies) {
              if (e.hp > 0 && gridDistSq(e.gx, e.gz, target.gx, target.gz) <= nrSq) {
                this.dealDamage(e, (t.level === '6B' ? 220 : 145) * techDmgMult * ocDmgMult, 'magic', t.slotIdx, false);
                this.dealDamage(e, (t.level === '6B' ? 130 : 80) * ocDmgMult, 'true', t.slotIdx, false);
              }
            }
          }
        } else {
          const isA = t.level.endsWith('A');
          const isConductive =
            target.slowTimer > 0 && this.hasSynergy(t.slotIdx, 1 << 1);
          const jumps = (stats.chainTargets ?? 3) + (isConductive ? 2 : 0);
          const decay = stats.chainDecay ?? 0.15;
          const mult = isConductive ? 1.2 : 1.0;
          this.hitIdSet.clear();
          let cur: SimEnemy | null = target;
          let prevX = slot.gx;
          let prevZ = slot.gz;
          let curDmg = rawDmg * mult;

          for (let j = 0; j < jumps && cur; j++) {
            this.hitIdSet.add(cur.id);
            this.vfxQueue.push({
              k: 'chain',
              x: prevX,
              z: prevZ,
              x2: cur.gx,
              z2: cur.gz,
              color: isConductive ? 0xe879f9 : t.level === '6A' ? 0x38bdf8 : 0xa855f7,
            });
            this.applyTowerHit(t, cur, curDmg, 'magic', hasTriumphTrue && j === 0, triumphPct);
            if (isA) {
              cur.paralyzeTimer = Math.max(cur.paralyzeTimer, t.level === '3A' ? 3.0 : 3.5);
            }
            prevX = cur.gx;
            prevZ = cur.gz;
            curDmg *= 1 - decay;
            let next: SimEnemy | null = null;
            let bestDistSq = 12.25; // 3.5 cells
            for (const cand of this.enemies) {
              if (cand.hp <= 0 || this.hitIdSet.has(cand.id)) continue;
              const dSq = gridDistSq(prevX, prevZ, cand.gx, cand.gz);
              if (dSq <= bestDistSq) {
                bestDistSq = dSq;
                next = cand;
              }
            }
            cur = next;
          }

          // Unicorn 5A (1 skybolt/4 shots) / 6A (3 skybolt storm/3 shots!)
          if (t.level === '5A' && t.shotCount % 4 === 0) {
            const boltTarget = this.pickTarget(slot, effRange + 1.0, 'high_hp') ?? target;
            this.strikeSkyBolt(t, boltTarget.gx, boltTarget.gz, 2.4, 250 * techDmgMult * ocDmgMult, 1.45);
          } else if (t.level === '6A' && t.shotCount % 3 === 0) {
            let strikes = 0;
            for (const cand of this.enemies) {
              if (strikes >= 3 || cand.hp <= 0) continue;
              if (gridDistSq(cand.gx, cand.gz, slot.gx, slot.gz) <= (effRange + 1.6) * (effRange + 1.6)) {
                this.strikeSkyBolt(t, cand.gx, cand.gz, 2.6, 310 * techDmgMult * ocDmgMult, 1.65);
                strikes++;
              }
            }
          }
        }
      }

      // Deer
      else if (t.type === 'deer') {
        const splash = stats.splashRadius ?? 1.8;
        const splashSq = splash * splash;
        const slowPct = stats.slowPct ?? 0.3;
        const slowDur = stats.slowDur ?? 2.5;
        const isA = t.level.endsWith('A');
        const isB = t.level.endsWith('B');
        const freezeThreshold = t.level === '6A' ? 2 : t.level === '3A' ? 4 : 3;
        this.vfxQueue.push({
          k: 'proj',
          x: slot.gx,
          z: slot.gz,
          x2: target.gx,
          z2: target.gz,
          kind: 'snowflake',
        });
        this.vfxQueue.push({ k: 'boom', x: target.gx, z: target.gz, r: splash, color: 0x38bdf8 });
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          if (gridDistSq(e.gx, e.gz, target.gx, target.gz) <= splashSq) {
            let hitDmg = rawDmg;
            if (t.level === '5B' || t.level === '6B') {
              const pct = t.level === '6B' ? 0.035 : 0.03;
              const cap = t.level === '6B' ? 220 : 140;
              hitDmg += Math.min(e.isBoss ? cap : 1200, e.maxHp * pct) * ocDmgMult;
            }
            this.applyTowerHit(t, e, hitDmg, 'magic', hasTriumphTrue && e.id === target.id, triumphPct);
            e.slowPct = Math.max(e.slowPct, slowPct);
            e.slowTimer = Math.max(e.slowTimer, slowDur);
            if (isA) {
              e.freezeStacks++;
              if (e.freezeStacks >= freezeThreshold) {
                e.freezeStacks = 0;
                if (e.isBoss) {
                  e.slowPct = Math.max(e.slowPct, 0.38);
                  e.slowTimer = Math.max(e.slowTimer, 3.2);
                  e.freezeVulnTimer = Math.max(e.freezeVulnTimer, t.level === '6A' ? 4.5 : t.level === '5A' ? 4.0 : t.level === '4A' ? 3.5 : 3.0);
                  e.freezeVulnMult = Math.max(e.freezeVulnMult, t.level === '6A' ? 1.36 : t.level === '5A' ? 1.3 : t.level === '4A' ? 1.25 : 1.2);
                } else {
                  e.freezeTimer = Math.max(e.freezeTimer, t.level === '6A' ? 3.0 : t.level === '5A' ? 2.6 : t.level === '4A' ? 2.3 : 2.0);
                }
                this.vfxQueue.push({ k: 'sfx', kind: 'ice_shatter' });
                if (t.level === '5A' || t.level === '6A') {
                  const sRad = t.level === '6A' ? 2.9 : 2.6;
                  const sRadSq = sRad * sRad;
                  const sDmg = (t.level === '6A' ? 220 : 165) * techDmgMult * ocDmgMult;
                  this.vfxQueue.push({ k: 'shatter', x: e.gx, z: e.gz, r: sRad, color: 0x7dd3fc });
                  for (const other of this.enemies) {
                    if (other.hp > 0 && gridDistSq(other.gx, other.gz, e.gx, e.gz) <= sRadSq) {
                      this.dealDamage(other, sDmg, 'magic', t.slotIdx, false);
                    }
                  }
                }
              }
            } else if (isB) {
              const shred = stats.mrShred ?? 0.3;
              const dur = t.level === '6B' ? 5.5 : t.level === '5B' ? 5.0 : t.level === '4B' ? 4.5 : 3.5;
              e.mrShredPct = Math.max(e.mrShredPct, shred);
              e.mrShredTimer = Math.max(e.mrShredTimer, dur);
              if (t.level === '5B' || t.level === '6B') {
                e.magicVulnTimer = Math.max(e.magicVulnTimer, t.level === '6B' ? 4.5 : 4.0);
                e.magicVulnMult = Math.max(e.magicVulnMult, t.level === '6B' ? 1.25 : 1.18);
              }
            }
          }
        }
      }

      // Chef
      else if (t.type === 'chef') {
        const splash = stats.splashRadius ?? 2.0;
        const splashSq = splash * splash;
        const isA = t.level.endsWith('A');
        const isB = t.level.endsWith('B');
        const pKind: 0 | 1 | 2 = isA ? 1 : isB ? 2 : 0;
        const projKind = isA
          ? 'pot'
          : isB
            ? t.shotCount % 2 === 0
              ? 'cake'
              : 'pie'
            : t.shotCount % 2 === 0
              ? 'honey'
              : 'peanut';

        this.vfxQueue.push({
          k: 'proj',
          x: slot.gx,
          z: slot.gz,
          x2: target.gx,
          z2: target.gz,
          kind: projKind,
        });
        for (const e of this.enemies) {
          if (e.hp > 0 && gridDistSq(e.gx, e.gz, target.gx, target.gz) <= splashSq) {
            this.applyTowerHit(t, e, rawDmg, 'magic', hasTriumphTrue && e.id === target.id, triumphPct);
          }
        }
        if (this.puddles.length >= 16) this.puddles.shift();
        const burnDps =
          t.level === '6A' ? 145 : t.level === '5A' ? 96 : t.level === '4A' ? 60 : t.level === '3A' ? 34 : 0;
        const spicyMult =
          t.level === '6A' ? 1.38 : t.level === '5A' ? 1.32 : t.level === '4A' ? 1.26 : 1.2;
        this.puddles.push({
          id: this.nextId++,
          gx: target.gx,
          gz: target.gz,
          radius: splash,
          kind: pKind,
          slowPct: stats.slowPct ?? 0.3,
          dmgReduce: stats.enemyDmgReduce ?? 0.2,
          burnDps: burnDps * techDmgMult * ocDmgMult,
          burnType: 'magic',
          spicyMult,
          stripDual: t.level === '5A' || t.level === '6A',
          stripDualPct: t.level === '6A' ? 0.28 : 0.2,
          timeLeft: stats.puddleDur ?? 4.0,
          ownerSlotIdx: t.slotIdx,
        });
        if (isB) {
          const healPct = t.level === '6B' ? 0.24 : t.level === '5B' ? 0.18 : t.level === '4B' ? 0.13 : 0.08;
          const respCut = t.level === '6B' ? 1.5 : t.level === '5B' ? 1.0 : 0;
          for (const u of this.meleeUnits) {
            if (gridDistSq(u.gx, u.gz, target.gx, target.gz) <= splashSq) {
              if (u.respawnTimer <= 0 && u.hp > 0) {
                const heal = u.maxHp * healPct;
                u.hp = Math.min(u.maxHp, u.hp + heal);
                this.vfxQueue.push({ k: 'heal_beam', x: target.gx, z: target.gz, x2: u.gx, z2: u.gz, val: Math.round(heal) });
              } else if (respCut > 0 && u.respawnTimer > 0) {
                u.respawnTimer = Math.max(0.1, u.respawnTimer - respCut);
              }
            }
          }
        }
      }
    }
  }

  private strikeSkyBolt(
    t: SimTower,
    gx: number,
    gz: number,
    radius: number,
    raw: number,
    physShieldBonus: number,
  ): void {
    const rSq = radius * radius;
    this.vfxQueue.push({ k: 'bolt_sky', x: gx, z: gz, r: radius });
    this.vfxQueue.push({ k: 'boom', x: gx, z: gz, r: radius, color: 0xe879f9 });
    for (const e of this.enemies) {
      if (e.hp > 0 && gridDistSq(e.gx, e.gz, gx, gz) <= rSq) {
        const sm = e.isBoss && e.shieldPhys > 0 ? physShieldBonus : 1.0;
        this.dealDamage(e, raw * sm, 'magic', t.slotIdx, false);
        if (!e.isBoss) e.stunTimer = Math.max(e.stunTimer, 1.0);
      }
    }
  }

  private applyTowerHit(
    tower: SimTower,
    target: SimEnemy,
    rawDmg: number,
    dmgType: 'phys' | 'magic',
    triumphTrue: boolean,
    triumphPct = 0.15,
  ): void {
    let finalRaw = rawDmg;
    if (
      dmgType === 'phys' &&
      (target.slowTimer > 0 || target.freezeTimer > 0) &&
      this.hasSynergy(tower.slotIdx, 1 << 0)
    ) {
      finalRaw *= 1.25;
      this.vfxQueue.push({ k: 'shatter', x: target.gx, z: target.gz, r: 1.6, color: 0x7dd3fc });
      for (const other of this.enemies) {
        if (other.id !== target.id && other.hp > 0 && gridDistSq(other.gx, other.gz, target.gx, target.gz) <= 2.25) {
          this.dealDamage(other, rawDmg * 0.35, 'phys', tower.slotIdx, false);
        }
      }
    }
    this.dealDamage(target, finalRaw, dmgType, tower.slotIdx, false);
    if (triumphTrue && target.hp > 0) {
      this.dealDamage(target, finalRaw * triumphPct, 'true', tower.slotIdx, false);
    }
  }

  private dealDamage(
    e: SimEnemy,
    raw: number,
    kind: 'phys' | 'magic' | 'true',
    sourceSlotIdx: number,
    isUlt: boolean,
    ultOwnerSlot?: 1 | 2,
  ): void {
    if (e.hp <= 0 || raw <= 0) return;

    const srcTower = sourceSlotIdx >= 0 ? this.towers.get(sourceSlotIdx) : undefined;
    const mod = srcTower?.mod ?? null;

    let dmg = raw;
    if (mod === 'boss_slayer' && (e.isBoss || e.isElite)) {
      dmg *= 1.35;
    }
    if (e.spicyTimer > 0) dmg *= e.spicyMult;
    if (e.freezeVulnTimer > 0) dmg *= e.freezeVulnMult;
    if (e.magicVulnTimer > 0 && kind === 'magic') dmg *= e.magicVulnMult;
    if (e.sonicVulnTimer > 0) dmg *= e.sonicVulnMult;

    if (e.isBoss && (e.shieldPhys > 0 || e.shieldMagic > 0)) {
      const shModMult = mod === 'boss_slayer' ? 1.2 : 1.0;
      if (e.shieldPhys > 0) {
        const sDmg = (kind === 'magic' ? dmg * 1.5 : kind === 'phys' ? dmg * 0.2 : dmg) * shModMult;
        e.shieldPhys = Math.max(0, e.shieldPhys - sDmg);
        this.checkBossShieldBreak(e);
      }
      if (e.shieldMagic > 0) {
        const sDmg = (kind === 'phys' ? dmg * 1.5 : kind === 'magic' ? dmg * 0.2 : dmg) * shModMult;
        e.shieldMagic = Math.max(0, e.shieldMagic - sDmg);
        this.checkBossShieldBreak(e);
      }
      if (e.dualShieldActive && (e.shieldPhys > 0 || e.shieldMagic > 0)) {
        dmg *= 0.3;
      } else if (e.shieldPhys > 0 && kind === 'phys') {
        dmg *= 0.2;
      } else if (e.shieldMagic > 0 && kind === 'magic') {
        dmg *= 0.2;
      }
    }

    const modPen = mod === 'pierce' ? 0.25 : 0;
    const magicPen =
      kind === 'magic' && srcTower
        ? getTechMagicPen(this.players[srcTower.owner - 1].tech.magic)
        : 0;

    let finalDmg = dmg;
    if (kind === 'phys') finalDmg = calcPhysicalDamage(dmg, e.armor, e.armorShredPct + modPen);
    else if (kind === 'magic') {
      finalDmg = calcMagicDamage(dmg, e.mr, e.mrShredPct + magicPen + modPen);
    }

    e.hp -= finalDmg;
    const rounded = Math.round(finalDmg);
    if (srcTower) {
      srcTower.totalDmg += rounded;
      this.players[srcTower.owner - 1].totalDmg += rounded;
    } else if (ultOwnerSlot) {
      this.players[ultOwnerSlot - 1].totalDmg += rounded;
    }

    // Throttled damage numbers so VFX queue prioritizes beams/explosions/chains
    if (this.dmgVfxThisTick < MAX_DMG_VFX_PER_TICK && (isUlt || e.isBoss || finalDmg >= 160)) {
      this.dmgVfxThisTick++;
      this.vfxQueue.push({
        k: 'dmg',
        x: e.gx,
        z: e.gz,
        val: rounded,
        kind,
      });
    }
  }

  private checkBossShieldBreak(e: SimEnemy): void {
    if (!e.isBoss) return;
    if (e.dualShieldActive) {
      if (e.shieldPhys <= 0 && e.shieldMagic <= 0) {
        e.dualShieldActive = false;
        e.shieldTimer = 0;
        e.stunTimer = Math.max(e.stunTimer, 3.0);
        e.hp -= e.maxHp * 0.08;
        this.broadcastBossSkill(e, 'VỠ KHIÊN SONG HỆ!', 'Boss choáng 3.0s & mất 8% HP!', 'break', 3.4);
      }
    } else if (e.shieldTimer > 0 && e.shieldPhys <= 0 && e.shieldMagic <= 0) {
      e.shieldTimer = 0;
      e.stunTimer = Math.max(e.stunTimer, 2.5);
      e.hp -= e.maxHp * (e.bossNum === 1 ? 0.1 : 0.08);
      this.broadcastBossSkill(e, 'VỠ KHIÊN!', 'Boss choáng 2.5s & mất máu lớn!', 'break', 3.0);
    }
  }

  private syncBarracksUnits(tower: SimTower): void {
    const stats = TOWER_DEFS.barracks.levels[tower.level];
    const count = stats.unitCount ?? 2;
    const isFortress = this.hasSynergy(tower.slotIdx, 1 << 2);
    const ownerTech = this.players[tower.owner - 1].tech;
    const ocMelee = getOverclockMeleeMult(tower.overclock);
    const maxHp = Math.round(
      (stats.unitHp ?? 200) *
        (isFortress ? 1.25 : 1.0) *
        getTechMeleeHpMult(ownerTech.melee) *
        ocMelee,
    );
    const armor =
      (stats.unitArmor ?? 28) +
      (isFortress ? 15 : 0) +
      getTechMeleeArmorBonus(ownerTech.melee);
    const dmg =
      (stats.unitDmg ?? 16) *
      getTechPhysDmgMult(ownerTech.phys) *
      ocMelee;
    const aps =
      (stats.unitAps ?? 1.0) *
      getOverclockApsMult(tower.overclock) *
      (tower.mod === 'rapid' ? 1.22 : 1.0);
    const kind: 0 | 1 = stats.unitKind === 'goat' ? 1 : 0;

    const existing = this.meleeUnits.filter((u) => u.slotIdx === tower.slotIdx);
    while (existing.length > count) {
      const rem = existing.pop()!;
      this.meleeUnits = this.meleeUnits.filter((u) => u.id !== rem.id);
    }

    for (let i = 0; i < count; i++) {
      const offGx = (i - (count - 1) / 2) * 0.45;
      const offGz = (i % 2 === 0 ? -1 : 1) * 0.22;
      if (existing[i]) {
        const u = existing[i];
        u.unitKind = kind;
        u.homeOffsetGx = offGx;
        u.homeOffsetGz = offGz;
        u.maxHp = maxHp;
        u.hp = Math.min(maxHp, Math.max(u.hp, maxHp * 0.8));
        u.armor = armor;
        u.dmg = dmg;
        u.aps = aps;
        u.blockMax = stats.unitBlock ?? 1;
      } else {
        this.meleeUnits.push({
          id: this.nextId++,
          slotIdx: tower.slotIdx,
          owner: tower.owner,
          unitKind: kind,
          gx: tower.rallyGx + offGx,
          gz: tower.rallyGz + offGz,
          homeOffsetGx: offGx,
          homeOffsetGz: offGz,
          hp: maxHp,
          maxHp,
          armor,
          dmg,
          aps,
          blockMax: stats.unitBlock ?? 1,
          attackCd: 0.2,
          hitCount: 0,
          respawnTimer: 0,
          oocTimer: 0,
          stunTimer: 0,
          immuneCd: 0,
          engagedIds: [],
        });
      }
    }
  }

  private killMeleeUnit(u: SimMeleeUnit): void {
    u.hp = 0;
    const t = this.towers.get(u.slotIdx);
    let resp = t ? (TOWER_DEFS.barracks.levels[t.level].respawnSec ?? 8.0) : 8.0;
    if (t) {
      resp *= getTechMeleeRespawnMult(this.players[t.owner - 1].tech.melee);
      if (t.mod === 'rapid') resp *= 0.85;
      const slot = BUILD_SLOTS[t.slotIdx];
      let bestCut = 0;
      for (const f of this.towers.values()) {
        if (f.type !== 'farm') continue;
        const fStats = TOWER_DEFS.farm.levels[f.level];
        const fRad = fStats.healRadius ?? 5.2;
        if (fStats.respawnCut && gridDistSq(slot.gx, slot.gz, BUILD_SLOTS[f.slotIdx].gx, BUILD_SLOTS[f.slotIdx].gz) <= fRad * fRad) {
          bestCut = Math.max(bestCut, fStats.respawnCut);
        }
      }
      if (bestCut > 0) resp *= 1 - bestCut;
    }
    u.respawnTimer = Math.max(1.2, resp);
    for (const eid of u.engagedIds) {
      const e = this.enemyById.get(eid);
      if (e && e.engagedById === u.id) e.engagedById = null;
    }
    u.engagedIds = [];
  }

  private updateMeleeUnits(dt: number): void {
    const aegisSources: SimMeleeUnit[] = [];
    for (const u of this.meleeUnits) {
      if (u.respawnTimer > 0 || u.hp <= 0) continue;
      const t = this.towers.get(u.slotIdx);
      if (t && t.type === 'barracks' && (t.level === '5A' || t.level === '6A')) aegisSources.push(u);
    }

    for (const u of this.meleeUnits) {
      const t = this.towers.get(u.slotIdx);
      if (!t) continue;
      if (u.immuneCd > 0) u.immuneCd -= dt;

      if (u.respawnTimer > 0) {
        u.respawnTimer -= dt;
        if (u.respawnTimer <= 0) {
          u.respawnTimer = 0;
          u.hp = u.maxHp;
          u.gx = t.rallyGx + u.homeOffsetGx;
          u.gz = t.rallyGz + u.homeOffsetGz;
        }
        continue;
      }

      if (aegisSources.length > 0 && u.hp < u.maxHp) {
        for (const aegis of aegisSources) {
          if (gridDistSq(u.gx, u.gz, aegis.gx, aegis.gz) <= 10.24) {
            u.hp = Math.min(u.maxHp, u.hp + 18 * dt);
            break;
          }
        }
      }

      if (u.stunTimer > 0) {
        u.stunTimer -= dt;
        continue;
      }

      // Filter engagedIds without array closure churn
      let writeIdx = 0;
      for (let k = 0; k < u.engagedIds.length; k++) {
        const eid = u.engagedIds[k];
        const e = this.enemyById.get(eid);
        if (e && e.hp > 0 && e.engagedById === u.id) {
          u.engagedIds[writeIdx++] = eid;
        }
      }
      u.engagedIds.length = writeIdx;

      if (u.engagedIds.length < u.blockMax) {
        for (const e of this.enemies) {
          if (e.hp <= 0 || e.engagedById !== null || e.ramTimer > 0) continue;
          if (gridDistSq(e.gx, e.gz, t.rallyGx, t.rallyGz) <= 3.61) {
            e.engagedById = u.id;
            u.engagedIds.push(e.id);
            if (u.engagedIds.length >= u.blockMax) break;
          }
        }
      }

      if (u.engagedIds.length > 0) {
        const target = this.enemyById.get(u.engagedIds[0]);
        if (target) {
          const tx = target.gx - 0.35;
          const tz = target.gz;
          u.gx += (tx - u.gx) * Math.min(1, dt * 8);
          u.gz += (tz - u.gz) * Math.min(1, dt * 8);
          u.attackCd -= dt;
          if (u.attackCd <= 0) {
            u.attackCd = 1 / u.aps;
            u.hitCount++;
            const ownerTech = this.players[t.owner - 1].tech;
            const hitRaw = applyCrit(u.dmg, getTechPhysCritChance(ownerTech.phys), this.rng()).dmg;
            this.dealDamage(target, hitRaw, 'phys', u.slotIdx, false);
            this.vfxQueue.push({
              k: 'slash',
              x: target.gx,
              z: target.gz,
              color: u.unitKind === 1 ? 0x38bdf8 : 0xfacc15,
              r: u.unitKind === 1 ? 1.4 : 1.25,
            });
            this.vfxQueue.push({ k: 'sfx', kind: 'melee_slash' });

            // Buffalo 5A/6A Ground Slam every 4th strike
            if ((t.level === '5A' || t.level === '6A') && u.hitCount % 4 === 0) {
              const slamDmg = (t.level === '6A' ? 190 : 130) * getOverclockMeleeMult(t.overclock);
              const slamRad = t.level === '6A' ? 2.2 : 1.9;
              const slamRadSq = slamRad * slamRad;
              this.vfxQueue.push({ k: 'boom', x: u.gx, z: u.gz, r: slamRad, color: 0x10b981 });
              for (const other of this.enemies) {
                if (other.hp > 0 && gridDistSq(other.gx, other.gz, u.gx, u.gz) <= slamRadSq) {
                  this.dealDamage(other, slamDmg, 'phys', u.slotIdx, false);
                }
              }
            }

            // Goat spear true damage + 5B/6B armor shred & lifesteal
            if (u.unitKind === 1 && target.hp > 0) {
              const pct = t.level === '6B' ? 0.08 : t.level === '5B' ? 0.07 : t.level === '4B' ? 0.065 : 0.05;
              const cap = t.level === '6B' ? 200 : t.level === '5B' ? 135 : t.level === '4B' ? 90 : 55;
              const trueBonus = Math.min(cap, target.hp * pct);
              this.dealDamage(target, trueBonus, 'true', u.slotIdx, false);
              if (t.level === '5B' || t.level === '6B') {
                target.armorShredPct = Math.max(target.armorShredPct, t.level === '6B' ? 0.35 : 0.25);
                target.armorShredTimer = Math.max(target.armorShredTimer, 3.5);
                u.hp = Math.min(u.maxHp, u.hp + hitRaw * (t.level === '6B' ? 0.16 : 0.12));
              }
            }
          }
        }
      } else {
        const tx = t.rallyGx + u.homeOffsetGx;
        const tz = t.rallyGz + u.homeOffsetGz;
        const dist = Math.hypot(tx - u.gx, tz - u.gz);
        if (dist > 0.05) {
          const step = Math.min(dist, 4.2 * dt);
          u.gx += ((tx - u.gx) / dist) * step;
          u.gz += ((tz - u.gz) / dist) * step;
        }
        if (u.oocTimer > 0) u.oocTimer -= dt;
        else if (u.hp < u.maxHp) {
          u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.05 * dt);
        }
      }
    }
  }

  private cleanupDeadEnemies(): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp > 0) continue;

      if (e.progress < 1) {
        this.totalKills++;
        if (e.burnSourceSlot >= 0) {
          const bt = this.towers.get(e.burnSourceSlot);
          if (bt) this.players[bt.owner - 1].kills++;
        } else {
          this.players[0].kills++;
        }

        // Elephant 3A–6A Ult CD reduction on kill
        for (const t of this.towers.values()) {
          if (t.type === 'elephant' && t.level.endsWith('A')) {
            const rad = TOWER_DEFS.elephant.levels[t.level].range ?? 5.0;
            const slot = BUILD_SLOTS[t.slotIdx];
            if (gridDistSq(e.gx, e.gz, slot.gx, slot.gz) <= rad * rad) {
              const cut = t.level === '6A' ? 1.1 : t.level === '5A' ? 0.85 : t.level === '4A' ? 0.65 : 0.5;
              this.players[0].ultCd1 = Math.max(0, this.players[0].ultCd1 - cut);
              this.players[0].ultCd2 = Math.max(0, this.players[0].ultCd2 - cut);
              this.players[1].ultCd1 = Math.max(0, this.players[1].ultCd1 - cut);
            }
          }
        }

        // Farm 5A (+10%) / 6A (+12%) Golden Harvest kill bounty aura
        let bountyMult = 1.0;
        for (const t of this.towers.values()) {
          if (t.type === 'farm' && (t.level === '5A' || t.level === '6A')) {
            const rad = t.level === '6A' ? 6.2 : 5.5;
            const slot = BUILD_SLOTS[t.slotIdx];
            if (gridDistSq(e.gx, e.gz, slot.gx, slot.gz) <= rad * rad) {
              bountyMult = Math.max(bountyMult, t.level === '6A' ? 1.12 : 1.1);
            }
          }
        }

        if (e.isBoss) {
          const reward = Math.round((ENEMY_DEFS[e.typeIdx]?.bossRewardPerPlayer ?? 0) * bountyMult);
          if (reward > 0) {
            if (this.isSolo) this.players[0].gold += reward;
            else {
              this.players[0].gold += reward;
              this.players[1].gold += reward;
            }
          }
          this.vfxQueue.push({ k: 'boom', x: e.gx, z: e.gz, r: 4.0, color: 0xfacc15 });
          this.vfxQueue.push({ k: 'scorch', x: e.gx, z: e.gz, r: 3.0 });
        } else if (e.gold > 0) {
          const totalGold = Math.round(e.gold * bountyMult);
          if (this.isSolo) {
            this.players[0].gold += totalGold;
          } else {
            const half = Math.floor(totalGold / 2);
            const rem = totalGold - half * 2;
            this.players[0].gold += half + (this.goldSplitFlip ? rem : 0);
            this.players[1].gold += half + (this.goldSplitFlip ? 0 : rem);
            this.goldSplitFlip = !this.goldSplitFlip;
          }
          this.vfxQueue.push({ k: 'sfx', kind: 'enemy_pop' });
        }
      }

      if (e.engagedById !== null) {
        for (let m = 0; m < this.meleeUnits.length; m++) {
          const u = this.meleeUnits[m];
          if (u.id === e.engagedById) {
            const idx = u.engagedIds.indexOf(e.id);
            if (idx >= 0) u.engagedIds.splice(idx, 1);
            break;
          }
        }
      }
      this.enemyById.delete(e.id);
      // Swap-and-pop removal for O(1) cleanup!
      const last = this.enemies.length - 1;
      if (i !== last) this.enemies[i] = this.enemies[last];
      this.enemies.pop();
    }
  }

  private pickTarget(slot: { gx: number; gz: number }, range: number, mode: TargetMode): SimEnemy | null {
    const rSq = range * range;
    let best: SimEnemy | null = null;
    let bestScore = -Infinity;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.hp <= 0) continue;
      const dSq = gridDistSq(e.gx, e.gz, slot.gx, slot.gz);
      if (dSq > rSq) continue;
      let score = e.progress;
      if (mode === 'high_hp') score = e.hp;
      else if (mode === 'strong') score = (e.isBoss ? 1e8 : e.isElite ? 1e5 : 0) + e.maxHp;
      else if (mode === 'closest') score = -dSq;
      if (score > bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  private recomputeSynergies(): void {
    const lite = Array.from(this.towers.values()).map((t) => ({
      slotIdx: t.slotIdx,
      owner: t.owner,
      type: t.type,
    }));
    this.synergies = computeSynergyLinks(lite, this.isSolo);
    this.synergyMaskBySlot.clear();
    for (const l of this.synergies) {
      const bit = l.id === 'shatter' ? 1 : l.id === 'conductive' ? 2 : l.id === 'fortress' ? 4 : 8;
      this.synergyMaskBySlot.set(l.slotA, (this.synergyMaskBySlot.get(l.slotA) ?? 0) | bit);
      this.synergyMaskBySlot.set(l.slotB, (this.synergyMaskBySlot.get(l.slotB) ?? 0) | bit);
    }
    for (const t of this.towers.values()) {
      if (t.type === 'barracks') this.syncBarracksUnits(t);
    }
  }

  private buildMvpSummary(): MatchSummaryPlayer[] {
    const active = this.isSolo ? [this.players[0]] : [this.players[0], this.players[1]];
    const topDmg = Math.max(...active.map((p) => p.totalDmg));
    const topSent = Math.max(...active.map((p) => p.goldSent));
    const topSpent = Math.max(...active.map((p) => p.goldSpent));
    return active.map((p) => {
      const titles: string[] = [];
      if (topDmg > 0 && p.totalDmg === topDmg) titles.push('Vua Sát Thương');
      if (!this.isSolo && topSent >= 100 && p.goldSent === topSent) titles.push('Mạnh Thường Quân');
      if (topSpent > 0 && p.goldSpent === topSpent && titles.length === 0) titles.push('Nhà Đầu Tư');
      if (titles.length === 0) titles.push('Chiến Binh Rừng Xanh');
      return {
        slot: p.slot,
        name: p.name,
        totalDmg: p.totalDmg,
        kills: p.kills,
        goldSpent: p.goldSpent,
        goldSent: p.goldSent,
        titles,
      };
    });
  }

  public getTowersSyncPacket(): ServerMessage {
    const arr: TowerNetState[] = [];
    for (const t of this.towers.values()) {
      arr.push({
        slotIdx: t.slotIdx,
        owner: t.owner,
        type: t.type,
        level: t.level,
        overclock: t.overclock,
        mod: t.mod,
        invested: t.invested,
        totalDmg: t.totalDmg,
        targetMode: t.targetMode,
        rallyGx: t.rallyGx,
        rallyGz: t.rallyGz,
        lastTargetX: t.lastTargetX,
        lastTargetZ: t.lastTargetZ,
      });
    }
    return {
      type: 'towers_sync',
      towers: arr,
      synergies: this.synergies,
    };
  }

  private flushTowersSync(): void {
    this.emit.send(this.getTowersSyncPacket());
  }

  private flushVfx(): void {
    if (this.vfxQueue.length === 0) return;
    this.emit.send({ type: 'vfx_event', events: this.vfxQueue.splice(0, 75) });
  }

  public emitSnap(): void {
    const enemies: EnemyTuple[] = new Array(this.enemies.length);
    let bossEnemy: SimEnemy | null = null;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      let mask = 0;
      if (e.slowTimer > 0) mask |= STATUS_SLOW;
      if (e.freezeTimer > 0) mask |= STATUS_FREEZE;
      if (e.burnTimer > 0) mask |= STATUS_BURN;
      if (e.armorShredTimer > 0) mask |= STATUS_ARMOR_SHRED;
      if (e.mrShredTimer > 0) mask |= STATUS_MR_SHRED;
      if (e.spicyTimer > 0) mask |= STATUS_SPICY;
      if (e.blindTimer > 0) mask |= STATUS_BLIND;
      if (e.paralyzeTimer > 0) mask |= STATUS_PARALYZE;
      if (e.lionBuffTimer > 0) mask |= STATUS_LION_BUFF;
      if (e.stunTimer > 0) mask |= STATUS_STUN;
      if (e.ramTimer > 0) mask |= STATUS_RAM;
      enemies[i] = [
        e.id,
        e.typeIdx,
        e.lane,
        Math.round(e.progress * 10000),
        Math.max(0, Math.round(e.hp)),
        Math.round(e.shieldPhys),
        Math.round(e.shieldMagic),
        mask,
      ];
      if (!bossEnemy && e.isBoss && e.hp > 0) bossEnemy = e;
    }

    const melee: MeleeTuple[] = new Array(this.meleeUnits.length);
    for (let i = 0; i < this.meleeUnits.length; i++) {
      const u = this.meleeUnits[i];
      let mask = 0;
      if (u.respawnTimer > 0) mask |= 1;
      if (u.engagedIds.length > 0) mask |= 2;
      if (u.immuneCd <= 0) {
        const t = this.towers.get(u.slotIdx);
        if (t && t.type === 'barracks' && t.level.endsWith('A') && getTowerTier(t.level) >= 3) {
          mask |= 4;
        }
      }
      melee[i] = [
        u.id,
        u.slotIdx,
        u.owner,
        u.unitKind,
        Math.round(u.gx * 100),
        Math.round(u.gz * 100),
        Math.max(0, Math.round(u.hp)),
        u.maxHp,
        Math.round(u.respawnTimer * 10),
        mask,
      ];
    }

    const puddles: PuddleTuple[] = this.puddles.map((p) => [
      p.id,
      Math.round(p.gx * 100),
      Math.round(p.gz * 100),
      Math.round(p.radius * 10),
      p.kind,
      Math.round(p.timeLeft * 10),
    ]);

    const locks: TowerLockTuple[] = [];
    for (const t of this.towers.values()) {
      if (t.lockReason !== null && t.lockTimer > 0) {
        locks.push([t.slotIdx, t.lockReason, Math.round(t.lockTimer * 10)]);
      }
    }

    let boss: BossBarState | null = null;
    if (bossEnemy) {
      const def = ENEMY_DEFS[bossEnemy.typeIdx];
      const pct = (bossEnemy.hp / bossEnemy.maxHp) * 100;
      const phaseLabel = pct > 66 ? 'Phase 1' : pct > 33 ? 'Phase 2' : 'Phase 3';
      boss = {
        id: bossEnemy.id,
        typeIdx: bossEnemy.typeIdx,
        name: def?.name ?? 'BOSS',
        hp: Math.round(bossEnemy.hp),
        maxHp: bossEnemy.maxHp,
        shieldPhys: Math.round(bossEnemy.shieldPhys),
        shieldPhysMax: bossEnemy.shieldPhysMax,
        shieldMagic: Math.round(bossEnemy.shieldMagic),
        shieldMagicMax: bossEnemy.shieldMagicMax,
        phaseLabel,
        warningText: this.lastBossWarning || undefined,
      };
    }

    this.emit.send({
      type: 'snap',
      t: Math.round(this.simTime * 10) / 10,
      phase: this.phase,
      isSolo: this.isSolo,
      wave: this.wave,
      prepLeft: Math.max(0, Math.round(this.prepLeft * 10) / 10),
      speed: this.speed,
      gateHp: this.gateHp,
      maxGateHp: this.maxGateHp,
      gateShields: this.gateShields,
      maxGateShields: this.maxGateShields,
      gateRepairCount: this.gateRepairCount,
      endlessMode: this.endlessMode,
      bounty: this.activeBounty ? { ...this.activeBounty } : null,
      players: this.players.map((p) => ({
        ...p,
        tech: { ...p.tech },
        ultCd1: Math.round(p.ultCd1 * 10) / 10,
        ultCd2: Math.round(p.ultCd2 * 10) / 10,
      })),
      enemies,
      melee,
      puddles,
      locks,
      boss,
      syncWin: this.syncWin
        ? { ...this.syncWin, timeLeft: Math.round(this.syncWin.timeLeft * 10) / 10 }
        : null,
    });
  }

  public getStats() {
    return {
      enemies: this.enemies.length,
      towers: this.towers.size,
      melee: this.meleeUnits.length,
      synergies: this.synergies.length,
    };
  }

  // Read-only test accessors
  public getTowers(): ReadonlyMap<number, SimTower> {
    return this.towers;
  }
  public getEnemies(): readonly SimEnemy[] {
    return this.enemies;
  }
  public getMeleeUnits(): readonly SimMeleeUnit[] {
    return this.meleeUnits;
  }
  public getSynergies(): readonly SynergyLink[] {
    return this.synergies;
  }
  public getPuddles(): readonly SimPuddle[] {
    return this.puddles;
  }
}
