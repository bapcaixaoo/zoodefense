import {
  BUILD_SLOTS,
  ENEMY_DEFS,
  LANE_LENGTH_A,
  LANE_LENGTH_B,
  MAX_FARMS_PER_PLAYER,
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
  TOTAL_WAVES,
  ULT_BASE_DMG,
  ULT_COOLDOWN_COOP,
  ULT_COOLDOWN_SOLO,
  ULT_RADIUS,
  WAVE_DEFS,
  calcEffectiveAPS,
  calcMagicDamage,
  calcPhysicalDamage,
  computeSynergyLinks,
  getEarlyCallBonus,
  getScaledBossShield,
  getScaledEnemyMaxHp,
  getSlotDefaultRally,
  gridDist,
  isValidRallyPoint,
  sampleLaneGrid,
  type BossBarState,
  type EnemyTuple,
  type MeleeTuple,
  type PlayerInfo,
  type PuddleTuple,
  type RoomPhase,
  type ServerMessage,
  type SyncWindowState,
  type SynergyLink,
  type TargetMode,
  type TowerLevel,
  type TowerLockTuple,
  type TowerNetState,
  type TowerType,
  type UltKind,
  type VfxEventItem,
} from '@zoo/shared';

interface SimEnemy {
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
  bossNum?: 1 | 2 | 3 | 4;
  hitCount: number;
  // Shields
  shieldPhys: number;
  shieldPhysMax: number;
  shieldMagic: number;
  shieldMagicMax: number;
  shieldTimer: number;
  dualShieldActive: boolean;
  // Status timers
  slowPct: number;
  slowTimer: number;
  freezeTimer: number;
  freezeStacks: number;
  freezeVulnTimer: number;
  burnDps: number;
  burnTimer: number;
  burnSourceSlot: number;
  armorShredPct: number;
  armorShredTimer: number;
  mrShredPct: number;
  mrShredTimer: number;
  spicyTimer: number;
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

interface SimTower {
  slotIdx: number;
  owner: 1 | 2;
  type: TowerType;
  level: TowerLevel;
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
  lastTargetX?: number;
  lastTargetZ?: number;
  lockReason: 0 | 1 | 2 | null; // 0=net, 1=freeze, 2=smoke
  lockTimer: number;
}

interface SimMeleeUnit {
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
  respawnTimer: number;
  oocTimer: number;
  stunTimer: number;
  immuneCd: number; // Buffalo 3A boss knockback/stun immunity 1/12s
  engagedIds: number[];
}

interface SimPuddle {
  id: number;
  gx: number;
  gz: number;
  radius: number;
  kind: 0 | 1 | 2; // 0=honey, 1=spicy, 2=cake
  slowPct: number;
  dmgReduce: number;
  burnDps: number;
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

export class Simulation {
  public phase: RoomPhase = 'lobby';
  public isSolo = false;
  public wave = 0;
  public prepLeft = 12;
  public speed: 1 | 2 = 1;
  public gateHp = 20;
  public maxGateHp = 20;
  public simTime = 0;
  public totalKills = 0;
  public startedAt = 0;

  public players: [PlayerInfo, PlayerInfo];
  private enemies: SimEnemy[] = [];
  private towers = new Map<number, SimTower>();
  private synergies: SynergyLink[] = [];
  private meleeUnits: SimMeleeUnit[] = [];
  private puddles: SimPuddle[] = [];
  private pendingSpawns: PendingSpawn[] = [];
  private vfxQueue: VfxEventItem[] = [];
  private syncWin: SyncWindowState | null = null;
  private towersDirty = true;
  private nextId = 1;
  private goldSplitFlip = false;
  private lastBossWarning = '';
  private lastBossWarnTimer = 0;
  private emit: SimEmitCallbacks;

