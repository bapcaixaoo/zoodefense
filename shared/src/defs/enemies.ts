export interface EnemyDef {
  typeIdx: number;
  key: string;
  name: string;
  model: string;
  isBoss: boolean;
  isElite?: boolean;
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
    scale: 0.60, // 0.6x shrunk swarm scale
    introWave: 1,
    baseHp: 95,
    armor: 12,
    mr: 12,
    speed: 1.95,
    meleeDmg: 11,
    meleeAps: 1.0,
    gold: 6,
    gateDmg: 1,
    roleTip: 'Quái thường đi bầy đông. Trị bằng Pháo AoE / Sét lan.',
  },
  {
    typeIdx: 1,
    key: 'fox',
    name: 'Cáo Chớp',
    model: 'animal-fox.glb',
    isBoss: false,
    scale: 0.55,
    introWave: 3,
    baseHp: 72,
    armor: 5,
    mr: 18,
    speed: 3.3,
    meleeDmg: 9,
    meleeAps: 1.25,
    gold: 7,
    gateDmg: 1,
    roleTip: 'Chạy siêu nhanh bọc hậu. Cần Đồn Gác chặn / Hươu Băng / Đầu Bếp.',
  },
  {
    typeIdx: 2,
    key: 'polar',
    name: 'Gấu Trắng Giáp Băng',
    model: 'animal-polar.glb',
    isBoss: false,
    scale: 0.77,
    introWave: 4,
    baseHp: 290,
    armor: 165,
    mr: 15,
    speed: 1.35,
    meleeDmg: 24,
    meleeAps: 0.8,
    gold: 11,
    gateDmg: 1,
    roleTip: 'Giảm 62% STVL! Trị bằng STPT (Kỳ Lân, Hươu, Sóc B).',
  },
  {
    typeIdx: 3,
    key: 'eagle',
    name: 'Đại Bàng Hộ Phù',
    model: 'animal-eagle.glb',
    isBoss: false,
    scale: 0.66,
    introWave: 6,
    baseHp: 205,
    armor: 18,
    mr: 165,
    speed: 2.5,
    meleeDmg: 18,
    meleeAps: 1.05,
    gold: 10,
    gateDmg: 1,
    roleTip: 'Giảm 62% STPT! Trị bằng STVL (Thỏ, Sóc, Dê Thương).',
  },
  {
    typeIdx: 4,
    key: 'hog',
    name: 'Heo Rừng Húc Đá',
    model: 'animal-hog.glb',
    isBoss: false,
    isElite: true,
    scale: 0.73,
    introWave: 7,
    baseHp: 490,
    armor: 60,
    mr: 38,
    speed: 1.4,
    meleeDmg: 54,
    meleeAps: 0.8,
    gold: 15,
    gateDmg: 1,
    roleTip: 'Elite Tanker đấm đau, mỗi 4 đòn choáng cận chiến 0.5s.',
  },
  {
    typeIdx: 5,
    key: 'tiger',
    name: 'Hổ Răng Kiếm',
    model: 'animal-tiger.glb',
    isBoss: false,
    scale: 0.69,
    introWave: 8,
    baseHp: 275,
    armor: 42,
    mr: 88,
    speed: 2.35,
    meleeDmg: 36,
    meleeAps: 1.65,
    gold: 13,
    gateDmg: 1,
    roleTip: 'Sát thủ cận chiến chém nhanh. Trị bằng Thỏ + Làm chậm.',
  },
  {
    typeIdx: 6,
    key: 'lion',
    name: 'Sư Tử Đầu Đàn',
    model: 'animal-lion.glb',
    isBoss: false,
    isElite: true,
    scale: 0.79,
    introWave: 9,
    baseHp: 410,
    armor: 50,
    mr: 70,
    speed: 1.58,
    meleeDmg: 28,
    meleeAps: 0.95,
    gold: 18,
    gateDmg: 2,
    roleTip: 'Elite: Mỗi 5s gầm tăng +30% tốc & hồi 12% HP trong 3.0 ô. Xóa bằng Voi 3B+.',
  },
  {
    typeIdx: 7,
    key: 'yeti',
    name: 'Quái Thú Yeti',
    model: 'animal-yeti.glb',
    isBoss: false,
    isElite: true,
    scale: 0.89,
    introWave: 11,
    baseHp: 940,
    armor: 105,
    mr: 105,
    speed: 1.15,
    meleeDmg: 65,
    meleeAps: 0.75,
    gold: 24,
    gateDmg: 2,
    roleTip: 'Siêu Tanker Elite (-2 HP cổng). Cần Synergy phá giáp, đốt % HP & Ấn Săn Boss.',
  },
  // 4 Imposing Bosses (large scale 3.2x – 4.8x contrasting against 0.6x swarms!)
  {
    typeIdx: 8,
    key: 'boss1',
    name: 'LÂM TẶC BÚA TẠ',
    model: 'character-worker.glb',
    isBoss: true,
    bossNum: 1,
    scale: 3.2,
    introWave: 5,
    baseHp: 5200,
    armor: 75,
    mr: 25,
    speed: 0.92,
    meleeDmg: 85,
    meleeAps: 0.85,
    gold: 0,
    gateDmg: 10,
    bossRewardPerPlayer: 120,
    physShieldBase: 1600,
    roleTip: '60% HP bật Khiên Giáp 1600 (-80% STVL, +150% STPT). Quét cưa hất văng mỗi 10s.',
  },
  {
    typeIdx: 9,
    key: 'boss2',
    name: 'THỢ SĂN BÓNG ĐÊM',
    model: 'character-raider.glb',
    isBoss: true,
    bossNum: 2,
    scale: 3.4,
    introWave: 10,
    baseHp: 26500,
    armor: 72,
    mr: 118,
    speed: 1.0,
    meleeDmg: 120,
    meleeAps: 0.95,
    gold: 0,
    gateDmg: 10,
    bossRewardPerPlayer: 180,
    magicShieldBase: 5800,
    roleTip: '70% & 35% HP bật Khiên Phép 5800 (-80% STPT, +150% STVL). Lưới khóa tháp & lướt bóng đêm mỗi 12s.',
  },
  {
    typeIdx: 10,
    key: 'boss3',
    name: 'CỖ MÁY CHẶT RỪNG MK-III',
    model: 'train-locomotive.glb',
    isBoss: true,
    bossNum: 3,
    scale: 4.8,
    introWave: 15,
    baseHp: 78000,
    armor: 130,
    mr: 120,
    speed: 0.9,
    meleeDmg: 155,
    meleeAps: 0.8,
    gold: 0,
    gateDmg: 10,
    bossRewardPerPlayer: 260,
    physShieldBase: 12000,
    magicShieldBase: 12000,
    roleTip: '75% HP Khiên Giáp, 35% HP Khiên Phép (12000). Train Ram mỗi 14s + khói mù giảm tầm.',
  },
  {
    typeIdx: 11,
    key: 'boss4',
    name: 'MECHA TITAN-X',
    model: 'character-robot.glb',
    isBoss: true,
    bossNum: 4,
    scale: 3.8,
    introWave: 20,
    baseHp: 260000,
    armor: 160,
    mr: 160,
    speed: 0.84,
    meleeDmg: 220,
    meleeAps: 0.85,
    gold: 0,
    gateDmg: 10,
    bossRewardPerPlayer: 0,
    physShieldBase: 26000,
    magicShieldBase: 26000,
    roleTip: '70% & 30% HP bật Khiên Song Hệ (26000). Drone đóng băng 2 tháp. Phá nhanh bằng Sync Ultimate!',
  },
];

