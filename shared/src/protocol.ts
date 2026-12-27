import type { SynergyLink } from './damageMath.js';
import type { TechBranch, PlayerTechState } from './defs/tech.js';
import type { TargetMode, TowerLevel, TowerMod, TowerType, UpgradeTarget } from './defs/towers.js';
import type { BountyKind } from './defs/waves.js';

// Status bitmask flags for compact EnemyTuple
export const STATUS_SLOW = 1 << 0;
export const STATUS_FREEZE = 1 << 1;
export const STATUS_BURN = 1 << 2;
export const STATUS_ARMOR_SHRED = 1 << 3;
export const STATUS_MR_SHRED = 1 << 4;
export const STATUS_SPICY = 1 << 5;
export const STATUS_BLIND = 1 << 6;
export const STATUS_PARALYZE = 1 << 7;
export const STATUS_LION_BUFF = 1 << 8;
export const STATUS_STUN = 1 << 9;
export const STATUS_RAM = 1 << 10;

// [id, typeIdx, lane, progress0_10000, hp, shieldPhys, shieldMagic, statusBitmask]
export type EnemyTuple = [
  number,
  number,
  0 | 1,
  number,
  number,
  number,
  number,
  number,
];

// [id, slotIdx, owner, unitKind(0=buffalo,1=goat), gx100, gz100, hp, maxHp, respawn10, stateMask(1=dead,2=fighting,4=immune)]
export type MeleeTuple = [
  number,
  number,
  1 | 2,
  0 | 1,
  number,
  number,
  number,
  number,
  number,
  number,
];

// [id, gx100, gz100, radius10, kind(0=honey,1=spicy,2=cake,3=scorch), timeLeft10]
export type PuddleTuple = [number, number, number, number, 0 | 1 | 2 | 3, number];

// [slotIdx, reason(0=net,1=freeze,2=smoke), timeLeft10]
export type TowerLockTuple = [number, 0 | 1 | 2, number];

export type UltKind = 'carrot_rain' | 'unicorn_storm';
export type PingKind = 'alert' | 'cash' | 'heart' | 'star';
export type RoomPhase = 'lobby' | 'prep' | 'wave' | 'won' | 'lost';

export interface PlayerInfo {
  slot: 1 | 2;
  name: string;
  connected: boolean;
  readyWave: boolean;
  gold: number;
  ultCd1: number; // carrot_rain for P1, unicorn_storm for P2 (in Solo P1 uses both)
  ultCd2: number; // only used in Solo for P1's second ultimate
  tech: PlayerTechState;
  totalDmg: number;
  kills: number;
  goldSpent: number;
  goldSent: number;
}

export interface TowerNetState {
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
  lastTargetX?: number;
  lastTargetZ?: number;
}

export interface BossBarState {
  id: number;
  typeIdx: number;
  name: string;
  hp: number;
  maxHp: number;
  shieldPhys: number;
  shieldPhysMax: number;
  shieldMagic: number;
  shieldMagicMax: number;
  phaseLabel: string;
  warningText?: string;
}

export interface SyncWindowState {
  byPlayer: 1 | 2;
  ultKind: UltKind;
  gx: number;
  gz: number;
  timeLeft: number;
}

export interface WaveBountyState {
  wave: number;
  kind: BountyKind;
  title: string;
  desc: string;
  rewardPerPlayer: number;
  status: 'active' | 'passed' | 'failed';
  elapsedSec?: number;
  timeLimitSec?: number;
}

export interface MatchSummaryPlayer {
  slot: 1 | 2;
  name: string;
  totalDmg: number;
  kills: number;
  goldSpent: number;
  goldSent: number;
  titles: string[];
}

