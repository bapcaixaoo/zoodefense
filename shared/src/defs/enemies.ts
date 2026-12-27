export interface EnemyDef {
  typeIdx: number;
  key: string;
  name: string;
  model: string;
  isBoss: boolean;
  bossNum?: 1 | 2 | 3 | 4;
  scale: number;
  introWave: number;
  baseHp: number;
  armor: number;
  mr: number;
  speed: number; // grid cells / sec
  meleeDmg: number;
  meleeAps: number;
  gold: number; // total gold per kill (split 50/50 in co-op)
  gateDmg: number;
  roleTip: string;
  // Boss optional
  bossRewardPerPlayer?: number;
  physShieldBase?: number;
  magicShieldBase?: number;
}

export const ENEMY_DEFS: readonly EnemyDef[] = [
  {
    typeIdx: 0,
    key: 'hyena',
    name: 'Linh Cẩu Đói',
    model: 'animal-hyena.glb',
    isBoss: false,
    scale: 1.0,
    introWave: 1,
    baseHp: 90,
    armor: 10,
    mr: 10,
    speed: 1.8,
    meleeDmg: 10,
    meleeAps: 1.0,
    gold: 10,
    gateDmg: 1,
    roleTip: 'Quái thường đi bầy. Trị bằng Pháo AoE / Sét lan.',
  },
  {
    typeIdx: 1,
    key: 'fox',
    name: 'Cáo Chớp',
    model: 'animal-fox.glb',
    isBoss: false,
    scale: 0.92,
    introWave: 3,
    baseHp: 65,
    armor: 0,
    mr: 15,
    speed: 3.1,
    meleeDmg: 8,
    meleeAps: 1.2,
    gold: 12,
    gateDmg: 1,
    roleTip: 'Chạy siêu nhanh. Cần Đồn Gác chặn / Hươu Băng / Đầu Bếp.',
  },
  {
    typeIdx: 2,
    key: 'polar',
    name: 'Gấu Trắng Giáp Băng',
    model: 'animal-polar.glb',
    isBoss: false,
    scale: 1.28,
    introWave: 4,
    baseHp: 260,
    armor: 160,
    mr: 10,
    speed: 1.25,
    meleeDmg: 22,
    meleeAps: 0.8,
    gold: 20,
    gateDmg: 1,
    roleTip: 'Giảm 61.5% STVL! Trị bằng STPT (Kỳ Lân, Hươu, Sóc 3B).',
  },
  {
    typeIdx: 3,
    key: 'eagle',
    name: 'Đại Bàng Hộ Phù',
    model: 'animal-eagle.glb',
    isBoss: false,
    scale: 1.1,
    introWave: 6,
    baseHp: 180,
    armor: 15,
    mr: 160,
    speed: 2.35,
    meleeDmg: 16,
    meleeAps: 1.0,
    gold: 18,
    gateDmg: 1,
    roleTip: 'Giảm 61.5% STPT! Trị bằng STVL (Thỏ, Sóc, Dê Thương).',
  },
  {
    typeIdx: 4,
    key: 'hog',
    name: 'Heo Rừng Húc Đá',
    model: 'animal-hog.glb',
    isBoss: false,
    scale: 1.22,
    introWave: 7,
    baseHp: 420,
    armor: 50,
    mr: 30,
    speed: 1.3,
    meleeDmg: 48,
    meleeAps: 0.75,
    gold: 28,
    gateDmg: 1,
    roleTip: 'Tanker đấm đau, mỗi 4 đòn choáng cận chiến 0.5s.',
  },
  {
    typeIdx: 5,
    key: 'tiger',
    name: 'Hổ Răng Kiếm',
    model: 'animal-tiger.glb',
    isBoss: false,
    scale: 1.15,
    introWave: 8,
    baseHp: 240,
    armor: 35,
    mr: 80,
    speed: 2.2,
    meleeDmg: 32,
    meleeAps: 1.6,
    gold: 24,
    gateDmg: 1,
    roleTip: 'Sát thủ cận chiến chém nhanh. Trị bằng Thỏ + Làm chậm.',
  },
  {
    typeIdx: 6,
    key: 'lion',
    name: 'Sư Tử Đầu Đàn',
    model: 'animal-lion.glb',
    isBoss: false,
    scale: 1.32,
    introWave: 9,
    baseHp: 340,
    armor: 40,
    mr: 60,
    speed: 1.5,
    meleeDmg: 24,
    meleeAps: 0.9,
    gold: 32,
    gateDmg: 2,
    roleTip: 'Mỗi 5s gầm tăng +30% tốc & hồi 12% HP trong 3.0 ô. Xóa bằng Voi 3B.',
  },
  {
    typeIdx: 7,
    key: 'yeti',
    name: 'Quái Thú Yeti',
    model: 'animal-yeti.glb',
    isBoss: false,
    scale: 1.48,
    introWave: 11,
    baseHp: 780,
    armor: 90,
    mr: 90,
    speed: 1.05,
    meleeDmg: 55,
    meleeAps: 0.7,
    gold: 45,
    gateDmg: 2,
    roleTip: 'Siêu Tanker (-2 HP cổng). Cần Co-op Synergy phá giáp + đốt % HP.',
  },
  // 4 Bosses
  {
    typeIdx: 8,
    key: 'boss1',
    name: 'LÂM TẶC BÚA TẠ',
    model: 'character-worker.glb',
    isBoss: true,
    bossNum: 1,
    scale: 2.8,
    introWave: 5,
    baseHp: 2800,
    armor: 60,
    mr: 20,
    speed: 0.85,
    meleeDmg: 75,
    meleeAps: 0.8,
    gold: 0,
    gateDmg: 10,
    bossRewardPerPlayer: 180,
    physShieldBase: 900,
    roleTip: '60% HP bật Khiên Giáp 900 (-80% STVL, +150% STPT). Quét cưa hất văng mỗi 10s.',
  },
  {
    typeIdx: 9,
    key: 'boss2',
    name: 'THỢ SĂN BÓNG ĐÊM',
    model: 'character-raider.glb',
    isBoss: true,
    bossNum: 2,
    scale: 3.2,
    introWave: 10,
    baseHp: 9400,
    armor: 45,
    mr: 90,
    speed: 0.95,
    meleeDmg: 95,
    meleeAps: 0.9,
    gold: 0,
    gateDmg: 10,
    bossRewardPerPlayer: 260,
    magicShieldBase: 2200,
    roleTip: '70% & 35% HP bật Khiên Phép 2200 (-80% STPT, +150% STVL). Lưới khóa tháp mỗi 12s.',
  },
  {
    typeIdx: 10,
    key: 'boss3',
    name: 'CỖ MÁY CHẶT RỪNG MK-III',
    model: 'train-locomotive.glb',
    isBoss: true,
    bossNum: 3,
    scale: 4.6,
    introWave: 15,
    baseHp: 28000,
    armor: 110,
    mr: 90,
    speed: 0.8,
    meleeDmg: 135,
    meleeAps: 0.75,
    gold: 0,
    gateDmg: 10,
    bossRewardPerPlayer: 450,
    physShieldBase: 5000,
    magicShieldBase: 5000,
    roleTip: '75% HP Khiên Giáp, 35% HP Khiên Phép (5000). Train Ram mỗi 14s + khói mù giảm tầm.',
  },
  {
    typeIdx: 11,
    key: 'boss4',
    name: 'MECHA TITAN-X',
    model: 'character-robot.glb',
    isBoss: true,
    bossNum: 4,
    scale: 3.6,
    introWave: 20,
    baseHp: 92000,
    armor: 130,
    mr: 130,
    speed: 0.72,
    meleeDmg: 185,
    meleeAps: 0.8,
    gold: 0,
    gateDmg: 10,
    bossRewardPerPlayer: 500,
    physShieldBase: 8500,
    magicShieldBase: 8500,
    roleTip: '70% & 30% HP bật Khiên Song Hệ (8500). Drone đóng băng 2 tháp. Phá nhanh bằng Sync Ultimate!',
  },
];

