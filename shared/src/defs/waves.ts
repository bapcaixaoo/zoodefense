export interface SpawnGroup {
  typeIdx: number;
  count: number;
  interval: number; // seconds between spawns
  laneMode: 'A' | 'B' | 'AB';
  delay?: number; // seconds before starting group
}

export interface WaveDef {
  wave: number;
  laneLabel: 'A' | 'B' | 'A + B';
  clearBonusPerPlayer: number;
  isBossWave: boolean;
  bossName?: string;
  tip: string;
  groups: SpawnGroup[];
}

export function getEarlyCallBonus(wave: number): number {
  if (wave <= 5) return 15;
  if (wave <= 12) return 20;
  return 30;
}

export const WAVE_DEFS: readonly WaveDef[] = [
  // Early onboarding (W1-W4)
  {
    wave: 1,
    laneLabel: 'A',
    clearBonusPerPlayer: 35,
    isBossWave: false,
    tip: 'Làm quen đặt tháp cơ bản & chia 50/50',
    groups: [{ typeIdx: 0, count: 10, interval: 1.05, laneMode: 'A' }],
  },
  {
    wave: 2,
    laneLabel: 'B',
    clearBonusPerPlayer: 40,
    isBossWave: false,
    tip: 'Phòng thủ nhánh Suối Đá (Nam)',
    groups: [{ typeIdx: 0, count: 14, interval: 0.95, laneMode: 'B' }],
  },
  {
    wave: 3,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 45,
    isBossWave: false,
    tip: 'Mới: Cáo Chớp chạy nhanh — đặt Đồn Gác / Hươu Băng',
    groups: [
      { typeIdx: 0, count: 10, interval: 0.95, laneMode: 'AB' },
      { typeIdx: 1, count: 8, interval: 0.8, laneMode: 'AB', delay: 1.8 },
    ],
  },
  {
    wave: 4,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 50,
    isBossWave: false,
    tip: 'Mới: Gấu Trắng Giáp dày — buộc xây tháp STPT',
    groups: [
      { typeIdx: 0, count: 14, interval: 0.85, laneMode: 'AB' },
      { typeIdx: 2, count: 6, interval: 1.25, laneMode: 'AB', delay: 2.0 },
    ],
  },
  // Boss 1
  {
    wave: 5,
    laneLabel: 'A',
    clearBonusPerPlayer: 60,
    isBossWave: true,
    bossName: 'LÂM TẶC BÚA TẠ',
    tip: 'BOSS 1: Phối hợp STPT phá Khiên Giáp 1600!',
    groups: [
      { typeIdx: 8, count: 1, interval: 1.0, laneMode: 'A' },
      { typeIdx: 0, count: 8, interval: 0.95, laneMode: 'A', delay: 2.5 },
      { typeIdx: 1, count: 4, interval: 0.85, laneMode: 'B', delay: 4.5 },
    ],
  },
  // Mid-game escalation (W6-W13: 1.6x–2.2x swarm density!)
  {
    wave: 6,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 55,
    isBossWave: false,
    tip: 'Mới: Đại Bàng Kháng Phép — dồn STVL',
    groups: [
      { typeIdx: 1, count: 16, interval: 0.65, laneMode: 'AB' },
      { typeIdx: 3, count: 12, interval: 0.9, laneMode: 'AB', delay: 1.2 },
    ],
  },
  {
    wave: 7,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 60,
    isBossWave: false,
    tip: 'Mới: Heo Rừng tank đau — nâng cấp Đồn Gác / Đầu Bếp',
    groups: [
      { typeIdx: 2, count: 14, interval: 0.9, laneMode: 'AB' },
      { typeIdx: 4, count: 8, interval: 1.15, laneMode: 'AB', delay: 1.8 },
      { typeIdx: 0, count: 12, interval: 0.55, laneMode: 'AB', delay: 4.0 },
    ],
  },
  {
    wave: 8,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 65,
    isBossWave: false,
    tip: 'Mới: Hổ Răng Kiếm chém nhanh — làm chậm & DPS tầm xa',
    groups: [
      { typeIdx: 3, count: 18, interval: 0.72, laneMode: 'AB' },
      { typeIdx: 5, count: 14, interval: 0.85, laneMode: 'AB', delay: 1.2 },
      { typeIdx: 1, count: 10, interval: 0.55, laneMode: 'AB', delay: 4.2 },
    ],
  },
  {
    wave: 9,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 70,
    isBossWave: false,
    tip: 'Mới: Sư Tử Đầu Đàn buff tốc & hồi máu — hạ sớm!',
    groups: [
      { typeIdx: 0, count: 18, interval: 0.55, laneMode: 'AB' },
      { typeIdx: 4, count: 12, interval: 0.9, laneMode: 'AB', delay: 1.0 },
      { typeIdx: 6, count: 8, interval: 1.15, laneMode: 'AB', delay: 2.2 },
      { typeIdx: 2, count: 8, interval: 0.85, laneMode: 'AB', delay: 4.0 },
    ],
  },
  // Boss 2
  {
    wave: 10,
    laneLabel: 'B',
    clearBonusPerPlayer: 85,
    isBossWave: true,
    bossName: 'THỢ SĂN BÓNG ĐÊM',
    tip: 'BOSS 2: Dồn STVL phá Khiên Phép 5800, cẩn thận Lưới khóa tháp!',
    groups: [
      { typeIdx: 9, count: 1, interval: 1.0, laneMode: 'B' },
      { typeIdx: 2, count: 10, interval: 0.95, laneMode: 'AB', delay: 2.2 },
      { typeIdx: 3, count: 10, interval: 0.9, laneMode: 'AB', delay: 4.2 },
      { typeIdx: 5, count: 8, interval: 0.85, laneMode: 'AB', delay: 6.0 },
    ],
  },
  {
    wave: 11,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 75,
    isBossWave: false,
    tip: 'Mới: Siêu Tanker Yeti (-2 HP cổng nếu lọt)',
    groups: [
      { typeIdx: 1, count: 24, interval: 0.48, laneMode: 'AB' },
      { typeIdx: 7, count: 8, interval: 1.15, laneMode: 'AB', delay: 1.6 },
      { typeIdx: 5, count: 14, interval: 0.72, laneMode: 'AB', delay: 3.5 },
    ],
  },
  {
    wave: 12,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 82,
    isBossWave: false,
    tip: 'Gắn Ấn Ký cho tháp C3+ & đẩy nhanh lên Cấp 4!',
    groups: [
      { typeIdx: 5, count: 20, interval: 0.62, laneMode: 'AB' },
      { typeIdx: 2, count: 18, interval: 0.72, laneMode: 'AB', delay: 1.2 },
      { typeIdx: 6, count: 8, interval: 1.1, laneMode: 'AB', delay: 2.6 },
      { typeIdx: 7, count: 6, interval: 1.2, laneMode: 'AB', delay: 4.2 },
    ],
  },
  {
    wave: 13,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 90,
    isBossWave: false,
    tip: 'Hỗn hợp Kháng Phép + Siêu Tanker quy mô lớn',
    groups: [
      { typeIdx: 3, count: 24, interval: 0.56, laneMode: 'AB' },
      { typeIdx: 4, count: 16, interval: 0.75, laneMode: 'AB', delay: 1.0 },
      { typeIdx: 7, count: 10, interval: 1.05, laneMode: 'AB', delay: 2.6 },
      { typeIdx: 6, count: 8, interval: 1.05, laneMode: 'AB', delay: 4.0 },
    ],
  },
  // Late-game massive sieges (W14-W20: 65–115+ enemies/wave!)
  {
    wave: 14,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 95,
    isBossWave: false,
    tip: 'Biển quái công thành! Cần AoE mạnh + Làm chậm + Đồn Gác!',
    groups: [
      { typeIdx: 1, count: 28, interval: 0.42, laneMode: 'AB' },
      { typeIdx: 5, count: 18, interval: 0.58, laneMode: 'AB', delay: 1.0 },
      { typeIdx: 6, count: 10, interval: 0.95, laneMode: 'AB', delay: 2.0 },
      { typeIdx: 7, count: 12, interval: 0.95, laneMode: 'AB', delay: 3.2 },
    ],
  },
  // Boss 3
  {
    wave: 15,
    laneLabel: 'A',
    clearBonusPerPlayer: 110,
    isBossWave: true,
    bossName: 'CỖ MÁY CHẶT RỪNG MK-III',
    tip: 'BOSS 3: 2 Phase đảo hệ 12000 + chặn Train Ram bằng Trâu 3A+!',
    groups: [
      { typeIdx: 10, count: 1, interval: 1.0, laneMode: 'A' },
      { typeIdx: 7, count: 12, interval: 1.0, laneMode: 'AB', delay: 2.0 },
      { typeIdx: 5, count: 18, interval: 0.6, laneMode: 'AB', delay: 3.8 },
      { typeIdx: 2, count: 14, interval: 0.68, laneMode: 'AB', delay: 5.5 },
      { typeIdx: 3, count: 14, interval: 0.68, laneMode: 'AB', delay: 7.0 },
    ],
  },
  {
    wave: 16,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 100,
    isBossWave: false,
    tip: 'Ép cân bằng tuyệt đối STVL & STPT cả 2 nhánh',
    groups: [
      { typeIdx: 2, count: 28, interval: 0.48, laneMode: 'AB' },
      { typeIdx: 3, count: 28, interval: 0.48, laneMode: 'AB', delay: 0.8 },
      { typeIdx: 6, count: 12, interval: 0.9, laneMode: 'AB', delay: 2.5 },
      { typeIdx: 7, count: 12, interval: 0.9, laneMode: 'AB', delay: 4.5 },
    ],
  },
  {
    wave: 17,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 108,
    isBossWave: false,
    tip: 'Đợt càn quét cận chiến khốc liệt 86 quái!',
    groups: [
      { typeIdx: 4, count: 24, interval: 0.52, laneMode: 'AB' },
      { typeIdx: 5, count: 26, interval: 0.48, laneMode: 'AB', delay: 0.8 },
      { typeIdx: 7, count: 18, interval: 0.78, laneMode: 'AB', delay: 2.2 },
      { typeIdx: 6, count: 18, interval: 0.75, laneMode: 'AB', delay: 4.0 },
    ],
  },
  {
    wave: 18,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 115,
    isBossWave: false,
    tip: 'Thử thách khống chế diện rộng & Cấp 5–6 Tối Thượng!',
    groups: [
      { typeIdx: 1, count: 32, interval: 0.36, laneMode: 'AB' },
      { typeIdx: 3, count: 26, interval: 0.46, laneMode: 'AB', delay: 0.8 },
      { typeIdx: 6, count: 18, interval: 0.72, laneMode: 'AB', delay: 2.0 },
      { typeIdx: 7, count: 20, interval: 0.72, laneMode: 'AB', delay: 3.4 },
    ],
  },
  {
    wave: 19,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 120,
    isBossWave: false,
    tip: 'TỔNG DUYỆT 108 QUÁI trước Boss Cuối!',
    groups: [
      { typeIdx: 2, count: 26, interval: 0.44, laneMode: 'AB' },
      { typeIdx: 3, count: 26, interval: 0.44, laneMode: 'AB', delay: 0.6 },
      { typeIdx: 5, count: 22, interval: 0.48, laneMode: 'AB', delay: 1.5 },
      { typeIdx: 7, count: 22, interval: 0.66, laneMode: 'AB', delay: 2.4 },
      { typeIdx: 6, count: 12, interval: 0.8, laneMode: 'AB', delay: 3.5 },
    ],
  },
  // Boss 4 Finale
  {
    wave: 20,
    laneLabel: 'A',
    clearBonusPerPlayer: 0,
    isBossWave: true,
    bossName: 'MECHA TITAN-X',
    tip: 'BOSS CUỐI: Phá Khiên Song Hệ 26000 bằng Sync Ultimate ĐẠI HỘI SỞ THÚ!',
    groups: [
      { typeIdx: 11, count: 1, interval: 1.0, laneMode: 'A' },
      { typeIdx: 2, count: 20, interval: 0.56, laneMode: 'AB', delay: 1.8 },
      { typeIdx: 3, count: 20, interval: 0.56, laneMode: 'AB', delay: 3.0 },
      { typeIdx: 7, count: 18, interval: 0.78, laneMode: 'AB', delay: 4.5 },
      { typeIdx: 6, count: 10, interval: 0.9, laneMode: 'AB', delay: 6.0 },
    ],
  },
];