  constructor(emit: SimEmitCallbacks) {
    this.emit = emit;
    this.players = [
      { slot: 1, name: 'Đội Trưởng 1', connected: false, readyWave: false, gold: 250, ultCd1: 0, ultCd2: 0 },
      { slot: 2, name: 'Đội Trưởng 2', connected: false, readyWave: false, gold: 250, ultCd1: 0, ultCd2: 0 },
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
    this.simTime = 0;
    this.totalKills = 0;
    this.startedAt = Date.now();
    this.enemies = [];
    this.towers.clear();
    this.synergies = [];
    this.meleeUnits = [];
    this.puddles = [];
    this.pendingSpawns = [];
    this.vfxQueue = [];
    this.syncWin = null;
    this.towersDirty = true;
    this.lastBossWarning = '';
    this.lastBossWarnTimer = 0;

    if (isSolo) {
      this.players[0].gold = 360;
      this.players[0].ultCd1 = 0;
      this.players[0].ultCd2 = 0;
      this.players[0].readyWave = false;
      this.players[1].gold = 0;
      this.players[1].readyWave = false;
    } else {
      this.players[0].gold = 250;
      this.players[0].ultCd1 = 0;
      this.players[0].ultCd2 = 0;
      this.players[0].readyWave = false;
      this.players[1].gold = 250;
      this.players[1].ultCd1 = 0;
      this.players[1].ultCd2 = 0;
      this.players[1].readyWave = false;
    }

    this.flushTowersSync();
    this.emitSnap();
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
      this.vfxQueue.push({ k: 'gold', x: 10.5, z: 7.5, val: bonus, sub: 'early' });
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
    const defRally = getSlotDefaultRally(slotIdx);
    const tower: SimTower = {
      slotIdx,
      owner: playerSlot,
      type: towerType,
      level: '1',
      invested: def.cost,
      totalDmg: 0,
      targetMode: 'first',
      rallyGx: defRally.gx,
      rallyGz: defRally.gz,
      attackCd: 0.15,
      shotCount: 0,
      lastTargetId: null,
      rampStacks: 0,
      incomeTimer: def.levels['1'].incomeInterval ?? 10,
      waveTimer: 1.5,
      lockReason: null,
      lockTimer: 0,
    };
    this.towers.set(slotIdx, tower);
    this.recomputeSynergies();
    if (towerType === 'barracks') {
      this.syncBarracksUnits(tower);
    }
    this.vfxQueue.push({ k: 'levelup', x: slot.gx, z: slot.gz, kind: 'build' });
    this.flushTowersSync();
    return null;
  }

  public upgradeTower(
    playerSlot: 1 | 2,
    slotIdx: number,
    targetLevel: '2' | '3A' | '3B',
  ): string | null {
    const tower = this.towers.get(slotIdx);
    if (!tower) return 'Không tìm thấy tháp.';
    if (!this.isSolo && tower.owner !== playerSlot) {
      return 'Chỉ chủ sở hữu mới được nâng cấp tháp này.';
    }
    if (targetLevel === '2' && tower.level !== '1') return 'Tháp không ở Cấp 1.';
    if ((targetLevel === '3A' || targetLevel === '3B') && tower.level !== '2') {
      return 'Cần nâng lên Cấp 2 trước khi chọn nhánh 3A/3B.';
    }
    const def = TOWER_DEFS[tower.type];
    const stats = def.levels[targetLevel];
    const p = this.players[playerSlot - 1];
    if (p.gold < stats.upgradeCost) return `Không đủ Vàng (cần ${stats.upgradeCost}G).`;

    p.gold -= stats.upgradeCost;
    tower.level = targetLevel;
    tower.invested += stats.upgradeCost;
    this.recomputeSynergies();
    if (tower.type === 'barracks') {
      this.syncBarracksUnits(tower);
    }
    const slot = BUILD_SLOTS[slotIdx];
    this.vfxQueue.push({ k: 'levelup', x: slot.gx, z: slot.gz, kind: targetLevel });
    this.flushTowersSync();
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
    // Remove melee units of this barracks
    for (const u of this.meleeUnits) {
      if (u.slotIdx === slotIdx) {
        for (const eid of u.engagedIds) {
          const e = this.enemies.find((x) => x.id === eid);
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
    // Release old engagement so warriors sprint cleanly to new rally point
    for (const u of this.meleeUnits) {
      if (u.slotIdx !== slotIdx) continue;
      for (const eid of u.engagedIds) {
        const e = this.enemies.find((x) => x.id === eid);
        if (e && e.engagedById === u.id) e.engagedById = null;
      }
      u.engagedIds = [];
    }
    this.recomputeSynergies();
    this.syncBarracksUnits(tower);
    this.towersDirty = true;
    this.flushTowersSync();
    return null;
  }

  public setTargetMode(playerSlot: 1 | 2, slotIdx: number, mode: TargetMode): string | null {
    const tower = this.towers.get(slotIdx);
    if (!tower) return 'Không tìm thấy tháp.';
    if (!this.isSolo && tower.owner !== playerSlot) return 'Chỉ chủ sở hữu mới đổi ưu tiên.';
    tower.targetMode = mode;
    this.towersDirty = true;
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
    to.gold += amt;
    this.vfxQueue.push({
      k: 'gold',
      x: 10.5,
      z: 7.5,
      val: amt,
      sub: `transfer_${fromSlot}_${to.slot}`,
    });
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
    const cd = this.isSolo ? ULT_COOLDOWN_SOLO : ULT_COOLDOWN_COOP;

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

    // Clamp target within map
    const tx = Math.max(0.5, Math.min(21.5, gx));
    const tz = Math.max(0.5, Math.min(15.5, gz));

    // Apply primary ultimate effect
    this.applyUltimateEffect(kind, tx, tz, 1.0);
    this.vfxQueue.push({ k: 'ult', x: tx, z: tz, r: ULT_RADIUS, kind });

    // Check Sync Window
    if (
      this.syncWin &&
      this.syncWin.timeLeft > 0 &&
      this.syncWin.ultKind !== kind &&
      (this.isSolo || this.syncWin.byPlayer !== playerSlot) &&
      Math.hypot(tx - this.syncWin.gx, tz - this.syncWin.gz) <= SYNC_ULT_RADIUS
    ) {
      const sx = (tx + this.syncWin.gx) * 0.5;
      const sz = (tz + this.syncWin.gz) * 0.5;
      this.triggerSyncUltimate(sx, sz);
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

  private applyUltimateEffect(kind: UltKind, tx: number, tz: number, mult: number): void {
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (gridDist({ gx: e.gx, gz: e.gz }, { gx: tx, gz: tz }) > ULT_RADIUS) continue;

      if (kind === 'carrot_rain') {
        if (e.isBoss && e.shieldMagic > 0) {
          const strip = e.shieldMagicMax * 0.4;
          e.shieldMagic = Math.max(0, e.shieldMagic - strip);
          this.checkBossShieldBreak(e);
        }
        this.dealDamage(e, ULT_BASE_DMG * mult, 'phys', -1, true);
        if (!e.isBoss) e.stunTimer = Math.max(e.stunTimer, 1.5);
      } else {
        if (e.isBoss && e.shieldPhys > 0) {
          const strip = e.shieldPhysMax * 0.4;
          e.shieldPhys = Math.max(0, e.shieldPhys - strip);
          this.checkBossShieldBreak(e);
        }
        this.dealDamage(e, ULT_BASE_DMG * mult, 'magic', -1, true);
        if (!e.isBoss) e.freezeTimer = Math.max(e.freezeTimer, 2.5);
      }
    }
  }

  private triggerSyncUltimate(sx: number, sz: number): void {
    // +50% hybrid bonus damage (both STVL & STPT)
    const bonusHalf = (ULT_BASE_DMG * SYNC_BONUS_MULT) * 0.5;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (gridDist({ gx: e.gx, gz: e.gz }, { gx: sx, gz: sz }) > ULT_RADIUS + 1.2) continue;
      this.dealDamage(e, bonusHalf, 'phys', -1, true);
      this.dealDamage(e, bonusHalf, 'magic', -1, true);
    }

    // Cleanse all locked/frozen/smoked towers immediately
    for (const t of this.towers.values()) {
      t.lockReason = null;
      t.lockTimer = 0;
    }

    // Heal all living melee warriors to 100% HP
    for (const u of this.meleeUnits) {
      if (u.respawnTimer <= 0 && u.hp > 0) {
        u.hp = u.maxHp;
        this.vfxQueue.push({ k: 'heal', x: u.gx, z: u.gz, val: u.maxHp });
      }
    }

    this.vfxQueue.push({ k: 'sync_ult', x: sx, z: sz, r: ULT_RADIUS + 1.2 });
    this.emit.send({
      type: 'boss_skill',
      bossName: 'ĐẠI HỘI SỞ THÚ',
      skillName: 'SYNC ULTIMATE!',
      hint: '+50% ST hỗn hợp • Giải khóa mọi tháp • Hồi 100% HP Cận chiến!',
      kind: 'break',
      gx: sx,
      gz: sz,
      radius: ULT_RADIUS + 1.2,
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

    // Cooldowns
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
      // Still allow melee regen & tower lock decay
      this.updateMeleeUnits(dt);
      this.updateTowerLocks(dt);
      if (this.prepLeft <= 0) {
        this.beginWave(this.wave);
      }
      return;
    }

    if (this.phase === 'wave') {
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
        });
        return;
      }

      if (this.pendingSpawns.length === 0 && this.enemies.length === 0) {
        this.onWaveCleared();
      }
    }
  }

  private beginWave(waveNum: number): void {
    this.phase = 'wave';
    this.players[0].readyWave = false;
    this.players[1].readyWave = false;
    const def = WAVE_DEFS[waveNum - 1];
    if (!def) return;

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
  }

  private onWaveCleared(): void {
    const def = WAVE_DEFS[this.wave - 1];
    const clearBonus = def ? def.clearBonusPerPlayer : 50;

    if (this.isSolo) {
      this.players[0].gold += clearBonus;
    } else {
      this.players[0].gold += clearBonus;
      this.players[1].gold += clearBonus;
    }

    // Farm end-of-wave bonus
    for (const t of this.towers.values()) {
      if (t.type !== 'farm') continue;
      const stats = TOWER_DEFS.farm.levels[t.level];
      const bonus = stats.waveBonus ?? 0;
      this.players[t.owner - 1].gold += bonus;
      const slot = BUILD_SLOTS[t.slotIdx];
      this.vfxQueue.push({ k: 'gold', x: slot.gx, z: slot.gz, val: bonus });
      if (!this.isSolo && t.level === '3A') {
        const ally = this.players[t.owner === 1 ? 1 : 0];
        const div = Math.round(bonus * 0.25);
        ally.gold += div;
        this.vfxQueue.push({ k: 'gold', x: slot.gx, z: slot.gz, val: div, sub: 'div' });
      }
    }

    if (this.wave >= TOTAL_WAVES) {
      this.phase = 'won';
      this.emit.send({
        type: 'game_over',
        won: true,
        wave: this.wave,
        gateHp: this.gateHp,
        totalKills: this.totalKills,
        durationSec: Math.round((Date.now() - this.startedAt) / 1000),
      });
      return;
    }

    this.wave++;
    this.phase = 'prep';
    this.prepLeft = 12;
  }

  private spawnEnemy(typeIdx: number, lane: 0 | 1, progress = 0): SimEnemy {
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
      burnDps: 0,
      burnTimer: 0,
      burnSourceSlot: -1,
      armorShredPct: 0,
      armorShredTimer: 0,
      mrShredPct: 0,
      mrShredTimer: 0,
      spicyTimer: 0,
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
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if (gridDist({ gx: e.gx, gz: e.gz }, { gx: p.gx, gz: p.gz }) <= p.radius) {
          e.slowPct = Math.max(e.slowPct, p.slowPct);
          e.slowTimer = Math.max(e.slowTimer, 0.35);
          e.blindPct = Math.max(e.blindPct, p.dmgReduce);
          e.blindTimer = Math.max(e.blindTimer, 0.35);
          if (p.kind === 1) {
            e.spicyTimer = Math.max(e.spicyTimer, 0.45);
            if (p.burnDps > 0) {
              this.dealDamage(e, p.burnDps * dt, 'magic', p.ownerSlotIdx, false);
            }
          }
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;

      // Decay status timers
      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        if (e.slowTimer <= 0) e.slowPct = 0;
      }
      if (e.freezeTimer > 0) e.freezeTimer -= dt;
      if (e.freezeVulnTimer > 0) e.freezeVulnTimer -= dt;
      if (e.armorShredTimer > 0) {
        e.armorShredTimer -= dt;
        if (e.armorShredTimer <= 0) e.armorShredPct = 0;
      }
      if (e.mrShredTimer > 0) {
        e.mrShredTimer -= dt;
        if (e.mrShredTimer <= 0) e.mrShredPct = 0;
      }
      if (e.spicyTimer > 0) e.spicyTimer -= dt;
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

      // Lion Alpha roar (every 5s)
      if (e.typeIdx === 6) {
        e.lionCd -= dt;
        if (e.lionCd <= 0) {
          e.lionCd = 5.0;
          for (const ally of this.enemies) {
            if (ally.hp <= 0) continue;
            if (gridDist({ gx: ally.gx, gz: ally.gz }, { gx: e.gx, gz: e.gz }) <= 3.0) {
              ally.lionBuffTimer = 4.0;
              ally.hp = Math.min(ally.maxHp, ally.hp + ally.maxHp * 0.12);
            }
          }
          this.vfxQueue.push({ k: 'sonic', x: e.gx, z: e.gz, r: 3.0, color: 0xf59e0b });
        }
      }

      // Boss skills
      if (e.isBoss) {
        this.updateBossSkills(e, dt);
      }

      // Check if engaged by a living melee unit
      let blocker: SimMeleeUnit | undefined;
      if (e.engagedById !== null) {
        blocker = this.meleeUnits.find(
          (u) => u.id === e.engagedById && u.respawnTimer <= 0 && u.hp > 0,
        );
        if (!blocker) e.engagedById = null;
      }

      // Cannot move or act while stunned/frozen (boss only slows on freeze)
      const isImmobilized = e.stunTimer > 0 || (!e.isBoss && e.freezeTimer > 0);
      if (isImmobilized) continue;

      if (blocker && e.ramTimer <= 0) {
        // Melee duel!
        e.attackCd -= dt * (e.paralyzeTimer > 0 ? 0.75 : 1.0);
        if (e.attackCd <= 0) {
          e.attackCd = 1 / e.meleeAps;
          e.hitCount++;
          let raw = e.meleeDmg * (1 - e.blindPct);
          const taken = calcPhysicalDamage(raw, blocker.armor, 0);
          blocker.hp -= taken;
          blocker.oocTimer = 3.0;

          // Hog stun every 4 hits
          if (e.typeIdx === 4 && e.hitCount % 4 === 0 && blocker.immuneCd <= 0) {
            blocker.stunTimer = Math.max(blocker.stunTimer, 0.5);
          }

          // Buffalo 3A reflects 20% melee damage
          const bTower = this.towers.get(blocker.slotIdx);
          if (bTower && bTower.type === 'barracks' && bTower.level === '3A') {
            this.dealDamage(e, raw * 0.2, 'phys', bTower.slotIdx, false);
          }

          if (blocker.hp <= 0) {
            this.killMeleeUnit(blocker);
            e.engagedById = null;
          }
        }
        continue;
      }

      // Advance along lane
      const laneLen = e.lane === 0 ? LANE_LENGTH_A : LANE_LENGTH_B;
      let spdMult = 1 - Math.min(0.65, e.slowPct);
      if (e.lionBuffTimer > 0) spdMult *= 1.3;
      if (e.ramTimer > 0) spdMult *= 2.0;
      const moveDist = e.speed * spdMult * dt;
      e.progress += moveDist / laneLen;

      if (e.progress >= 1) {
        this.gateHp -= e.gateDmg;
        e.hp = 0;
        e.progress = 1;
        this.vfxQueue.push({ k: 'boom', x: 20, z: 8, r: 1.8, color: 0xef4444 });
        continue;
      }

      const pos = sampleLaneGrid(e.lane, e.progress);
      e.gx = pos.gx;
      e.gz = pos.gz;
    }
  }

  private updateBossSkills(e: SimEnemy, dt: number): void {
    const hpRatio = e.hp / e.maxHp;

    // Boss 1: Lâm Tặc Búa Tạ
    if (e.bossNum === 1) {
      if (hpRatio <= 0.6 && !e.triggeredFlags.has('b1_shield')) {
        e.triggeredFlags.add('b1_shield');
        const sh = getScaledBossShield(900, false, this.isSolo);
        e.shieldPhys = sh;
        e.shieldPhysMax = sh;
        e.shieldTimer = 12;
        this.broadcastBossSkill(e, 'KHIÊN GIÁP THÉP', 'Dồn STPT / Bão Tố Kỳ Lân phá Khiên!', 'shield_phys', 2.5);
      }
      e.bossSkillCd1 -= dt;
      if (e.bossSkillCd1 <= 0) {
        e.bossSkillCd1 = 10;
        this.knockbackNearbyMelee(e, 2.5, 2.0, 35, true);
        this.broadcastBossSkill(e, 'QUÉT CƯA HÚC VĂNG', 'Cận chiến bị choáng 2.0s!', 'sweep', 2.5);
      }
    }

    // Boss 2: Thợ Săn Bóng Đêm
    if (e.bossNum === 2) {
      for (const [flag, thr] of [['b2_s1', 0.7], ['b2_s2', 0.35]] as const) {
        if (hpRatio <= thr && !e.triggeredFlags.has(flag)) {
          e.triggeredFlags.add(flag);
          const sh = getScaledBossShield(1600, false, this.isSolo);
          e.shieldMagic = sh;
          e.shieldMagicMax = sh;
          e.shieldTimer = 14;
          this.broadcastBossSkill(e, 'MÀN PHÉP NGỤY TRANG', 'Dồn STVL / Mưa Cà Rốt phá Khiên Phép!', 'shield_magic', 2.5);
        }
      }
      if (hpRatio <= 0.5 && !e.triggeredFlags.has('b2_sum')) {
        e.triggeredFlags.add('b2_sum');
        for (let i = 0; i < 4; i++) this.spawnEnemy(0, e.lane, Math.max(0, e.progress - 0.02 - i * 0.01));
        for (let i = 0; i < 3; i++) this.spawnEnemy(1, e.lane, Math.max(0, e.progress - 0.01 - i * 0.012));
        this.broadcastBossSkill(e, 'CÒI TRIỆU HỒI', '4 Linh Cẩu + 3 Cáo Chớp xuất hiện!', 'summon', 2.5);
      }
      e.bossSkillCd1 -= dt;
      if (e.bossSkillCd1 <= 0) {
        e.bossSkillCd1 = 12;
        const targetTower = this.findHighestDpsTowerNear(e.gx, e.gz, 6.5);
        if (targetTower) {
          targetTower.lockReason = 0;
          targetTower.lockTimer = 5.0;
          const s = BUILD_SLOTS[targetTower.slotIdx];
          this.broadcastBossSkill(e, 'BẮN LƯỚI BẮT THÚ', `Khóa ${TOWER_DEFS[targetTower.type].shortName} 5s — Giải bằng Sync Ult!`, 'net', 1.6, s.gx, s.gz);
        }
      }
    }

    // Boss 3: Cỗ Máy Chặt Rừng MK-III
    if (e.bossNum === 3) {
      if (hpRatio <= 0.75 && !e.triggeredFlags.has('b3_p1')) {
        e.triggeredFlags.add('b3_p1');
        const sh = getScaledBossShield(2800, false, this.isSolo);
        e.shieldPhys = sh;
        e.shieldPhysMax = sh;
        e.shieldMagic = 0;
        e.shieldTimer = 15;
        this.broadcastBossSkill(e, 'PHASE 1: GIÁP LÒ HƠI', 'Khiên Giáp 2800 — Dồn STPT!', 'shield_phys', 3.0);
      }
      if (hpRatio <= 0.35 && !e.triggeredFlags.has('b3_p2')) {
        e.triggeredFlags.add('b3_p2');
        const sh = getScaledBossShield(2800, false, this.isSolo);
        e.shieldMagic = sh;
        e.shieldMagicMax = sh;
        e.shieldPhys = 0;
        e.shieldTimer = 15;
        this.broadcastBossSkill(e, 'PHASE 2: QUÁ NHIỆT TỪ TRƯỜNG', 'Khiên Phép 2800 — Dồn STVL!', 'shield_magic', 3.0);
      }
      e.bossSkillCd1 -= dt;
      if (e.bossSkillCd1 <= 0) {
        e.bossSkillCd1 = 14;
        e.ramTimer = 2.0;
        this.knockbackNearbyMelee(e, 2.8, 2.0, 60, true);
        // Smoke reduces tower range within 3.0 cells for 4s
        for (const t of this.towers.values()) {
          const s = BUILD_SLOTS[t.slotIdx];
          if (gridDist(s, { gx: e.gx, gz: e.gz }) <= 3.0 && t.lockReason === null) {
            t.lockReason = 2;
            t.lockTimer = 4.0;
          }
        }
        this.broadcastBossSkill(e, 'TRAIN RAM & KHÓI MÙ', 'Tăng tốc 2x! Chỉ Trâu 3A chặn được!', 'ram', 3.0);
      }
    }

    // Boss 4: Mecha Titan-X
    if (e.bossNum === 4) {
      for (const [flag, thr] of [['b4_d1', 0.7], ['b4_d2', 0.3]] as const) {
        if (hpRatio <= thr && !e.triggeredFlags.has(flag)) {
          e.triggeredFlags.add(flag);
          const sh = getScaledBossShield(2600, true, this.isSolo);
          e.shieldPhys = sh;
          e.shieldPhysMax = sh;
          e.shieldMagic = sh;
          e.shieldMagicMax = sh;
          e.dualShieldActive = true;
          e.shieldTimer = 22;
          this.broadcastBossSkill(e, 'KHIÊN SONG HỆ', 'Phá CẢ 2 Khiên Giáp + Phép! Dùng Sync Ultimate!', 'shield_dual', 3.2);
        }
      }
      if (hpRatio <= 0.5 && !e.triggeredFlags.has('b4_sum')) {
        e.triggeredFlags.add('b4_sum');
        for (let i = 0; i < 2; i++) {
          this.spawnEnemy(2, 0, Math.max(0, e.progress - 0.02 - i * 0.01));
          this.spawnEnemy(3, 1, Math.max(0, e.progress - 0.02 - i * 0.01));
          this.spawnEnemy(5, i === 0 ? 0 : 1, Math.max(0, e.progress - 0.01));
        }
        this.broadcastBossSkill(e, 'TRIỆU HỒI TINH NHUỆ', '2 Gấu Trắng + 2 Đại Bàng + 2 Hổ!', 'summon', 3.0);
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
        this.broadcastBossSkill(e, 'TIA ĐÓNG BĂNG DRONE', 'Đóng băng 2 tháp 6s — Giải bằng Sync Ult!', 'freeze', 3.0);
      }
      e.bossSkillCd2 -= dt;
      if (e.bossSkillCd2 <= 0) {
        e.bossSkillCd2 = 16;
        this.knockbackNearbyMelee(e, 3.2, 1.5, 110, false);
        this.broadcastBossSkill(e, 'CHẤN ĐỘNG TITAN', '110 ST lan & choáng cận chiến 1.5s!', 'quake', 3.2);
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
    for (const u of this.meleeUnits) {
      if (u.respawnTimer > 0 || u.hp <= 0) continue;
      if (gridDist({ gx: u.gx, gz: u.gz }, { gx: boss.gx, gz: boss.gz }) > radius) continue;
      const t = this.towers.get(u.slotIdx);
      const isBuff3A = t && t.type === 'barracks' && t.level === '3A';
      if (respectBuffaloImmunity && isBuff3A && u.immuneCd <= 0) {
        u.immuneCd = 12.0;
        if (boss.ramTimer > 0) boss.ramTimer = 0; // Buffalo 3A stops Train Ram!
        continue;
      }
      u.stunTimer = Math.max(u.stunTimer, stunSec);
      u.hp -= calcPhysicalDamage(rawDmg, u.armor, 0);
      u.oocTimer = 3.0;
      if (u.hp <= 0) this.killMeleeUnit(u);
    }
  }

  private findHighestDpsTowerNear(gx: number, gz: number, radius: number): SimTower | null {
    let best: SimTower | null = null;
    for (const t of this.towers.values()) {
      if (t.type === 'farm' || t.type === 'barracks') continue;
      const s = BUILD_SLOTS[t.slotIdx];
      if (gridDist(s, { gx, gz }) > radius) continue;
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

  private getTowerBuffs(t: SimTower): { haste: number; rangeMult: number; triumphAlly: boolean } {
    let haste = 0;
    let rangeMult = 1.0;
    let triumphAlly = false;
    const s = BUILD_SLOTS[t.slotIdx];
    for (const other of this.towers.values()) {
      if (other.type !== 'elephant' || other.slotIdx === t.slotIdx) continue;
      if (other.lockReason === 0 || other.lockReason === 1) continue;
      const os = BUILD_SLOTS[other.slotIdx];
      const stats = TOWER_DEFS.elephant.levels[other.level];
      if (gridDist(s, os) <= (stats.range ?? 3.5)) {
        const isAlly = this.isSolo ? other.type !== t.type : other.owner !== t.owner;
        haste = Math.max(haste, isAlly ? (stats.hasteAlly ?? 0.25) : (stats.hasteSelf ?? 0.15));
        rangeMult = Math.max(rangeMult, 1 + (stats.rangeBuff ?? 0.08));
        if (isAlly) triumphAlly = true;
      }
    }
    if (t.lockReason === 2) rangeMult *= 0.7; // Smoke
    return { haste, rangeMult, triumphAlly };
  }

  private hasSynergy(slotIdx: number, id: 'shatter' | 'conductive' | 'fortress' | 'triumph'): boolean {
    return this.synergies.some((l) => l.id === id && (l.slotA === slotIdx || l.slotB === slotIdx));
  }

  private updateTowers(dt: number): void {
    for (const t of this.towers.values()) {
      const slot = BUILD_SLOTS[t.slotIdx];
      const stats = TOWER_DEFS[t.type].levels[t.level];

      // Disabled by Net or Drone Freeze
      if (t.lockReason === 0 || t.lockReason === 1) continue;

      // Farm
      if (t.type === 'farm') {
        t.incomeTimer -= dt;
        if (t.incomeTimer <= 0) {
          t.incomeTimer = stats.incomeInterval ?? 10;
          const gain = stats.incomeGold ?? 18;
          this.players[t.owner - 1].gold += gain;
          this.vfxQueue.push({ k: 'gold', x: slot.gx, z: slot.gz, val: gain });
          if (!this.isSolo && t.level === '3A') {
            const ally = this.players[t.owner === 1 ? 1 : 0];
            const div = Math.round(gain * 0.25);
            ally.gold += div;
            this.vfxQueue.push({ k: 'gold', x: slot.gx, z: slot.gz, val: div, sub: 'div' });
          }
        }
        const hps = stats.healPerSec ?? 5;
        const hRad = stats.healRadius ?? 4.0;
        for (const u of this.meleeUnits) {
          if (u.respawnTimer <= 0 && u.hp > 0 && u.hp < u.maxHp) {
            if (gridDist({ gx: u.gx, gz: u.gz }, slot) <= hRad) {
              u.hp = Math.min(u.maxHp, u.hp + hps * dt);
            }
          }
        }
        continue;
      }

      // Barracks handled in updateMeleeUnits
      if (t.type === 'barracks') continue;

      // Elephant sonic wave
      if (t.type === 'elephant') {
        t.waveTimer -= dt;
        if (t.waveTimer <= 0) {
          t.waveTimer = stats.waveInterval ?? 5.0;
          const rad = stats.range ?? 3.5;
          const dmg = stats.waveDmg ?? 12;
          const kb = stats.knockbackDist ?? 1.0;
          let hitAny = false;
          for (const e of this.enemies) {
            if (e.hp <= 0) continue;
            if (gridDist({ gx: e.gx, gz: e.gz }, slot) <= rad) {
              hitAny = true;
              this.dealDamage(e, dmg, 'magic', t.slotIdx, false);
              if (!e.isBoss) {
                const laneLen = e.lane === 0 ? LANE_LENGTH_A : LANE_LENGTH_B;
                e.progress = Math.max(0, e.progress - kb / laneLen);
                const np = sampleLaneGrid(e.lane, e.progress);
                e.gx = np.gx;
                e.gz = np.gz;
                if (t.level === '3B') {
                  e.lionBuffTimer = 0; // Dispel Lion buff
                }
              } else if (t.level === '3B') {
                e.bossSkillCd1 = Math.min(e.bossSkillCd1 + 2.0, 20);
                e.bossSkillCd2 = Math.min(e.bossSkillCd2 + 2.0, 22);
              }
            }
          }
          if (hitAny) {
            this.vfxQueue.push({ k: 'sonic', x: slot.gx, z: slot.gz, r: rad, color: 0x22d3ee });
          }
        }
        continue;
      }

      // Attacking towers
      const buffs = this.getTowerBuffs(t);
      const effRange = (stats.range ?? 4.5) * buffs.rangeMult;
      const rampBonus = t.type === 'bunny' && t.level === '3B' ? Math.min(0.4, t.rampStacks * 0.05) : 0;
      const effAps = calcEffectiveAPS(stats.aps ?? 1.0, buffs.haste + rampBonus);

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
        t.rampStacks = Math.min(8, t.rampStacks + 1);
      } else {
        t.lastTargetId = target.id;
        t.rampStacks = 0;
      }

      const rawDmg = stats.damage ?? 20;
      const hasTriumphTrue = buffs.triumphAlly && t.shotCount % 5 === 0;

      // Bunny
      if (t.type === 'bunny') {
        let dmg = rawDmg;
        if (t.level === '3A' && t.shotCount % 3 === 0) {
          target.armorShredPct = Math.max(target.armorShredPct, 0.35);
          target.armorShredTimer = Math.max(target.armorShredTimer, 4.0);
          if (target.isBoss || target.mr >= 80) dmg *= 2.2;
        }
        this.applyTowerHit(t, target, dmg, 'phys', hasTriumphTrue);
        this.vfxQueue.push({
          k: 'proj',
          x: slot.gx,
          z: slot.gz,
          x2: target.gx,
          z2: target.gz,
          kind: t.level === '3B' ? 'bullet' : t.shotCount % 3 === 0 ? 'carrot' : 'arrow',
        });
      }

      // Squirrel
      else if (t.type === 'squirrel') {
        const splash = stats.splashRadius ?? 1.8;
        this.vfxQueue.push({
          k: 'proj',
          x: slot.gx,
          z: slot.gz,
          x2: target.gx,
          z2: target.gz,
          kind: t.level === '3A' ? 'pumpkin' : 'cannonball',
        });
        this.vfxQueue.push({ k: 'boom', x: target.gx, z: target.gz, r: splash, color: 0xf97316 });
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          if (gridDist({ gx: e.gx, gz: e.gz }, { gx: target.gx, gz: target.gz }) <= splash) {
            if (t.level === '3B') {
              e.armorShredPct = Math.max(e.armorShredPct, 0.25);
              e.armorShredTimer = Math.max(e.armorShredTimer, 5.0);
            }
            const shieldMult = t.level === '3B' && e.isBoss && e.shieldMagic > 0 ? 1.35 : 1.0;
            this.applyTowerHit(t, e, rawDmg * shieldMult, 'phys', hasTriumphTrue && e.id === target.id);
            if (t.level === '3A' && !e.isBoss) {
              e.stunTimer = Math.max(e.stunTimer, 0.6);
            }
          }
        }
        // 3A cluster mini-bombs
        if (t.level === '3A') {
          for (let b = 0; b < 3; b++) {
            const ang = (b * Math.PI * 2) / 3 + t.shotCount * 0.4;
            const bx = target.gx + Math.cos(ang) * 1.1;
            const bz = target.gz + Math.sin(ang) * 1.1;
            this.vfxQueue.push({ k: 'boom', x: bx, z: bz, r: 0.9, color: 0xfbbf24 });
            for (const e of this.enemies) {
              if (e.hp > 0 && gridDist({ gx: e.gx, gz: e.gz }, { gx: bx, gz: bz }) <= 1.1) {
                this.dealDamage(e, 40, 'phys', t.slotIdx, false);
              }
            }
          }
        }
      }

      // Unicorn
      else if (t.type === 'unicorn') {
        if (t.level === '3B') {
          const splash = stats.splashRadius ?? 1.2;
          this.vfxQueue.push({ k: 'boom', x: target.gx, z: target.gz, r: splash, color: 0x22c55e });
          for (const e of this.enemies) {
            if (e.hp <= 0) continue;
            if (gridDist({ gx: e.gx, gz: e.gz }, { gx: target.gx, gz: target.gz }) <= splash) {
              const shieldMult = e.isBoss && e.shieldPhys > 0 ? 1.3 : 1.0;
              this.applyTowerHit(t, e, rawDmg * shieldMult, 'magic', hasTriumphTrue && e.id === target.id);
              const burn = Math.min(e.isBoss ? 65 : 999, e.maxHp * 0.025);
              e.burnDps = Math.max(e.burnDps, burn);
              e.burnTimer = Math.max(e.burnTimer, 3.0);
              e.burnSourceSlot = t.slotIdx;
            }
          }
        } else {
          const isConductive =
            target.slowTimer > 0 &&
            this.hasSynergy(t.slotIdx, 'conductive');
          const jumps = (stats.chainTargets ?? 3) + (isConductive ? 2 : 0);
          const decay = stats.chainDecay ?? 0.15;
          const mult = isConductive ? 1.2 : 1.0;
          const hitSet = new Set<number>();
          let cur: SimEnemy | null = target;
          let prevX = slot.gx;
          let prevZ = slot.gz;
          let curDmg = rawDmg * mult;

          for (let j = 0; j < jumps && cur; j++) {
            hitSet.add(cur.id);
            this.vfxQueue.push({
              k: 'chain',
              x: prevX,
              z: prevZ,
              x2: cur.gx,
              z2: cur.gz,
              color: isConductive ? 0xe879f9 : 0xa855f7,
            });
            this.applyTowerHit(t, cur, curDmg, 'magic', hasTriumphTrue && j === 0);
            if (t.level === '3A') {
              cur.paralyzeTimer = Math.max(cur.paralyzeTimer, 3.0);
            }
            prevX = cur.gx;
            prevZ = cur.gz;
            curDmg *= 1 - decay;
            // Next closest unhit enemy within 3.2 cells
            let next: SimEnemy | null = null;
            let bestDist = 3.2;
            for (const cand of this.enemies) {
              if (cand.hp <= 0 || hitSet.has(cand.id)) continue;
              const d = gridDist({ gx: prevX, gz: prevZ }, { gx: cand.gx, gz: cand.gz });
              if (d <= bestDist) {
                bestDist = d;
                next = cand;
              }
            }
            cur = next;
          }
        }
      }

      // Deer
      else if (t.type === 'deer') {
        const splash = stats.splashRadius ?? 1.6;
        const slowPct = stats.slowPct ?? 0.3;
        const slowDur = stats.slowDur ?? 2.5;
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
          if (gridDist({ gx: e.gx, gz: e.gz }, { gx: target.gx, gz: target.gz }) <= splash) {
            this.applyTowerHit(t, e, rawDmg, 'magic', hasTriumphTrue && e.id === target.id);
            e.slowPct = Math.max(e.slowPct, slowPct);
            e.slowTimer = Math.max(e.slowTimer, slowDur);
            if (t.level === '3A') {
              e.freezeStacks++;
              if (e.freezeStacks >= 4) {
                e.freezeStacks = 0;
                if (e.isBoss) {
                  e.slowPct = Math.max(e.slowPct, 0.35);
                  e.slowTimer = Math.max(e.slowTimer, 3.0);
                  e.freezeVulnTimer = Math.max(e.freezeVulnTimer, 3.0);
                } else {
                  e.freezeTimer = Math.max(e.freezeTimer, 2.0);
                }
              }
            } else if (t.level === '3B') {
              e.mrShredPct = Math.max(e.mrShredPct, 0.3);
              e.mrShredTimer = Math.max(e.mrShredTimer, 3.5);
            }
          }
        }
      }

      // Chef
      else if (t.type === 'chef') {
        const splash = stats.splashRadius ?? 1.8;
        const pKind: 0 | 1 | 2 = t.level === '3A' ? 1 : t.level === '3B' ? 2 : 0;
        const projKind =
          t.level === '3A'
            ? 'pot'
            : t.level === '3B'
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
          if (e.hp > 0 && gridDist({ gx: e.gx, gz: e.gz }, { gx: target.gx, gz: target.gz }) <= splash) {
            this.applyTowerHit(t, e, rawDmg, 'magic', hasTriumphTrue && e.id === target.id);
          }
        }
        // Spawn sticky puddle (cap at 12 puddles)
        if (this.puddles.length >= 12) this.puddles.shift();
        this.puddles.push({
          id: this.nextId++,
          gx: target.gx,
          gz: target.gz,
          radius: splash,
          kind: pKind,
          slowPct: stats.slowPct ?? 0.3,
          dmgReduce: stats.enemyDmgReduce ?? 0.2,
          burnDps: t.level === '3A' ? 28 : 0,
          timeLeft: stats.puddleDur ?? 4.0,
          ownerSlotIdx: t.slotIdx,
        });
        // 3B Cake heals melee warriors inside splash 8% maxHP
        if (t.level === '3B') {
          for (const u of this.meleeUnits) {
            if (u.respawnTimer <= 0 && u.hp > 0 && gridDist({ gx: u.gx, gz: u.gz }, { gx: target.gx, gz: target.gz }) <= splash) {
              const heal = u.maxHp * 0.08;
              u.hp = Math.min(u.maxHp, u.hp + heal);
              this.vfxQueue.push({ k: 'heal', x: u.gx, z: u.gz, val: Math.round(heal) });
            }
          }
        }
      }
    }
  }

  private applyTowerHit(
    tower: SimTower,
    target: SimEnemy,
    rawDmg: number,
    dmgType: 'phys' | 'magic',
    triumphTrue: boolean,
  ): void {
    let finalRaw = rawDmg;
    // Shatter Synergy: Slowed/Frozen + Phys hit from Shatter-linked tower
    if (
      dmgType === 'phys' &&
      (target.slowTimer > 0 || target.freezeTimer > 0) &&
      this.hasSynergy(tower.slotIdx, 'shatter')
    ) {
      finalRaw *= 1.25;
      this.vfxQueue.push({ k: 'boom', x: target.gx, z: target.gz, r: 1.5, color: 0x7dd3fc });
      for (const other of this.enemies) {
        if (other.id !== target.id && other.hp > 0 && gridDist({ gx: other.gx, gz: other.gz }, { gx: target.gx, gz: target.gz }) <= 1.5) {
          this.dealDamage(other, rawDmg * 0.35, 'phys', tower.slotIdx, false);
        }
      }
    }
    this.dealDamage(target, finalRaw, dmgType, tower.slotIdx, false);
    if (triumphTrue && target.hp > 0) {
      this.dealDamage(target, finalRaw * 0.15, 'true', tower.slotIdx, false);
    }
  }

  private dealDamage(
    e: SimEnemy,
    raw: number,
    kind: 'phys' | 'magic' | 'true',
    sourceSlotIdx: number,
    isUlt: boolean,
  ): void {
    if (e.hp <= 0 || raw <= 0) return;

    let dmg = raw;
    if (e.spicyTimer > 0) dmg *= 1.2;
    if (e.freezeVulnTimer > 0) dmg *= 1.2;

    // Boss shields
    if (e.isBoss && (e.shieldPhys > 0 || e.shieldMagic > 0)) {
      if (e.shieldPhys > 0) {
        const sDmg = kind === 'magic' ? dmg * 1.5 : kind === 'phys' ? dmg * 0.2 : dmg;
        e.shieldPhys = Math.max(0, e.shieldPhys - sDmg);
        this.checkBossShieldBreak(e);
      }
      if (e.shieldMagic > 0) {
        const sDmg = kind === 'phys' ? dmg * 1.5 : kind === 'magic' ? dmg * 0.2 : dmg;
        e.shieldMagic = Math.max(0, e.shieldMagic - sDmg);
        this.checkBossShieldBreak(e);
      }
      // Dual shield reduces HP damage by 70%; single shield reduces matching type by 80%
      if (e.dualShieldActive && (e.shieldPhys > 0 || e.shieldMagic > 0)) {
        dmg *= 0.3;
      } else if (e.shieldPhys > 0 && kind === 'phys') {
        dmg *= 0.2;
      } else if (e.shieldMagic > 0 && kind === 'magic') {
        dmg *= 0.2;
      }
    }

    let finalDmg = dmg;
    if (kind === 'phys') finalDmg = calcPhysicalDamage(dmg, e.armor, e.armorShredPct);
    else if (kind === 'magic') finalDmg = calcMagicDamage(dmg, e.mr, e.mrShredPct);

    e.hp -= finalDmg;
    if (sourceSlotIdx >= 0) {
      const t = this.towers.get(sourceSlotIdx);
      if (t) t.totalDmg += Math.round(finalDmg);
    }

    if (isUlt || finalDmg >= 45 || e.isBoss) {
      this.vfxQueue.push({
        k: 'dmg',
        x: e.gx,
        z: e.gz,
        val: Math.round(finalDmg),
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
        this.broadcastBossSkill(e, 'VỠ KHIÊN SONG HỆ!', 'Boss choáng 3.0s & mất 8% HP!', 'break', 3.0);
      }
    } else if (e.shieldTimer > 0 && e.shieldPhys <= 0 && e.shieldMagic <= 0) {
      e.shieldTimer = 0;
      e.stunTimer = Math.max(e.stunTimer, 2.5);
      e.hp -= e.maxHp * (e.bossNum === 1 ? 0.1 : 0.08);
      this.broadcastBossSkill(e, 'VỠ KHIÊN!', 'Boss choáng 2.5s & mất máu lớn!', 'break', 2.8);
    }
  }

  private syncBarracksUnits(tower: SimTower): void {
    const stats = TOWER_DEFS.barracks.levels[tower.level];
    const count = stats.unitCount ?? 2;
    const isFortress = this.hasSynergy(tower.slotIdx, 'fortress');
    const maxHp = Math.round((stats.unitHp ?? 180) * (isFortress ? 1.25 : 1.0));
    const armor = (stats.unitArmor ?? 25) + (isFortress ? 15 : 0);
    const kind: 0 | 1 = stats.unitKind === 'goat' ? 1 : 0;

    // Remove excess units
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
        u.dmg = stats.unitDmg ?? 14;
        u.aps = stats.unitAps ?? 1.0;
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
          dmg: stats.unitDmg ?? 14,
          aps: stats.unitAps ?? 1.0,
          blockMax: stats.unitBlock ?? 1,
          attackCd: 0.2,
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
    let resp = t ? TOWER_DEFS.barracks.levels[t.level].respawnSec ?? 8.0 : 8.0;
    // Farm 3B reduces respawn time by 30% within 5.2 cells
    if (t) {
      const slot = BUILD_SLOTS[t.slotIdx];
      for (const f of this.towers.values()) {
        if (f.type === 'farm' && f.level === '3B' && gridDist(slot, BUILD_SLOTS[f.slotIdx]) <= 5.2) {
          resp *= 0.7;
          break;
        }
      }
    }
    u.respawnTimer = resp;
    for (const eid of u.engagedIds) {
      const e = this.enemies.find((x) => x.id === eid);
      if (e && e.engagedById === u.id) e.engagedById = null;
    }
    u.engagedIds = [];
  }

  private updateMeleeUnits(dt: number): void {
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

      if (u.stunTimer > 0) {
        u.stunTimer -= dt;
        continue;
      }

      // Clean invalid engagements
      u.engagedIds = u.engagedIds.filter((eid) => {
        const e = this.enemies.find((x) => x.id === eid);
        return !!e && e.hp > 0 && e.engagedById === u.id;
      });

      // Engage nearby unblocked enemies near rally point
      if (u.engagedIds.length < u.blockMax) {
        for (const e of this.enemies) {
          if (e.hp <= 0 || e.engagedById !== null || e.ramTimer > 0) continue;
          if (gridDist({ gx: e.gx, gz: e.gz }, { gx: t.rallyGx, gz: t.rallyGz }) <= 1.8) {
            e.engagedById = u.id;
            u.engagedIds.push(e.id);
            if (u.engagedIds.length >= u.blockMax) break;
          }
        }
      }

      if (u.engagedIds.length > 0) {
        const target = this.enemies.find((x) => x.id === u.engagedIds[0]);
        if (target) {
          // Move right beside enemy
          const tx = target.gx - 0.35;
          const tz = target.gz;
          u.gx += (tx - u.gx) * Math.min(1, dt * 8);
          u.gz += (tz - u.gz) * Math.min(1, dt * 8);
          u.attackCd -= dt;
          if (u.attackCd <= 0) {
            u.attackCd = 1 / u.aps;
            this.dealDamage(target, u.dmg, 'phys', u.slotIdx, false);
            if (u.unitKind === 1 && target.hp > 0) {
              // Goat 3B spear: +5% current HP True Damage capped 45
              const trueBonus = Math.min(45, target.hp * 0.05);
              this.dealDamage(target, trueBonus, 'true', u.slotIdx, false);
            }
          }
        }
      } else {
        // Sprint back to rally point
        const tx = t.rallyGx + u.homeOffsetGx;
        const tz = t.rallyGz + u.homeOffsetGz;
        const dist = Math.hypot(tx - u.gx, tz - u.gz);
        if (dist > 0.05) {
          const step = Math.min(dist, 4.2 * dt);
          u.gx += ((tx - u.gx) / dist) * step;
          u.gz += ((tz - u.gz) / dist) * step;
        }
        // OOC regen 5% HP/s after 3s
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
        // Check Elephant 3A Ult CD reduction on kill in aura
        for (const t of this.towers.values()) {
          if (t.type === 'elephant' && t.level === '3A') {
            const rad = TOWER_DEFS.elephant.levels['3A'].range ?? 4.8;
            if (gridDist({ gx: e.gx, gz: e.gz }, BUILD_SLOTS[t.slotIdx]) <= rad) {
              this.players[0].ultCd1 = Math.max(0, this.players[0].ultCd1 - 0.5);
              this.players[0].ultCd2 = Math.max(0, this.players[0].ultCd2 - 0.5);
              this.players[1].ultCd1 = Math.max(0, this.players[1].ultCd1 - 0.5);
            }
          }
        }

        if (e.isBoss) {
          const reward = ENEMY_DEFS[e.typeIdx]?.bossRewardPerPlayer ?? 0;
          if (reward > 0) {
            if (this.isSolo) this.players[0].gold += reward;
            else {
              this.players[0].gold += reward;
              this.players[1].gold += reward;
            }
          }
          this.vfxQueue.push({ k: 'boom', x: e.gx, z: e.gz, r: 3.5, color: 0xfacc15 });
        } else if (e.gold > 0) {
          if (this.isSolo) {
            this.players[0].gold += e.gold;
          } else {
            const half = Math.floor(e.gold / 2);
            const rem = e.gold - half * 2;
            this.players[0].gold += half + (this.goldSplitFlip ? rem : 0);
            this.players[1].gold += half + (this.goldSplitFlip ? 0 : rem);
            this.goldSplitFlip = !this.goldSplitFlip;
          }
        }
      }

      if (e.engagedById !== null) {
        const u = this.meleeUnits.find((x) => x.id === e.engagedById);
        if (u) u.engagedIds = u.engagedIds.filter((eid) => eid !== e.id);
      }
      this.enemies.splice(i, 1);
    }
  }

  private pickTarget(slot: { gx: number; gz: number }, range: number, mode: TargetMode): SimEnemy | null {
    let best: SimEnemy | null = null;
    let bestScore = -Infinity;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = gridDist({ gx: e.gx, gz: e.gz }, slot);
      if (d > range) continue;
      let score = e.progress;
      if (mode === 'high_hp') score = e.hp;
      else if (mode === 'strong') score = (e.isBoss ? 1e7 : 0) + e.maxHp;
      else if (mode === 'closest') score = -d;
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
    // Refresh fortress bonus on barracks units
    for (const t of this.towers.values()) {
      if (t.type === 'barracks') this.syncBarracksUnits(t);
    }
    this.towersDirty = true;
  }

  public getTowersSyncPacket(): ServerMessage {
    const arr: TowerNetState[] = [];
    for (const t of this.towers.values()) {
      arr.push({
        slotIdx: t.slotIdx,
        owner: t.owner,
        type: t.type,
        level: t.level,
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
    this.towersDirty = false;
  }

  private flushVfx(): void {
    if (this.vfxQueue.length === 0) return;
    this.emit.send({ type: 'vfx_event', events: this.vfxQueue.splice(0, 80) });
  }

  public emitSnap(): void {
    const enemies: EnemyTuple[] = this.enemies.map((e) => {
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
      return [
        e.id,
        e.typeIdx,
        e.lane,
        Math.round(e.progress * 10000),
        Math.max(0, Math.round(e.hp)),
        Math.round(e.shieldPhys),
        Math.round(e.shieldMagic),
        mask,
      ];
    });

    const melee: MeleeTuple[] = this.meleeUnits.map((u) => {
      let mask = 0;
      if (u.respawnTimer > 0) mask |= 1;
      if (u.engagedIds.length > 0) mask |= 2;
      if (u.immuneCd <= 0) {
        const t = this.towers.get(u.slotIdx);
        if (t && t.type === 'barracks' && t.level === '3A') mask |= 4;
      }
      return [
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
    });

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
    const b = this.enemies.find((e) => e.isBoss && e.hp > 0);
    if (b) {
      const def = ENEMY_DEFS[b.typeIdx];
      const pct = (b.hp / b.maxHp) * 100;
      const phaseLabel = pct > 66 ? 'Phase 1' : pct > 33 ? 'Phase 2' : 'Phase 3';
      boss = {
        id: b.id,
        typeIdx: b.typeIdx,
        name: def?.name ?? 'BOSS',
        hp: Math.round(b.hp),
        maxHp: b.maxHp,
        shieldPhys: Math.round(b.shieldPhys),
        shieldPhysMax: b.shieldPhysMax,
        shieldMagic: Math.round(b.shieldMagic),
        shieldMagicMax: b.shieldMagicMax,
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
      players: this.players.map((p) => ({
        ...p,
        ultCd1: Math.round(p.ultCd1 * 10) / 10,
        ultCd2: Math.round(p.ultCd2 * 10) / 10,
      })),
      enemies,
      melee,
      puddles,
      locks,
      boss,
      syncWin: this.syncWin ? { ...this.syncWin, timeLeft: Math.round(this.syncWin.timeLeft * 10) / 10 } : null,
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
}