export const ENEMY_BY_TYPE: Record<number, EnemyDef> = Object.fromEntries(
  ENEMY_DEFS.map((d) => [d.typeIdx, d]),
);

export function getScaledEnemyMaxHp(typeIdx: number, wave: number, isSolo: boolean): number {
  const def = ENEMY_DEFS[typeIdx] ?? ENEMY_DEFS[0];
  const soloMult = isSolo ? 0.75 : 1.0;
  if (def.isBoss) {
    const endlessMult = wave > 20 ? 1 + (0.28 * (wave - 20)) / 5 : 1.0;
    return Math.round(def.baseHp * soloMult * endlessMult);
  }
  const waveSteps = Math.max(0, wave - def.introWave);
  const lateSteps = Math.max(0, wave - 10);
  const lateMult = lateSteps > 0 ? 1 + 0.065 * lateSteps + 0.008 * lateSteps * lateSteps : 1.0;
  const scaled = def.baseHp * (1 + 0.07 * waveSteps) * lateMult * soloMult;
  return Math.round(scaled);
}

export function getScaledBossShield(
  baseShield: number,
  isBoss4: boolean,
  isSolo: boolean,
): number {
  if (!isSolo) return baseShield;
  return Math.round(baseShield * (isBoss4 ? 0.65 : 0.75));
}