export const TOTAL_WAVES = WAVE_DEFS.length;

export type BountyKind = 'no_leak' | 'fast_clear' | 'synergy_2' | 'tier4_ready';

export interface WaveBountyDef {
  wave: number;
  kind: BountyKind;
  title: string;
  desc: string;
  rewardPerPlayer: number;
  timeLimitSec?: number;
}

export const WAVE_BOUNTIES: Record<number, WaveBountyDef> = {
  3: {
    wave: 3,
    kind: 'no_leak',
    title: 'Thành Lũy Vững Vàng',
    desc: 'Không để lọt quái qua cổng ở Wave 3',
    rewardPerPlayer: 45,
  },
  6: {
    wave: 6,
    kind: 'fast_clear',
    title: 'Phá Trận Siêu Tốc',
    desc: 'Dọn sạch Wave 6 trong vòng 40s',
    rewardPerPlayer: 55,
    timeLimitSec: 40,
  },
  9: {
    wave: 9,
    kind: 'synergy_2',
    title: 'Đồng Tâm Hiệp Lực',
    desc: 'Duy trì ít nhất 2 liên kết Cộng Hưởng',
    rewardPerPlayer: 55,
  },
  12: {
    wave: 12,
    kind: 'no_leak',
    title: 'Lá Chắn Không Thủng',
    desc: 'Không mất HP Cổng ở Wave 12',
    rewardPerPlayer: 65,
  },
  16: {
    wave: 16,
    kind: 'tier4_ready',
    title: 'Đội Hình Đại Sư',
    desc: 'Sở hữu ít nhất 2 tháp Cấp 4+',
    rewardPerPlayer: 75,
  },
  18: {
    wave: 18,
    kind: 'fast_clear',
    title: 'Càn Quét Thần Tốc',
    desc: 'Dọn sạch Wave 18 trong vòng 52s',
    rewardPerPlayer: 85,
    timeLimitSec: 52,
  },
};

