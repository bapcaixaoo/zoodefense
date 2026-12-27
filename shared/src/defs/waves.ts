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
  if (wave <= 12) return 25;
  return 40;
}

export const WAVE_DEFS: readonly WaveDef[] = [
  {
    wave: 1,
    laneLabel: 'A',
    clearBonusPerPlayer: 40,
    isBossWave: false,
    tip: 'Làm quen đặt tháp cơ bản & chia 50/50',
    groups: [{ typeIdx: 0, count: 8, interval: 1.2, laneMode: 'A' }],
  },
  {
    wave: 2,
    laneLabel: 'B',
    clearBonusPerPlayer: 45,
    isBossWave: false,
    tip: 'Phòng thủ nhánh Suối Đá (Nam)',
    groups: [{ typeIdx: 0, count: 10, interval: 1.1, laneMode: 'B' }],
  },
  {
    wave: 3,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 50,
    isBossWave: false,
    tip: 'Mới: Cáo Chớp chạy nhanh — đặt Đồn Gác / Hươu Băng',
    groups: [
      { typeIdx: 0, count: 8, interval: 1.1, laneMode: 'AB' },
      { typeIdx: 1, count: 6, interval: 0.9, laneMode: 'AB', delay: 2.0 },
    ],
  },
  {
    wave: 4,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 60,
    isBossWave: false,
    tip: 'Mới: Gấu Trắng Giáp dày — buộc xây tháp STPT',
    groups: [
      { typeIdx: 0, count: 10, interval: 1.0, laneMode: 'AB' },
      { typeIdx: 2, count: 4, interval: 1.4, laneMode: 'AB', delay: 2.5 },
    ],
  },
  {
    wave: 5,
    laneLabel: 'A',
    clearBonusPerPlayer: 180,
    isBossWave: true,
    bossName: 'LÂM TẶC BÚA TẠ',
    tip: 'BOSS 1: Phối hợp STPT phá Khiên Giáp!',
    groups: [
      { typeIdx: 8, count: 1, interval: 1.0, laneMode: 'A' },
      { typeIdx: 0, count: 6, interval: 1.2, laneMode: 'A', delay: 3.0 },
    ],
  },
  {
    wave: 6,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 65,
    isBossWave: false,
    tip: 'Mới: Đại Bàng Kháng Phép — dồn STVL',
    groups: [
      { typeIdx: 1, count: 8, interval: 0.85, laneMode: 'AB' },
      { typeIdx: 3, count: 6, interval: 1.15, laneMode: 'AB', delay: 1.5 },
    ],
  },
  {
    wave: 7,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 70,
    isBossWave: false,
    tip: 'Mới: Heo Rừng tank đau — nâng cấp Đồn Gác / Đầu Bếp',
    groups: [
      { typeIdx: 2, count: 8, interval: 1.2, laneMode: 'AB' },
      { typeIdx: 4, count: 4, interval: 1.4, laneMode: 'AB', delay: 2.0 },
    ],
  },
  {
    wave: 8,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 75,
    isBossWave: false,
    tip: 'Mới: Hổ Răng Kiếm chém nhanh — làm chậm & DPS tầm xa',
    groups: [
      { typeIdx: 3, count: 10, interval: 1.0, laneMode: 'AB' },
      { typeIdx: 5, count: 6, interval: 1.15, laneMode: 'AB', delay: 1.5 },
    ],
  },
  {
    wave: 9,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 85,
    isBossWave: false,
    tip: 'Mới: Sư Tử Đầu Đàn buff tốc & hồi máu — hạ sớm!',
    groups: [
      { typeIdx: 0, count: 8, interval: 0.8, laneMode: 'AB' },
      { typeIdx: 4, count: 6, interval: 1.2, laneMode: 'AB', delay: 1.0 },
      { typeIdx: 6, count: 4, interval: 1.4, laneMode: 'AB', delay: 2.5 },
    ],
  },
  {
    wave: 10,
    laneLabel: 'B',
    clearBonusPerPlayer: 260,
    isBossWave: true,
    bossName: 'THỢ SĂN BÓNG ĐÊM',
    tip: 'BOSS 2: Dồn STVL phá Khiên Phép, cẩn thận Lưới khóa tháp!',
    groups: [
      { typeIdx: 9, count: 1, interval: 1.0, laneMode: 'B' },
      { typeIdx: 2, count: 4, interval: 1.3, laneMode: 'B', delay: 2.5 },
      { typeIdx: 3, count: 4, interval: 1.2, laneMode: 'B', delay: 4.5 },
    ],
  },
  {
    wave: 11,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 95,
    isBossWave: false,
    tip: 'Mới: Siêu Tanker Yeti (-2 HP cổng nếu lọt)',
    groups: [
      { typeIdx: 1, count: 12, interval: 0.7, laneMode: 'AB' },
      { typeIdx: 7, count: 3, interval: 1.4, laneMode: 'AB', delay: 2.0 },
    ],
  },
  {
    wave: 12,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 100,
    isBossWave: false,
    tip: 'Đẩy mạnh nâng cấp Cấp 3 & kích hoạt Synergy',
    groups: [
      { typeIdx: 5, count: 10, interval: 0.9, laneMode: 'AB' },
      { typeIdx: 2, count: 8, interval: 1.05, laneMode: 'AB', delay: 1.5 },
      { typeIdx: 6, count: 2, interval: 1.4, laneMode: 'AB', delay: 3.0 },
    ],
  },
  {
    wave: 13,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 110,
    isBossWave: false,
    tip: 'Hỗn hợp Kháng Phép + Tanker hạng nặng',
    groups: [
      { typeIdx: 3, count: 12, interval: 0.85, laneMode: 'AB' },
      { typeIdx: 4, count: 6, interval: 1.15, laneMode: 'AB', delay: 1.0 },
      { typeIdx: 7, count: 4, interval: 1.4, laneMode: 'AB', delay: 3.0 },
    ],
  },
  {
    wave: 14,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 120,
    isBossWave: false,
    tip: 'Kiểm tra tốc độ dọn bầy & giữ cờ Rally',
    groups: [
      { typeIdx: 1, count: 14, interval: 0.65, laneMode: 'AB' },
      { typeIdx: 5, count: 8, interval: 0.95, laneMode: 'AB', delay: 1.0 },
      { typeIdx: 6, count: 4, interval: 1.25, laneMode: 'AB', delay: 2.0 },
      { typeIdx: 7, count: 4, interval: 1.4, laneMode: 'AB', delay: 3.5 },
    ],
  },
  {
    wave: 15,
    laneLabel: 'A',
    clearBonusPerPlayer: 380,
    isBossWave: true,
    bossName: 'CỖ MÁY CHẶT RỪNG MK-III',
    tip: 'BOSS 3: 2 Phase đảo hệ + chặn Train Ram bằng Trâu 3A!',
    groups: [
      { typeIdx: 10, count: 1, interval: 1.0, laneMode: 'A' },
      { typeIdx: 7, count: 4, interval: 1.4, laneMode: 'AB', delay: 2.5 },
      { typeIdx: 5, count: 6, interval: 1.0, laneMode: 'AB', delay: 4.5 },
    ],
  },
  {
    wave: 16,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 135,
    isBossWave: false,
    tip: 'Ép cân bằng tuyệt đối STVL & STPT cả 2 nhánh',
    groups: [
      { typeIdx: 2, count: 12, interval: 0.85, laneMode: 'AB' },
      { typeIdx: 3, count: 12, interval: 0.85, laneMode: 'AB', delay: 1.0 },
      { typeIdx: 6, count: 4, interval: 1.3, laneMode: 'AB', delay: 3.0 },
    ],
  },
  {
    wave: 17,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 145,
    isBossWave: false,
    tip: 'Đợt càn quét cận chiến khốc liệt',
    groups: [
      { typeIdx: 4, count: 10, interval: 0.95, laneMode: 'AB' },
      { typeIdx: 5, count: 10, interval: 0.9, laneMode: 'AB', delay: 1.0 },
      { typeIdx: 7, count: 6, interval: 1.3, laneMode: 'AB', delay: 2.5 },
    ],
  },
  {
    wave: 18,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 155,
    isBossWave: false,
    tip: 'Thử thách khống chế diện rộng & Voi Kèn 3B',
    groups: [
      { typeIdx: 1, count: 16, interval: 0.6, laneMode: 'AB' },
      { typeIdx: 3, count: 10, interval: 0.8, laneMode: 'AB', delay: 1.0 },
      { typeIdx: 6, count: 6, interval: 1.15, laneMode: 'AB', delay: 2.0 },
      { typeIdx: 7, count: 6, interval: 1.3, laneMode: 'AB', delay: 3.0 },
    ],
  },
  {
    wave: 19,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 170,
    isBossWave: false,
    tip: 'Tổng duyệt toàn diện trước Boss Cuối!',
    groups: [
      { typeIdx: 2, count: 10, interval: 0.8, laneMode: 'AB' },
      { typeIdx: 3, count: 10, interval: 0.8, laneMode: 'AB', delay: 0.8 },
      { typeIdx: 5, count: 10, interval: 0.85, laneMode: 'AB', delay: 1.6 },
      { typeIdx: 7, count: 8, interval: 1.2, laneMode: 'AB', delay: 2.4 },
      { typeIdx: 6, count: 4, interval: 1.25, laneMode: 'AB', delay: 3.5 },
    ],
  },
  {
    wave: 20,
    laneLabel: 'A',
    clearBonusPerPlayer: 0,
    isBossWave: true,
    bossName: 'MECHA TITAN-X',
    tip: 'BOSS CUỐI: Phá Khiên Song Hệ bằng Sync Ultimate ĐẠI HỘI SỞ THÚ!',
    groups: [
      { typeIdx: 11, count: 1, interval: 1.0, laneMode: 'A' },
      { typeIdx: 2, count: 4, interval: 1.2, laneMode: 'AB', delay: 2.5 },
      { typeIdx: 3, count: 4, interval: 1.2, laneMode: 'AB', delay: 4.5 },
      { typeIdx: 7, count: 4, interval: 1.35, laneMode: 'AB', delay: 6.5 },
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
    rewardPerPlayer: 60,
  },
  6: {
    wave: 6,
    kind: 'fast_clear',
    title: 'Phá Trận Siêu Tốc',
    desc: 'Dọn sạch Wave 6 trong vòng 35s',
    rewardPerPlayer: 75,
    timeLimitSec: 35,
  },
  9: {
    wave: 9,
    kind: 'synergy_2',
    title: 'Đồng Tâm Hiệp Lực',
    desc: 'Duy trì ít nhất 2 liên kết Cộng Hưởng',
    rewardPerPlayer: 70,
  },
  12: {
    wave: 12,
    kind: 'no_leak',
    title: 'Lá Chắn Không Thủng',
    desc: 'Không mất HP Cổng ở Wave 12',
    rewardPerPlayer: 85,
  },
  16: {
    wave: 16,
    kind: 'tier4_ready',
    title: 'Đội Hình Đại Sư',
    desc: 'Sở hữu ít nhất 2 tháp Cấp 4+',
    rewardPerPlayer: 90,
  },
  18: {
    wave: 18,
    kind: 'fast_clear',
    title: 'Càn Quét Thần Tốc',
    desc: 'Dọn sạch Wave 18 trong vòng 45s',
    rewardPerPlayer: 100,
    timeLimitSec: 45,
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
    { typeIdx: 2, count: 10 + Math.min(14, extra * 2), interval: 0.72, laneMode: 'AB' },
    { typeIdx: 3, count: 10 + Math.min(14, extra * 2), interval: 0.72, laneMode: 'AB', delay: 1.0 },
    { typeIdx: 5, count: 8 + Math.min(10, extra), interval: 0.8, laneMode: 'AB', delay: 2.0 },
    { typeIdx: 7, count: 6 + Math.min(10, extra), interval: 1.15, laneMode: 'AB', delay: 3.0 },
  ];
  if (isBossWave) {
    groups.unshift({ typeIdx: bossIdx, count: 1, interval: 1.0, laneMode: 'A' });
  }
  return {
    wave,
    laneLabel: 'A + B',
    clearBonusPerPlayer: 200 + extra * 25,
    isBossWave,
    bossName: isBossWave ? `${bossNames[bossIdx]} (W${wave})` : undefined,
    tip: isBossWave
      ? 'CHẾ ĐỘ VÔ TẬN: Boss trở lại mạnh hơn — Đẩy mạnh Quá Tải & Tech!'
      : 'CHẾ ĐỘ VÔ TẬN: Làn sóng quái tăng cường không giới hạn!',
    groups,
  };
}
