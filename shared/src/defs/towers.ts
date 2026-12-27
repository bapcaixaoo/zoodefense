export type TowerType =
  | 'bunny'
  | 'squirrel'
  | 'unicorn'
  | 'deer'
  | 'barracks'
  | 'chef'
  | 'farm'
  | 'elephant';

export type TowerLevel = '1' | '2' | '3A' | '3B' | '4A' | '4B' | '5A' | '5B';
export type UpgradeTarget = Exclude<TowerLevel, '1'> | 'overclock';

export type TowerCategory = 'phys' | 'magic' | 'melee' | 'support';

export type TargetMode = 'first' | 'strong' | 'high_hp' | 'closest';

export const SELL_REFUND_RATE = 0.75;
export const MAX_FARMS_PER_PLAYER = 2;

export const OVERCLOCK_BASE_COST = 350;
export const OVERCLOCK_STEP_COST = 180;

export function getOverclockCost(currentOverclock: number): number {
  return OVERCLOCK_BASE_COST + Math.max(0, Math.floor(currentOverclock)) * OVERCLOCK_STEP_COST;
}

export function getOverclockDmgMult(oc: number): number {
  return 1 + 0.15 * Math.max(0, Math.floor(oc));
}

export function getOverclockMeleeMult(oc: number): number {
  return 1 + 0.18 * Math.max(0, Math.floor(oc));
}

export function getOverclockFarmMult(oc: number): number {
  return 1 + 0.15 * Math.max(0, Math.floor(oc));
}

export function getOverclockApsMult(oc: number): number {
  return 1 + 0.05 * Math.max(0, Math.floor(oc));
}

export function getTowerTier(level: TowerLevel): 1 | 2 | 3 | 4 | 5 {
  if (level === '1') return 1;
  if (level === '2') return 2;
  if (level === '3A' || level === '3B') return 3;
  if (level === '4A' || level === '4B') return 4;
  return 5;
}

export function getTowerBranch(level: TowerLevel): 'A' | 'B' | null {
  if (level.endsWith('A')) return 'A';
  if (level.endsWith('B')) return 'B';
  return null;
}

export function getNextUpgradeTargets(level: TowerLevel): UpgradeTarget[] {
  switch (level) {
    case '1':
      return ['2'];
    case '2':
      return ['3A', '3B'];
    case '3A':
      return ['4A'];
    case '3B':
      return ['4B'];
    case '4A':
      return ['5A'];
    case '4B':
      return ['5B'];
    case '5A':
    case '5B':
      return ['overclock'];
  }
}

export function isValidUpgradeTransition(from: TowerLevel, to: UpgradeTarget): boolean {
  return getNextUpgradeTargets(from).includes(to);
}

export const TOWER_ORDER: readonly TowerType[] = [
  'bunny',
  'squirrel',
  'unicorn',
  'deer',
  'barracks',
  'chef',
  'farm',
  'elephant',
];

export interface TowerLevelStats {
  level: TowerLevel;
  upgradeCost: number;
  totalCost: number;
  title: string;
  desc: string;
  damage?: number;
  dmgType?: 'phys' | 'magic';
  aps?: number;
  range?: number;
  splashRadius?: number;
  chainTargets?: number;
  chainDecay?: number;
  slowPct?: number;
  slowDur?: number;
  pierceCount?: number;
  clusterCount?: number;
  clusterDmg?: number;
  armorShred?: number;
  mrShred?: number;
  burnCapBoss?: number;
  // Barracks
  unitCount?: number;
  unitKind?: 'buffalo' | 'goat';
  unitHp?: number;
  unitArmor?: number;
  unitDmg?: number;
  unitAps?: number;
  unitBlock?: number;
  respawnSec?: number;
  // Chef puddle
  puddleDur?: number;
  enemyDmgReduce?: number;
  // Farm
  incomeGold?: number;
  incomeInterval?: number;
  waveBonus?: number;
  healPerSec?: number;
  healRadius?: number;
  allyDividend?: number;
  respawnCut?: number;
  // Elephant / Aura
  hasteSelf?: number;
  hasteAlly?: number;
  rangeBuff?: number;
  dmgAmpAura?: number;
  waveInterval?: number;
  waveDmg?: number;
  knockbackDist?: number;
  tier5Passive?: string;
}

export interface TowerDef {
  type: TowerType;
  name: string;
  shortName: string;
  category: TowerCategory;
  categoryLabel: string;
  cost: number;
  iconColor: string;
  synergyHint: string;
  summary: string;
  levels: Record<TowerLevel, TowerLevelStats>;
}

