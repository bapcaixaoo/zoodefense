export type TechBranch = 'phys' | 'magic' | 'melee' | 'ult';

export const TECH_BRANCH_ORDER: readonly TechBranch[] = ['phys', 'magic', 'melee', 'ult'];

export type PlayerTechState = Record<TechBranch, number>;

export function createDefaultTechState(): PlayerTechState {
  return { phys: 0, magic: 0, melee: 0, ult: 0 };
}

export const GLOBAL_TECH_MAX_LEVEL = 6;
export const GLOBAL_TECH_COSTS = [140, 250, 400, 600, 850, 1150] as const;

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
    summary: 'Tăng +8% STVL & +3% Chí mạng (×1.6) mỗi bậc cho mọi tháp STVL và Cận chiến.',
    perLevelLabel: '+8% STVL • +3% Crit',
  },
  magic: {
    branch: 'magic',
    name: 'Tinh Thể Cổ Đại',
    shortName: 'STPT',
    color: '#a855f7',
    summary: 'Tăng +8% STPT & +5% Xuyên Kháng Phép mỗi bậc cho mọi tháp STPT.',
    perLevelLabel: '+8% STPT • +5% Xuyên KP',
  },
  melee: {
    branch: 'melee',
    name: 'Khiên Rừng Xanh',
    shortName: 'Tiền Tuyến',
    color: '#10b981',
    summary: 'Tăng +14% HP tối đa, +10 Giáp & giảm -7% thời gian hồi sinh mỗi bậc cho Đồn Gác.',
    perLevelLabel: '+14% HP • +10 Giáp • -7% HS',
  },
  ult: {
    branch: 'ult',
    name: 'Cộng Hưởng Năng Lượng',
    shortName: 'Ultimate',
    color: '#eab308',
    summary: 'Giảm -7% hồi chiêu Ultimate & tăng +14% ST Ultimate + Sync Ultimate mỗi bậc.',
    perLevelLabel: '-7% CD • +14% ST Ult',
  },
};

// Gate Fortification (shared Co-op defense sinks)
export const GATE_REPAIR_BASE_COST = 160;
export const GATE_REPAIR_STEP_COST = 80;
export const GATE_REPAIR_HP = 2;

export function getGateRepairCost(repairCount: number): number {
  return GATE_REPAIR_BASE_COST + Math.max(0, repairCount) * GATE_REPAIR_STEP_COST;
}

export const GATE_SHIELD_COSTS = [260, 420, 640] as const;
export const MAX_GATE_SHIELDS = 3;

export function getGateShieldCost(currentShields: number): number | null {
  if (currentShields < 0 || currentShields >= MAX_GATE_SHIELDS) return null;
  return GATE_SHIELD_COSTS[currentShields];
}