export const ENEMY_BY_TYPE: Record<number, EnemyDef> = Object.fromEntries(
  ENEMY_DEFS.map((d) => [d.typeIdx, d]),
);

export function getScaledEnemyMaxHp(typeIdx: number, wave: number, isSolo: boolean): number {
  const def = ENEMY_DEFS[typeIdx] ?? ENEMY_DEFS[0];
  const soloMult = isSolo ? 0.68 : 1.0;
  if (def.isBoss) {
    const endlessMult = wave > 20 ? 1 + (0.35 * (wave - 20)) / 5 : 1.0;
    return Math.round(def.baseHp * soloMult * endlessMult);
  }
  const waveSteps = Math.max(0, wave - def.introWave);
  const midSteps = Math.max(0, wave - 6);
  const lateSteps = Math.max(0, wave - 12);
  const midMult = midSteps > 0 ? 1 + 0.08 * midSteps : 1.0;
  const lateMult = lateSteps > 0 ? 1 + 0.11 * lateSteps + 0.015 * lateSteps * lateSteps : 1.0;
  const scaled = def.baseHp * (1 + 0.085 * waveSteps) * midMult * lateMult * soloMult;
  return Math.round(scaled);
}

export function getScaledBossShield(
  baseShield: number,
  isBoss4: boolean,
  isSolo: boolean,
): number {
  if (!isSolo) return baseShield;
  return Math.round(baseShield * (isBoss4 ? 0.62 : 0.70));
}