export function getWaveBounty(wave: number): WaveBountyDef | null {
  return WAVE_BOUNTIES[wave] ?? null;
}

export function getWaveDef(wave: number): WaveDef {
  if (wave >= 1 && wave <= WAVE_DEFS.length) {
    return WAVE_DEFS[wave - 1];
  }
  const extra = Math.max(1, wave - TOTAL_WAVES);
  const isBossWave = wave % 5 === 0;
  const bossCycle = [8, 9, 10, 11];
  const bossIdx = bossCycle[Math.floor((wave - 25) / 5) % bossCycle.length] ?? 11;
  const bossNames: Record<number, string> = {
    8: 'LÂM TẶC TỐI THƯỢNG',
    9: 'THỢ SĂN VÔ TẬN',
    10: 'ĐẦU MÁY HỦY DIỆT',
    11: 'TITAN-OMEGA',
  };
  const groups: SpawnGroup[] = [
    { typeIdx: 2, count: 22 + Math.min(20, extra * 3), interval: 0.44, laneMode: 'AB' },
    { typeIdx: 3, count: 22 + Math.min(20, extra * 3), interval: 0.44, laneMode: 'AB', delay: 0.8 },
    { typeIdx: 5, count: 18 + Math.min(16, extra * 2), interval: 0.48, laneMode: 'AB', delay: 1.6 },
    { typeIdx: 7, count: 14 + Math.min(16, extra * 2), interval: 0.68, laneMode: 'AB', delay: 2.6 },
  ];
  if (isBossWave) {
    groups.unshift({ typeIdx: bossIdx, count: 1, interval: 1.0, laneMode: 'A' });
  }
  return {
    wave,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 120 + extra * 15,
    isBossWave,
    bossName: isBossWave ? `${bossNames[bossIdx]} (W${wave})` : undefined,
    tip: isBossWave
      ? 'CHẾ ĐỘ VÔ TẬN: Boss trở lại mạnh hơn — Đẩy mạnh Cấp 6, Quá Tải & Tech!'
      : 'CHẾ ĐỘ VÔ TẬN: Biển quái tăng cường không giới hạn!',
    groups,
  };
}
