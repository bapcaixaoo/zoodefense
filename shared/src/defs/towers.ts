export type TowerType =
  | 'bunny'
  | 'squirrel'
  | 'unicorn'
  | 'deer'
  | 'barracks'
  | 'chef'
  | 'farm'
  | 'elephant';

export type TowerLevel = '1' | '2' | '3A' | '3B';

export type TowerCategory = 'phys' | 'magic' | 'melee' | 'support';

export type TargetMode = 'first' | 'strong' | 'high_hp' | 'closest';

export const SELL_REFUND_RATE = 0.75;
export const MAX_FARMS_PER_PLAYER = 2;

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
  // Elephant
  hasteSelf?: number;
  hasteAlly?: number;
  rangeBuff?: number;
  waveInterval?: number;
  waveDmg?: number;
  knockbackDist?: number;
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
        desc: '18G/10s, +35G cuối Wave, hồi 5 HP/s cận chiến (4.0 ô).',
        incomeGold: 18,
        incomeInterval: 10,
        waveBonus: 35,
        healPerSec: 5,
        healRadius: 4.0,
        range: 4.0,
      },
      '2': {
        level: '2',
        upgradeCost: 140,
        totalCost: 250,
        title: 'Nông Trại Cấp 2',
        desc: '32G/9s, +65G cuối Wave, hồi 10 HP/s cận chiến (4.5 ô).',
        incomeGold: 32,
        incomeInterval: 9,
        waveBonus: 65,
        healPerSec: 10,
        healRadius: 4.5,
        range: 4.5,
      },
      '3A': {
        level: '3A',
        upgradeCost: 210,
        totalCost: 460,
        title: 'Hợp Tác Xã Chia Vàng',
        desc: '55G/8s, +110G cuối Wave, tặng thêm +25% cổ tức Vàng cho đồng đội!',
        incomeGold: 55,
        incomeInterval: 8,
        waveBonus: 110,
        healPerSec: 10,
        healRadius: 4.5,
        range: 4.5,
      },
      '3B': {
        level: '3B',
        upgradeCost: 210,
        totalCost: 460,
        title: 'Vườn Thảo Dược Hồi Sinh',
        desc: '35G/9s, +70G cuối Wave, hồi 20 HP/s & giảm 30% hồi sinh Đồn Gác (5.2 ô).',
        incomeGold: 35,
        incomeInterval: 9,
        waveBonus: 70,
        healPerSec: 20,
        healRadius: 5.2,
        range: 5.2,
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
    },
  },
};
