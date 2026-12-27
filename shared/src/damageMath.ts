import { BUILD_SLOTS, SYNERGY_RADIUS, gridDist } from './map.js';
import type { TowerType } from './defs/towers.js';

export const ULT_COOLDOWN_COOP = 45;
export const ULT_COOLDOWN_SOLO = 50;
export const ULT_RADIUS = 4.2;
export const ULT_BASE_DMG = 420;
export const SYNC_WINDOW_SEC = 4.0;
export const SYNC_BONUS_MULT = 1.6;
export const TECH_CRIT_MULT = 1.6;

function clamp06(lvl: number): number {
  return Math.max(0, Math.min(6, Math.floor(lvl)));
}

export function getTechPhysDmgMult(lvl: number): number {
  return 1 + 0.08 * clamp06(lvl);
}

export function getTechPhysCritChance(lvl: number): number {
  return 0.03 * clamp06(lvl);
}

export function applyCrit(
  raw: number,
  critChance: number,
  roll01: number,
): { dmg: number; isCrit: boolean } {
  if (critChance > 0 && roll01 < critChance) {
    return { dmg: raw * TECH_CRIT_MULT, isCrit: true };
  }
  return { dmg: raw, isCrit: false };
}

export function getTechMagicDmgMult(lvl: number): number {
  return 1 + 0.08 * clamp06(lvl);
}

export function getTechMagicPen(lvl: number): number {
  return 0.05 * clamp06(lvl);
}

export function getTechMeleeHpMult(lvl: number): number {
  return 1 + 0.14 * clamp06(lvl);
}

export function getTechMeleeArmorBonus(lvl: number): number {
  return 10 * clamp06(lvl);
}

export function getTechMeleeRespawnMult(lvl: number): number {
  return 1 - 0.07 * clamp06(lvl);
}

export function getTechUltCdMult(lvl: number): number {
  return 1 - 0.07 * clamp06(lvl);
}

export function getTechUltDmgMult(lvl: number): number {
  return 1 + 0.14 * clamp06(lvl);
}

export function calcPhysicalDamage(raw: number, armor: number, armorShred = 0): number {
  const effectiveArmor = Math.max(0, armor * (1 - Math.max(0, Math.min(0.9, armorShred))));
  return raw * (100 / (100 + effectiveArmor));
}

export function calcMagicDamage(raw: number, mr: number, mrShred = 0): number {
  const effectiveMr = Math.max(0, mr * (1 - Math.max(0, Math.min(0.9, mrShred))));
  return raw * (100 / (100 + effectiveMr));
}

export function calcEffectiveAPS(baseAps: number, hasteBonus: number): number {
  return Math.min(4.0, baseAps * (1 + hasteBonus));
}

export type SynergyId = 'shatter' | 'conductive' | 'fortress' | 'triumph';

export interface SynergyDef {
  id: SynergyId;
  name: string;
  color: string;
  desc: string;
}

export const SYNERGY_DEFS: Record<SynergyId, SynergyDef> = {
  shatter: {
    id: 'shatter',
    name: 'Băng Giòn Phá Giáp',
    color: '#38bdf8',
    desc: 'Quái bị Làm Chậm/Đóng Băng trúng đòn STVL chịu +25% chí mạng & nổ mảnh băng 1.5 ô.',
  },
  conductive: {
    id: 'conductive',
    name: 'Lẩu Sốt Dẫn Điện',
    color: '#a855f7',
    desc: 'Quái dính vũng Đầu Bếp trúng Sét Kỳ Lân nhảy thêm +2 mục tiêu & +20% STPT.',
  },
  fortress: {
    id: 'fortress',
    name: 'Pháo Đài Bất Khuất',
    color: '#10b981',
    desc: 'Chiến binh Đồn Gác gần Nông Trại/Đầu Bếp đồng đội nhận +25% HP tối đa & +15 Giáp.',
  },
  triumph: {
    id: 'triumph',
    name: 'Khúc Khải Hoàn',
    color: '#facc15',
    desc: 'Voi Kèn tăng mạnh tốc đánh đồng đội (+25%/+35%/+45%) & mỗi đòn thứ 5 gây thêm 15%–26% ST Chuẩn.',
  },
};

export interface SynergyLink {
  id: SynergyId;
  slotA: number;
  slotB: number;
}

export interface TowerLite {
  slotIdx: number;
  owner: 1 | 2;
  type: TowerType;
}

const ATTACK_TOWERS = new Set<TowerType>(['bunny', 'squirrel', 'unicorn', 'deer', 'chef']);

export function matchSynergyPair(a: TowerType, b: TowerType): SynergyId | null {
  if (
    (a === 'deer' && (b === 'bunny' || b === 'squirrel')) ||
    (b === 'deer' && (a === 'bunny' || a === 'squirrel'))
  ) {
    return 'shatter';
  }
  if ((a === 'chef' && b === 'unicorn') || (b === 'chef' && a === 'unicorn')) {
    return 'conductive';
  }
  if (
    (a === 'barracks' && (b === 'farm' || b === 'chef')) ||
    (b === 'barracks' && (a === 'farm' || a === 'chef'))
  ) {
    return 'fortress';
  }
  if (
    (a === 'elephant' && ATTACK_TOWERS.has(b)) ||
    (b === 'elephant' && ATTACK_TOWERS.has(a))
  ) {
    return 'triumph';
  }
  return null;
}

export function computeSynergyLinks(towers: readonly TowerLite[], isSolo: boolean): SynergyLink[] {
  const links: SynergyLink[] = [];
  for (let i = 0; i < towers.length; i++) {
    for (let j = i + 1; j < towers.length; j++) {
      const t1 = towers[i];
      const t2 = towers[j];
      if (isSolo) {
        if (t1.type === t2.type) continue;
      } else {
        if (t1.owner === t2.owner) continue;
      }
      const s1 = BUILD_SLOTS[t1.slotIdx];
      const s2 = BUILD_SLOTS[t2.slotIdx];
      if (!s1 || !s2) continue;
      if (gridDist(s1, s2) > SYNERGY_RADIUS) continue;
      const synId = matchSynergyPair(t1.type, t2.type);
      if (synId) {
        links.push({ id: synId, slotA: t1.slotIdx, slotB: t2.slotIdx });
      }
    }
  }
  return links;
}
