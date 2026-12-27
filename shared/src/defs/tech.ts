export type TechBranch = 'phys' | 'magic' | 'melee' | 'ult';

export const TECH_BRANCH_ORDER: readonly TechBranch[] = ['phys', 'magic', 'melee', 'ult'];

export type PlayerTechState = Record<TechBranch, number>;

export function createDefaultTechState(): PlayerTechState {
  return { phys: 0, magic: 0, melee: 0, ult: 0 };
}

export const GLOBAL_TECH_MAX_LEVEL = 5;
export const GLOBAL_TECH_COSTS = [120, 220, 360, 540, 780] as const;

export function getTechUpgradeCost(currentLevel: number): number | null {
  if (currentLevel < 0 || currentLevel >= GLOBAL_TECH_MAX_LEVEL) return null;
  return GLOBAL_TECH_COSTS[currentLevel];
}

export interface GlobalTechDef {
  branch: TechBranch;
  name: string;
  shortName: string;
  color: string;
  summary: string;
  perLevelLabel: string;
}

export const GLOBAL_TECH_DEFS: Record<TechBranch, GlobalTechDef> = {
  phys: {
    branch: 'phys',
    name: 'Lò Rèn Thú Cưng',
    shortName: 'STVL',
    color: '#f97316',
    summary: 'Tăng +10% STVL & +3% Chí mạng (×1.6) mỗi bậc cho mọi tháp STVL và Cận chiến.',
    perLevelLabel: '+10% STVL • +3% Crit',
  },
  magic: {
    branch: 'magic',
    name: 'Tinh Thể Cổ Đại',
    shortName: 'STPT',
    color: '#a855f7',
    summary: 'Tăng +10% STPT & +5% Xuyên Kháng Phép mỗi bậc cho mọi tháp STPT.',
    perLevelLabel: '+10% STPT • +5% Xuyên KP',
  },
  melee: {
    branch: 'melee',
    name: 'Khiên Rừng Xanh',
    shortName: 'Tiền Tuyến',
    color: '#10b981',
    summary: 'Tăng +15% HP tối đa, +10 Giáp & giảm -8% thời gian hồi sinh mỗi bậc cho Đồn Gác.',
    perLevelLabel: '+15% HP • +10 Giáp • -8% HS',
  },
  ult: {
    branch: 'ult',
    name: 'Cộng Hưởng Năng Lượng',
    shortName: 'Ultimate',
    color: '#eab308',
    summary: 'Giảm -8% hồi chiêu Ultimate & tăng +15% ST Ultimate + Sync Ultimate mỗi bậc.',
    perLevelLabel: '-8% CD • +15% ST Ult',
  },
};

// Gate Fortification (shared Co-op defense sinks)
export const GATE_REPAIR_BASE_COST = 150;
export const GATE_REPAIR_STEP_COST = 75;
export const GATE_REPAIR_HP = 2;

export function getGateRepairCost(repairCount: number): number {
  return GATE_REPAIR_BASE_COST + Math.max(0, repairCount) * GATE_REPAIR_STEP_COST;
}

export const GATE_SHIELD_COSTS = [250, 400, 600] as const;
export const MAX_GATE_SHIELDS = 3;

export function getGateShieldCost(currentShields: number): number | null {
  if (currentShields < 0 || currentShields >= MAX_GATE_SHIELDS) return null;
  return GATE_SHIELD_COSTS[currentShields];
}