export interface VfxEventItem {
  k:
    | 'proj'
    | 'chain'
    | 'beam'
    | 'slash'
    | 'shield_block'
    | 'farm_coins'
    | 'heal_beam'
    | 'shatter'
    | 'mod_equip'
    | 'boom'
    | 'dmg'
    | 'gold'
    | 'sonic'
    | 'ult'
    | 'sync_ult'
    | 'heal'
    | 'ping'
    | 'levelup'
    | 'sfx'
    | 'bolt_sky'
    | 'scorch'
    | 'gate_shield'
    | 'overclock'
    | 'tower_fire'
    | 'bounty';
  x?: number;
  z?: number;
  x2?: number;
  z2?: number;
  val?: number;
  kind?: string;
  sub?: string;
  color?: number;
  r?: number;
  slotIdx?: number;
}

export type ClientMessage =
  | { type: 'join_room'; roomId: string; name: string; token?: string }
  | { type: 'start_solo' }
  | { type: 'start_coop' }
  | { type: 'ready_wave' }
  | { type: 'set_speed'; speed: 1 | 2 }
  | { type: 'tower_build'; slotIdx: number; towerType: TowerType }
  | { type: 'tower_upgrade'; slotIdx: number; targetLevel: UpgradeTarget }
  | { type: 'tower_equip_mod'; slotIdx: number; mod: TowerMod }
  | { type: 'tower_sell'; slotIdx: number }
  | { type: 'upgrade_tech'; branch: TechBranch }
  | { type: 'gate_repair' }
  | { type: 'gate_buy_shield' }
  | { type: 'continue_endless' }
  | { type: 'set_rally'; slotIdx: number; gx: number; gz: number }
  | { type: 'set_target_mode'; slotIdx: number; mode: TargetMode }
  | { type: 'send_gold'; amount: 50 | 100 }
  | { type: 'coop_ping'; kind: PingKind; gx: number; gz: number }
  | { type: 'cast_ultimate'; kind: UltKind; gx: number; gz: number }
  | { type: 'chat_emote'; emote: string; text?: string }
  | { type: 'restart_game' };

export type ServerMessage =
  | {
      type: 'room_joined';
      roomId: string;
      you: 1 | 2;
      token: string;
      isSolo: boolean;
      phase: RoomPhase;
      players: PlayerInfo[];
    }
  | {
      type: 'snap';
      t: number;
      phase: RoomPhase;
      isSolo: boolean;
      wave: number;
      prepLeft: number;
      speed: 1 | 2;
      gateHp: number;
      maxGateHp: number;
      gateShields: number;
      maxGateShields: number;
      gateRepairCount: number;
      endlessMode: boolean;
      bounty: WaveBountyState | null;
      players: PlayerInfo[];
      enemies: EnemyTuple[];
      melee: MeleeTuple[];
      puddles: PuddleTuple[];
      locks: TowerLockTuple[];
      boss: BossBarState | null;
      syncWin: SyncWindowState | null;
    }
  | {
      type: 'towers_sync';
      towers: TowerNetState[];
      synergies: SynergyLink[];
    }
  | {
      type: 'vfx_event';
      events: VfxEventItem[];
    }
  | {
      type: 'boss_skill';
      bossName: string;
      skillName: string;
      hint: string;
      kind: 'shield_phys' | 'shield_magic' | 'shield_dual' | 'net' | 'freeze' | 'ram' | 'quake' | 'summon' | 'break' | 'sweep';
      gx: number;
      gz: number;
      radius?: number;
    }
  | {
      type: 'coop_ping_bc';
      from: 1 | 2;
      kind: PingKind;
      gx: number;
      gz: number;
    }
  | {
      type: 'chat_bc';
      from: 1 | 2;
      name: string;
      emote: string;
      text?: string;
    }
  | {
      type: 'game_over';
      won: boolean;
      wave: number;
      gateHp: number;
      totalKills: number;
      durationSec: number;
      syncUlts: number;
      endlessMode: boolean;
      mvp: MatchSummaryPlayer[];
    }
  | {
      type: 'error_msg';
      message: string;
    };