export const TOWER_DEFS: Record<TowerType, TowerDef> = {
  bunny: {
    type: 'bunny',
    name: 'Thỏ Bắn Tỉa',
    shortName: 'Thỏ',
    category: 'phys',
    categoryLabel: 'STVL',
    cost: 70,
    iconColor: '#f97316',
    synergyHint: 'Hươu Băng → Băng Giòn Phá Giáp (+25% Chí mạng)',
    summary: 'Bắn tỉa đơn mục tiêu STVL tầm xa, trị quái Kháng Phép & Khiên Phép.',
    levels: {
      '1': {
        level: '1',
        upgradeCost: 70,
        totalCost: 70,
        title: 'Thỏ Bắn Tỉa Cấp 1',
        desc: 'Bắn mũi tên cà rốt chính xác vào mục tiêu đi đầu.',
        damage: 22,
        dmgType: 'phys',
        aps: 1.1,
        range: 5.0,
      },
      '2': {
        level: '2',
        upgradeCost: 90,
        totalCost: 160,
        title: 'Thỏ Bắn Tỉa Cấp 2',
        desc: 'Tăng mạnh tầm ngắm & sát thương đơn mục tiêu.',
        damage: 38,
        dmgType: 'phys',
        aps: 1.25,
        range: 5.6,
      },
      '3A': {
        level: '3A',
        upgradeCost: 170,
        totalCost: 330,
        title: 'Nỏ Thần Xuyên Giáp',
        desc: 'Phát thứ 3 giảm 35% Giáp (4s) & chí mạng ×2.2 vào Boss/quái Kháng Phép cao.',
        damage: 82,
        dmgType: 'phys',
        aps: 1.1,
        range: 7.0,
        armorShred: 0.35,
      },
      '4A': {
        level: '4A',
        upgradeCost: 400,
        totalCost: 730,
        title: 'Đại Sư Xạ Thủ Cà Rốt',
        desc: 'Phát thứ 3 giảm 42% Giáp (4.5s) & chí mạng ×2.3 vào Boss/quái KP cao.',
        damage: 126,
        dmgType: 'phys',
        aps: 1.2,
        range: 7.5,
        armorShred: 0.42,
      },
      '5A': {
        level: '5A',
        upgradeCost: 720,
        totalCost: 1450,
        title: 'Thần Tiễn Hoàng Kim',
        desc: 'Xuyên 2 mục tiêu (70% ST). Phát 3 nổ chí mạng ×2.5 (1.6 ô) & giảm 50% Giáp (5s).',
        damage: 205,
        dmgType: 'phys',
        aps: 1.3,
        range: 8.2,
        pierceCount: 2,
        armorShred: 0.5,
        tier5Passive: 'Xuyên 2 mục tiêu & Nổ chí mạng 1.6 ô',
      },
      '3B': {
        level: '3B',
        upgradeCost: 170,
        totalCost: 330,
        title: 'Thỏ Bắn Liên Thanh',
        desc: 'Bắn liên tục 1 mục tiêu tích +5% tốc đánh/phát (tối đa +40%). Đổi mục tiêu reset.',
        damage: 34,
        dmgType: 'phys',
        aps: 2.5,
        range: 5.8,
      },
      '4B': {
        level: '4B',
        upgradeCost: 400,
        totalCost: 730,
        title: 'Đại Sư Liên Thanh',
        desc: 'Tích tốc đánh tối đa +45% (9 phát). Mỗi phát thứ 6 gây +35% STVL.',
        damage: 50,
        dmgType: 'phys',
        aps: 2.75,
        range: 6.2,
      },
      '5B': {
        level: '5B',
        upgradeCost: 720,
        totalCost: 1450,
        title: 'Bão Đạn Cà Rốt Tối Thượng',
        desc: 'Tích tốc +50%. Mỗi phát 3 bắn Tên Lửa Cà Rốt nổ 1.4 ô (140% STVL, +25% lên Khiên Phép).',
        damage: 80,
        dmgType: 'phys',
        aps: 3.1,
        range: 6.6,
        tier5Passive: 'Tên lửa Cà Rốt mỗi phát thứ 3',
      },
    },
  },

  squirrel: {
    type: 'squirrel',
    name: 'Sóc Pháo Binh',
    shortName: 'Sóc',
    category: 'phys',
    categoryLabel: 'STVL AoE',
    cost: 100,
    iconColor: '#ea580c',
    synergyHint: 'Hươu Băng → Băng Giòn Phá Giáp (+25% Chí mạng)',
    summary: 'Pháo lan STVL dọn bầy quái đông, nâng 3B phá giáp & Khiên Phép.',
    levels: {
      '1': {
        level: '1',
        upgradeCost: 100,
        totalCost: 100,
        title: 'Sóc Pháo Binh Cấp 1',
        desc: 'Nổ lan vật lý bán kính 1.8 ô dọn bầy quái đông.',
        damage: 34,
        dmgType: 'phys',
        aps: 0.55,
        range: 4.4,
        splashRadius: 1.8,
      },
      '2': {
        level: '2',
        upgradeCost: 120,
        totalCost: 220,
        title: 'Sóc Pháo Binh Cấp 2',
        desc: 'Mở rộng vùng nổ 2.1 ô và tăng sát thương.',
        damage: 58,
        dmgType: 'phys',
        aps: 0.6,
        range: 4.8,
        splashRadius: 2.1,
      },
      '3A': {
        level: '3A',
        upgradeCost: 200,
        totalCost: 420,
        title: 'Đại Pháo Bí Ngô Nổ Chùm',
        desc: 'Tách 3 bom con (40 STVL/quả) + làm choáng quái thường 0.6s.',
        damage: 98,
        dmgType: 'phys',
        aps: 0.65,
        range: 5.2,
        splashRadius: 2.5,
        clusterCount: 3,
        clusterDmg: 40,
      },
      '4A': {
        level: '4A',
        upgradeCost: 440,
        totalCost: 860,
        title: 'Đại Sư Mưa Bom Chùm',
        desc: 'Tách 4 bom con (62 STVL/quả) + choáng quái thường 0.75s.',
        damage: 145,
        dmgType: 'phys',
        aps: 0.7,
        range: 5.6,
        splashRadius: 2.8,
        clusterCount: 4,
        clusterDmg: 62,
      },
      '5A': {
        level: '5A',
        upgradeCost: 780,
        totalCost: 1640,
        title: 'Pháo Đài Hủy Diệt',
        desc: 'Rải 5 bom chùm (95 STVL/quả), tạo Hố Cháy (chậm 25%, đốt 35 STVL/s 2.5s) & choáng 0.9s.',
        damage: 225,
        dmgType: 'phys',
        aps: 0.78,
        range: 6.0,
        splashRadius: 3.1,
        clusterCount: 5,
        clusterDmg: 95,
        tier5Passive: '5 bom chùm + Hố Cháy thiêu đốt',
      },
      '3B': {
        level: '3B',
        upgradeCost: 200,
        totalCost: 420,
        title: 'Pháo Phá Giáp Hạng Nặng',
        desc: 'Giảm 25% Giáp (5s) mọi quái trúng nổ + gây +35% ST lên Khiên Phép Boss.',
        damage: 115,
        dmgType: 'phys',
        aps: 0.7,
        range: 5.0,
        splashRadius: 2.0,
        armorShred: 0.25,
      },
      '4B': {
        level: '4B',
        upgradeCost: 440,
        totalCost: 860,
        title: 'Đại Sư Pháo Xuyên Thành',
        desc: 'Giảm 35% Giáp (5.5s) + gây +45% ST lên Khiên Phép Boss.',
        damage: 172,
        dmgType: 'phys',
        aps: 0.76,
        range: 5.5,
        splashRadius: 2.3,
        armorShred: 0.35,
      },
      '5B': {
        level: '5B',
        upgradeCost: 780,
        totalCost: 1640,
        title: 'Siêu Pháo Nghiền Nát',
        desc: 'Giảm 45% Giáp (6s), +60% ST Khiên Phép. Phát 3 thêm 8% HP đã mất ST Chuẩn (trần 320).',
        damage: 270,
        dmgType: 'phys',
        aps: 0.85,
        range: 5.8,
        splashRadius: 2.6,
        armorShred: 0.45,
        tier5Passive: 'Phát 3 kết liễu +8% HP đã mất ST Chuẩn',
      },
    },
  },

  unicorn: {
    type: 'unicorn',
    name: 'Kỳ Lân Sấm Sét',
    shortName: 'Kỳ Lân',
    category: 'magic',
    categoryLabel: 'STPT',
    cost: 95,
    iconColor: '#a855f7',
    synergyHint: 'Đầu Bếp → Lẩu Sốt Dẫn Điện (+2 mục tiêu, +20% STPT)',
    summary: 'Sét lan STPT xuyên giáp, khắc chế Gấu Trắng & Khiên Giáp Boss.',
    levels: {
      '1': {
        level: '1',
        upgradeCost: 95,
        totalCost: 95,
        title: 'Kỳ Lân Sấm Sét Cấp 1',
        desc: 'Sét nhảy 3 mục tiêu, giảm 15% ST mỗi lần nhảy.',
        damage: 28,
        dmgType: 'magic',
        aps: 0.85,
        range: 4.6,
        chainTargets: 3,
        chainDecay: 0.15,
      },
      '2': {
        level: '2',
        upgradeCost: 115,
        totalCost: 210,
        title: 'Kỳ Lân Sấm Sét Cấp 2',
        desc: 'Sét nhảy 4 mục tiêu, xuyên giáp tốt trước Gấu Trắng.',
        damage: 48,
        dmgType: 'magic',
        aps: 0.95,
        range: 5.0,
        chainTargets: 4,
        chainDecay: 0.15,
      },
      '3A': {
        level: '3A',
        upgradeCost: 190,
        totalCost: 400,
        title: 'Thiên Lôi Giật Chuỗi',
        desc: 'Sét nhảy 6 (giảm 10%/lần). Gây Tê Liệt giảm 25% tốc đánh quái (3s).',
        damage: 76,
        dmgType: 'magic',
        aps: 1.1,
        range: 5.5,
        chainTargets: 6,
        chainDecay: 0.1,
      },
      '4A': {
        level: '4A',
        upgradeCost: 430,
        totalCost: 830,
        title: 'Đại Sư Thiên Lôi',
        desc: 'Sét nhảy 7 (giảm 8%/lần). Gây Tê Liệt 3.5s.',
        damage: 115,
        dmgType: 'magic',
        aps: 1.2,
        range: 6.0,
        chainTargets: 7,
        chainDecay: 0.08,
      },
      '5A': {
        level: '5A',
        upgradeCost: 760,
        totalCost: 1590,
        title: 'Lôi Đế Giáng Thế',
        desc: 'Sét nhảy 7 (giảm 9%). Mỗi 4 đòn gọi Sét Trời giáng 220 STPT (2.2 ô, choáng 1s, +45% Khiên Giáp).',
        damage: 148,
        dmgType: 'magic',
        aps: 1.24,
        range: 6.4,
        chainTargets: 7,
        chainDecay: 0.09,
        tier5Passive: 'Sét Trời giáng mỗi 4 đòn tấn công',
      },
      '3B': {
        level: '3B',
        upgradeCost: 190,
        totalCost: 400,
        title: 'Hỏa Cầu Lục Bảo Diệt Boss',
        desc: 'Nổ 1.2 ô đốt 2.5% HP tối đa/s (trần 65/s lên Boss) & +30% ST lên Khiên Giáp.',
        damage: 105,
        dmgType: 'magic',
        aps: 0.95,
        range: 5.6,
        splashRadius: 1.2,
        burnCapBoss: 65,
      },
      '4B': {
        level: '4B',
        upgradeCost: 430,
        totalCost: 830,
        title: 'Đại Sư Lục Bảo Hỏa',
        desc: 'Nổ 1.5 ô đốt 3.0% HP tối đa/s (trần 105/s lên Boss) & +45% ST lên Khiên Giáp.',
        damage: 158,
        dmgType: 'magic',
        aps: 1.05,
        range: 6.0,
        splashRadius: 1.5,
        burnCapBoss: 105,
      },
      '5B': {
        level: '5B',
        upgradeCost: 760,
        totalCost: 1590,
        title: 'Thái Dương Ngọc Lục Bảo',
        desc: 'Đốt 3.5% HP/s (trần 160/s, 4s), +60% Khiên Giáp. Phát 3 nổ Nhật Thực (120 STPT + 60 ST Chuẩn).',
        damage: 245,
        dmgType: 'magic',
        aps: 1.15,
        range: 6.4,
        splashRadius: 1.9,
        burnCapBoss: 160,
        tier5Passive: 'Nổ Nhật Thực ST Chuẩn mỗi 3 đòn',
      },
    },
  },

  deer: {
    type: 'deer',
    name: 'Hươu Băng Giá',
    shortName: 'Hươu',
    category: 'magic',
    categoryLabel: 'Khống chế',
    cost: 85,
    iconColor: '#38bdf8',
    synergyHint: 'Thỏ / Sóc → Băng Giòn Phá Giáp (+25% Chí mạng)',
    summary: 'Phóng bông tuyết STPT làm chậm & đóng băng cả cụm quái.',
    levels: {
      '1': {
        level: '1',
        upgradeCost: 85,
        totalCost: 85,
        title: 'Hươu Băng Giá Cấp 1',
        desc: 'Bông tuyết nổ 1.6 ô làm chậm 30% trong 2.5s.',
        damage: 16,
        dmgType: 'magic',
        aps: 0.9,
        range: 4.4,
        splashRadius: 1.6,
        slowPct: 0.3,
        slowDur: 2.5,
      },
      '2': {
        level: '2',
        upgradeCost: 105,
        totalCost: 190,
        title: 'Hươu Băng Giá Cấp 2',
        desc: 'Nổ 1.9 ô làm chậm 40% trong 3.0s.',
        damage: 28,
        dmgType: 'magic',
        aps: 1.0,
        range: 4.8,
        splashRadius: 1.9,
        slowPct: 0.4,
        slowDur: 3.0,
      },
      '3A': {
        level: '3A',
        upgradeCost: 180,
        totalCost: 370,
        title: 'Bão Tuyết Đóng Cứng',
        desc: 'Đủ 4 điểm Băng đóng băng quái thường 2.0s (Boss chậm 35% & nhận +20% ST).',
        damage: 46,
        dmgType: 'magic',
        aps: 1.0,
        range: 4.8,
        splashRadius: 2.2,
        slowPct: 0.45,
        slowDur: 3.0,
      },
      '4A': {
        level: '4A',
        upgradeCost: 390,
        totalCost: 760,
        title: 'Đại Sư Băng Phong',
        desc: 'Chậm 50% (3.4s). Đủ 3 điểm đóng băng 2.3s (Boss nhận +25% ST trong 3.5s).',
        damage: 72,
        dmgType: 'magic',
        aps: 1.12,
        range: 5.3,
        splashRadius: 2.5,
        slowPct: 0.5,
        slowDur: 3.4,
      },
      '5A': {
        level: '5A',
        upgradeCost: 700,
        totalCost: 1460,
        title: 'Băng Hoàng Tuyệt Đối',
        desc: 'Chậm 58% (3.8s). Đủ 3 điểm nổ Băng Hà (150 STPT, 2.4 ô), đóng băng 2.6s (Boss +30% ST 4s).',
        damage: 118,
        dmgType: 'magic',
        aps: 1.25,
        range: 5.8,
        splashRadius: 2.8,
        slowPct: 0.58,
        slowDur: 3.8,
        tier5Passive: 'Vỡ Băng Hà 150 STPT diện rộng',
      },
      '3B': {
        level: '3B',
        upgradeCost: 180,
        totalCost: 370,
        title: 'Hàn Khí Thấm Giáp',
        desc: 'Vùng lạnh rộng 2.6 ô chậm 55% và giảm 30% Kháng Phép.',
        damage: 40,
        dmgType: 'magic',
        aps: 1.0,
        range: 4.8,
        splashRadius: 2.6,
        slowPct: 0.55,
        slowDur: 3.5,
        mrShred: 0.3,
      },
      '4B': {
        level: '4B',
        upgradeCost: 390,
        totalCost: 760,
        title: 'Đại Sư Hàn Khí',
        desc: 'Vùng lạnh 3.0 ô chậm 60% (4.0s) và giảm 40% Kháng Phép (4.5s).',
        damage: 65,
        dmgType: 'magic',
        aps: 1.12,
        range: 5.3,
        splashRadius: 3.0,
        slowPct: 0.6,
        slowDur: 4.0,
        mrShred: 0.4,
      },
      '5B': {
        level: '5B',
        upgradeCost: 700,
        totalCost: 1460,
        title: 'Vực Thẳm Vĩnh Cửu',
        desc: 'Vùng 3.4 ô chậm 65%, giảm 52% KP, +18% STPT nhận & cộng thêm 3% HP tối đa STPT (trần 110).',
        damage: 108,
        dmgType: 'magic',
        aps: 1.25,
        range: 5.8,
        splashRadius: 3.4,
        slowPct: 0.65,
        slowDur: 4.5,
        mrShred: 0.52,
        tier5Passive: 'Giảm 52% KP + 3% HP tối đa STPT',
      },
    },
  },

  barracks: {
    type: 'barracks',
    name: 'Đồn Gác Trâu & Dê',
    shortName: 'Đồn Gác',
    category: 'melee',
    categoryLabel: 'Cận chiến',
    cost: 80,
    iconColor: '#10b981',
    synergyHint: 'Nông Trại / Đầu Bếp → Pháo Đài Bất Khuất (+25% HP, +15 Giáp)',
    summary: 'Triệu hồi chiến binh chặn đường tại cờ Rally [R], tự hồi sinh.',
    levels: {
      '1': {
        level: '1',
        upgradeCost: 80,
        totalCost: 80,
        title: 'Đồn Gác Cấp 1',
        desc: '2 Trâu (180 HP, 25 Giáp) chặn quái tại cờ Rally.',
        unitCount: 2,
        unitKind: 'buffalo',
        unitHp: 180,
        unitArmor: 25,
        unitDmg: 14,
        unitAps: 1.0,
        unitBlock: 1,
        respawnSec: 8.0,
        range: 4.5,
      },
      '2': {
        level: '2',
        upgradeCost: 100,
        totalCost: 180,
        title: 'Đồn Gác Cấp 2',
        desc: '2 Trâu (310 HP, 45 Giáp) chịu đòn trước Hổ Răng Kiếm.',
        unitCount: 2,
        unitKind: 'buffalo',
        unitHp: 310,
        unitArmor: 45,
        unitDmg: 24,
        unitAps: 1.1,
        unitBlock: 1,
        respawnSec: 7.0,
        range: 4.5,
      },
      '3A': {
        level: '3A',
        upgradeCost: 175,
        totalCost: 355,
        title: 'Thiết Giáp Trâu Khiên Thành',
        desc: '2 Trâu (560 HP, 90 Giáp, chặn 2), phản 20% ST, miễn choáng Boss 1/12s.',
        unitCount: 2,
        unitKind: 'buffalo',
        unitHp: 560,
        unitArmor: 90,
        unitDmg: 36,
        unitAps: 1.1,
        unitBlock: 2,
        respawnSec: 6.5,
        range: 4.5,
      },
      '4A': {
        level: '4A',
        upgradeCost: 385,
        totalCost: 740,
        title: 'Đại Sư Hộ Thành Trâu Thép',
        desc: '2 Trâu (880 HP, 135 Giáp, chặn 2), phản 28% ST, miễn choáng Boss 1/9s.',
        unitCount: 2,
        unitKind: 'buffalo',
        unitHp: 880,
        unitArmor: 135,
        unitDmg: 56,
        unitAps: 1.2,
        unitBlock: 2,
        respawnSec: 5.8,
        range: 4.5,
      },
      '5A': {
        level: '5A',
        upgradeCost: 690,
        totalCost: 1430,
        title: 'Bất Tử Thần Ngưu',
        desc: '2 Trâu (1350 HP, 180 Giáp, chặn 3). Hào quang +30 Giáp & +18 HP/s đồng minh (3.2 ô), Dậm Đất 110 STVL.',
        unitCount: 2,
        unitKind: 'buffalo',
        unitHp: 1350,
        unitArmor: 180,
        unitDmg: 88,
        unitAps: 1.3,
        unitBlock: 3,
        respawnSec: 5.0,
        range: 4.5,
        tier5Passive: 'Hào quang giáp bảo vệ & Dậm Đất AoE',
      },
      '3B': {
        level: '3B',
        upgradeCost: 175,
        totalCost: 355,
        title: 'Biệt Đội Dê Thương Thủ',
        desc: '3 Dê đâm gây thêm 5% HP hiện tại Sát thương Chuẩn (trần 45/đòn).',
        unitCount: 3,
        unitKind: 'goat',
        unitHp: 320,
        unitArmor: 40,
        unitDmg: 38,
        unitAps: 1.45,
        unitBlock: 1,
        respawnSec: 5.5,
        range: 4.5,
      },
      '4B': {
        level: '4B',
        upgradeCost: 385,
        totalCost: 740,
        title: 'Đại Sư Thương Thủ Núi',
        desc: '3 Dê (500 HP, 65 Giáp) gây thêm 6.5% HP hiện tại ST Chuẩn (trần 75/đòn).',
        unitCount: 3,
        unitKind: 'goat',
        unitHp: 500,
        unitArmor: 65,
        unitDmg: 60,
        unitAps: 1.6,
        unitBlock: 1,
        respawnSec: 4.8,
        range: 4.5,
      },
      '5B': {
        level: '5B',
        upgradeCost: 690,
        totalCost: 1430,
        title: 'Quân Đoàn Dê Thánh Thương',
        desc: '3 Dê (720 HP, 90 Giáp, chặn 2), +7% HP hiện tại ST Chuẩn (trần 110), phá 25% Giáp & hút 12% máu.',
        unitCount: 3,
        unitKind: 'goat',
        unitHp: 720,
        unitArmor: 90,
        unitDmg: 76,
        unitAps: 1.68,
        unitBlock: 2,
        respawnSec: 4.5,
        range: 4.5,
        tier5Passive: 'Phá 25% Giáp + Hút 12% máu mỗi đòn',
      },
    },
  },

  chef: {
    type: 'chef',
    name: 'Đầu Bếp Gấu Trúc',
    shortName: 'Đầu Bếp',
    category: 'support',
    categoryLabel: 'AoE Dính',
    cost: 90,
    iconColor: '#f59e0b',
    synergyHint: 'Kỳ Lân → Lẩu Sốt Dẫn Điện | Đồn Gác → Pháo Đài Bất Khuất',
    summary: 'Ném mật ong/nồi lẩu/bánh kem tạo vũng dính chân & hỗ trợ đồng đội.',
    levels: {
      '1': {
        level: '1',
        upgradeCost: 90,
        totalCost: 90,
        title: 'Đầu Bếp Cấp 1',
        desc: 'Vũng mật ong 1.8 ô chậm 30%, giảm 20% ST quái cận chiến.',
        damage: 14,
        dmgType: 'magic',
        aps: 0.55,
        range: 4.4,
        splashRadius: 1.8,
        slowPct: 0.3,
        puddleDur: 4.0,
        enemyDmgReduce: 0.2,
      },
      '2': {
        level: '2',
        upgradeCost: 110,
        totalCost: 200,
        title: 'Đầu Bếp Cấp 2',
        desc: 'Vũng rộng 2.1 ô chậm 38%, giảm 30% ST quái.',
        damage: 24,
        dmgType: 'magic',
        aps: 0.6,
        range: 4.8,
        splashRadius: 2.1,
        slowPct: 0.38,
        puddleDur: 4.5,
        enemyDmgReduce: 0.3,
      },
      '3A': {
        level: '3A',
        upgradeCost: 185,
        totalCost: 385,
        title: 'Nồi Lẩu Ớt Siêu Cay',
        desc: 'Đốt 28 STPT/s, chậm 35%, áp Cay Xé Lưỡi (+20% mọi sát thương nhận).',
        damage: 36,
        dmgType: 'magic',
        aps: 0.6,
        range: 4.8,
        splashRadius: 2.5,
        slowPct: 0.35,
        puddleDur: 5.0,
        enemyDmgReduce: 0.3,
      },
      '4A': {
        level: '4A',
        upgradeCost: 410,
        totalCost: 795,
        title: 'Đại Sư Hỏa Lẩu',
        desc: 'Đốt 50 STPT/s, chậm 42%, Cay Xé Lưỡi +26% mọi sát thương nhận.',
        damage: 58,
        dmgType: 'magic',
        aps: 0.7,
        range: 5.2,
        splashRadius: 2.8,
        slowPct: 0.42,
        puddleDur: 5.5,
        enemyDmgReduce: 0.36,
      },
      '5A': {
        level: '5A',
        upgradeCost: 730,
        totalCost: 1525,
        title: 'Vua Lẩu Long Vương',
        desc: 'Đốt 85 STPT/s, Siêu Cay +32% mọi ST & Hơi Nước phá 20% Giáp + 20% KP (4s).',
        damage: 96,
        dmgType: 'magic',
        aps: 0.8,
        range: 5.6,
        splashRadius: 3.1,
        slowPct: 0.48,
        puddleDur: 6.0,
        enemyDmgReduce: 0.42,
        tier5Passive: 'Phá song giáp & +32% mọi sát thương',
      },
      '3B': {
        level: '3B',
        upgradeCost: 185,
        totalCost: 385,
        title: 'Đại Tiệc Bánh Kem Hồi Phục',
        desc: 'Chậm 42%, mù -40% lực đấm quái + hồi 8% HP tối đa cận chiến mỗi lần ném.',
        damage: 30,
        dmgType: 'magic',
        aps: 0.6,
        range: 4.8,
        splashRadius: 2.5,
        slowPct: 0.42,
        puddleDur: 5.0,
        enemyDmgReduce: 0.4,
      },
      '4B': {
        level: '4B',
        upgradeCost: 410,
        totalCost: 795,
        title: 'Đại Sư Tiệc Ngọt',
        desc: 'Chậm 48%, mù -48% lực đấm quái + hồi 13% HP tối đa cận chiến.',
        damage: 48,
        dmgType: 'magic',
        aps: 0.7,
        range: 5.2,
        splashRadius: 2.8,
        slowPct: 0.48,
        puddleDur: 5.5,
        enemyDmgReduce: 0.48,
      },
      '5B': {
        level: '5B',
        upgradeCost: 730,
        totalCost: 1525,
        title: 'Hoàng Gia Bánh Thần',
        desc: 'Chậm 55%, mù -55%, hồi 18% HP cận chiến, -1.0s hồi sinh & buff +10% ST tháp gần (4.2 ô).',
        damage: 82,
        dmgType: 'magic',
        aps: 0.8,
        range: 5.6,
        splashRadius: 3.2,
        slowPct: 0.55,
        puddleDur: 6.0,
        enemyDmgReduce: 0.55,
        dmgAmpAura: 0.1,
        tier5Passive: 'Giảm hồi sinh + Buff +10% ST quanh mình',
      },
    },
  },

  farm: {
    type: 'farm',
    name: 'Nông Trại Bò Sữa',
    shortName: 'Nông Trại',
    category: 'support',
    categoryLabel: 'Kinh tế',
    cost: 110,
    iconColor: '#eab308',
    synergyHint: 'Đồn Gác → Pháo Đài Bất Khuất (+25% HP, +15 Giáp)',
    summary: 'Sinh vàng định kỳ & hồi máu cận chiến. Tối đa 2 trạm / người.',
    levels: {
      '1': {
        level: '1',
        upgradeCost: 110,
        totalCost: 110,
        title: 'Nông Trại Cấp 1',
        desc: '12G/12s, +20G cuối Wave, hồi 5 HP/s cận chiến (4.0 ô).',
        incomeGold: 12,
        incomeInterval: 12,
        waveBonus: 20,
        healPerSec: 5,
        healRadius: 4.0,
        range: 4.0,
      },
      '2': {
        level: '2',
        upgradeCost: 140,
        totalCost: 250,
        title: 'Nông Trại Cấp 2',
        desc: '24G/10s, +52G cuối Wave, hồi 10 HP/s cận chiến (4.5 ô).',
        incomeGold: 24,
        incomeInterval: 10,
        waveBonus: 52,
        healPerSec: 10,
        healRadius: 4.5,
        range: 4.5,
      },
      '3A': {
        level: '3A',
        upgradeCost: 210,
        totalCost: 460,
        title: 'Hợp Tác Xã Chia Vàng',
        desc: '42G/9s, +90G cuối Wave, tặng thêm +25% cổ tức Vàng cho đồng đội!',
        incomeGold: 42,
        incomeInterval: 9,
        waveBonus: 90,
        healPerSec: 10,
        healRadius: 4.5,
        allyDividend: 0.25,
        range: 4.5,
      },
      '4A': {
        level: '4A',
        upgradeCost: 460,
        totalCost: 920,
        title: 'Đại Sư Thương Hội Vàng',
        desc: '64G/8.5s, +145G cuối Wave, +30% cổ tức đồng đội, hồi 16 HP/s (5.0 ô).',
        incomeGold: 64,
        incomeInterval: 8.5,
        waveBonus: 145,
        healPerSec: 16,
        healRadius: 5.0,
        allyDividend: 0.3,
        range: 5.0,
      },
      '5A': {
        level: '5A',
        upgradeCost: 780,
        totalCost: 1700,
        title: 'Đế Chế Hoàng Kim',
        desc: '96G/8s, +220G cuối Wave, +35% cổ tức. Hào quang +10% vàng thưởng quái chết (5.5 ô).',
        incomeGold: 96,
        incomeInterval: 8,
        waveBonus: 220,
        healPerSec: 24,
        healRadius: 5.5,
        allyDividend: 0.35,
        range: 5.5,
        tier5Passive: 'Hào quang +10% Vàng thưởng diệt quái',
      },
      '3B': {
        level: '3B',
        upgradeCost: 210,
        totalCost: 460,
        title: 'Vườn Thảo Dược Hồi Sinh',
        desc: '28G/9.5s, +60G cuối Wave, hồi 20 HP/s & giảm 30% hồi sinh Đồn Gác (5.2 ô).',
        incomeGold: 28,
        incomeInterval: 9.5,
        waveBonus: 60,
        healPerSec: 20,
        healRadius: 5.2,
        respawnCut: 0.3,
        range: 5.2,
      },
      '4B': {
        level: '4B',
        upgradeCost: 460,
        totalCost: 920,
        title: 'Đại Sư Vườn Trường Sinh',
        desc: '44G/9s, +100G cuối Wave, hồi 34 HP/s & giảm 38% hồi sinh Đồn Gác (5.8 ô).',
        incomeGold: 44,
        incomeInterval: 9,
        waveBonus: 100,
        healPerSec: 34,
        healRadius: 5.8,
        respawnCut: 0.38,
        range: 5.8,
      },
      '5B': {
        level: '5B',
        upgradeCost: 780,
        totalCost: 1700,
        title: 'Thánh Địa Sinh Mệnh',
        desc: '66G/8.5s, +155G cuối Wave, hồi 55 HP/s (-45% HS), hồi +1 HP Cổng mỗi Wave & xung +40 HP/4s.',
        incomeGold: 66,
        incomeInterval: 8.5,
        waveBonus: 155,
        healPerSec: 55,
        healRadius: 6.4,
        respawnCut: 0.45,
        range: 6.4,
        tier5Passive: 'Hồi +1 HP Cổng cuối Wave + Xung Sinh Mệnh',
      },
    },
  },

  elephant: {
    type: 'elephant',
    name: 'Nhạc Trưởng Voi Kèn',
    shortName: 'Voi Kèn',
    category: 'support',
    categoryLabel: 'Buff Aura',
    cost: 100,
    iconColor: '#06b6d4',
    synergyHint: 'Mọi tháp đồng đội → Khúc Khải Hoàn (+Tốc đánh, đòn 5 +15% ST Chuẩn)',
    summary: 'Buff tốc đánh/tầm (mạnh hơn cho đồng đội) & sóng âm đẩy lùi.',
    levels: {
      '1': {
        level: '1',
        upgradeCost: 100,
        totalCost: 100,
        title: 'Voi Kèn Cấp 1',
        desc: '+15% / +25% tốc đánh (mình/đồng đội), +8% tầm, sóng âm 12 STPT đẩy 1.0 ô.',
        range: 3.5,
        hasteSelf: 0.15,
        hasteAlly: 0.25,
        rangeBuff: 0.08,
        waveInterval: 5.5,
        waveDmg: 12,
        knockbackDist: 1.0,
      },
      '2': {
        level: '2',
        upgradeCost: 120,
        totalCost: 220,
        title: 'Voi Kèn Cấp 2',
        desc: '+20% / +35% tốc đánh, +12% tầm, sóng âm 22 STPT đẩy 1.2 ô.',
        range: 4.0,
        hasteSelf: 0.2,
        hasteAlly: 0.35,
        rangeBuff: 0.12,
        waveInterval: 5.0,
        waveDmg: 22,
        knockbackDist: 1.2,
      },
      '3A': {
        level: '3A',
        upgradeCost: 195,
        totalCost: 415,
        title: 'Giao Hưởng Siêu Tốc',
        desc: '+28% / +45% tốc đánh, +15% tầm; quái chết trong vùng giảm 0.5s hồi Ultimate!',
        range: 4.8,
        hasteSelf: 0.28,
        hasteAlly: 0.45,
        rangeBuff: 0.15,
        waveInterval: 5.0,
        waveDmg: 28,
        knockbackDist: 1.2,
      },
      '4A': {
        level: '4A',
        upgradeCost: 420,
        totalCost: 835,
        title: 'Đại Sư Giao Hưởng',
        desc: '+36% / +56% tốc, +20% tầm, +12% ST toàn vùng. Quái chết giảm 0.65s hồi Ult.',
        range: 5.3,
        hasteSelf: 0.36,
        hasteAlly: 0.56,
        rangeBuff: 0.2,
        dmgAmpAura: 0.12,
        waveInterval: 4.5,
        waveDmg: 45,
        knockbackDist: 1.4,
      },
      '5A': {
        level: '5A',
        upgradeCost: 760,
        totalCost: 1595,
        title: 'Bản Giao Hưởng Tối Thượng',
        desc: '+45% / +68% tốc, +25% tầm, khuếch đại +24% ST toàn vùng! Khúc Khải Hoàn lên 22% ST Chuẩn.',
        range: 6.0,
        hasteSelf: 0.45,
        hasteAlly: 0.68,
        rangeBuff: 0.25,
        dmgAmpAura: 0.24,
        waveInterval: 4.0,
        waveDmg: 75,
        knockbackDist: 1.6,
        tier5Passive: 'Khuếch đại +24% ST toàn vùng',
      },
      '3B': {
        level: '3B',
        upgradeCost: 195,
        totalCost: 415,
        title: 'Sóng Âm Chấn Động',
        desc: 'Mỗi 3.5s: 55 STPT, đẩy 2.0 ô, xóa buff Sư Tử & kéo dài chiêu Boss +2s!',
        range: 4.2,
        hasteSelf: 0.2,
        hasteAlly: 0.35,
        rangeBuff: 0.12,
        waveInterval: 3.5,
        waveDmg: 55,
        knockbackDist: 2.0,
      },
      '4B': {
        level: '4B',
        upgradeCost: 420,
        totalCost: 835,
        title: 'Đại Sư Xung Kích Âm',
        desc: '+28% / +44% tốc, +10% ST vùng. Mỗi 3.2s: 95 STPT, đẩy 2.3 ô, Boss CD +2.5s.',
        range: 4.7,
        hasteSelf: 0.28,
        hasteAlly: 0.44,
        rangeBuff: 0.16,
        dmgAmpAura: 0.1,
        waveInterval: 3.2,
        waveDmg: 95,
        knockbackDist: 2.3,
      },
      '5B': {
        level: '5B',
        upgradeCost: 760,
        totalCost: 1595,
        title: 'Kèn Thần Rung Chuyển',
        desc: '+35% / +52% tốc, +15% ST vùng. Mỗi 2.8s: 155 STPT, đẩy 2.7 ô, choáng 0.7s & +20% ST nhận (3.5s).',
        range: 5.4,
        hasteSelf: 0.35,
        hasteAlly: 0.52,
        rangeBuff: 0.2,
        dmgAmpAura: 0.15,
        waveInterval: 2.8,
        waveDmg: 155,
        knockbackDist: 2.7,
        tier5Passive: 'Sóng âm choáng + +20% ST nhận',
      },
    },
  },
};
