import { create } from 'zustand';
import type {
  BossBarState,
  MatchSummaryPlayer,
  PingKind,
  PlayerInfo,
  RoomPhase,
  SyncWindowState,
  SynergyLink,
  TowerNetState,
  TowerType,
  UltKind,
  WaveBountyState,
} from '@zoo/shared';
import { audioManager } from '../engine/AudioManager';

export type InteractionMode = 'idle' | 'build' | 'rally' | 'ult' | 'ping';

export interface ToastItem {
  id: number;
  text: string;
  tone: 'info' | 'warn' | 'boss' | 'chat';
}

export interface GameOverData {
  won: boolean;
  wave: number;
  gateHp: number;
  totalKills: number;
  durationSec: number;
  syncUlts: number;
  endlessMode: boolean;
  mvp: MatchSummaryPlayer[];
}

export interface BossEntranceBanner {
  name: string;
  tip: string;
  until: number;
}

export interface ClimaxBanner {
  title: string;
  subtitle: string;
  tone: 'gold' | 'purple' | 'cyan';
  until: number;
}

interface GameStoreState {
  connected: boolean;
  roomId: string;
  you: 1 | 2;
  playerName: string;
  isSolo: boolean;
  phase: RoomPhase;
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
  towers: TowerNetState[];
  synergies: SynergyLink[];
  boss: BossBarState | null;
  syncWin: SyncWindowState | null;
  gameOver: GameOverData | null;

  // UI Selection & Modes
  selectedSlot: number | null;
  hoveredSlot: number | null;
  pendingBuildType: TowerType | null;
  pendingUltKind: UltKind | null;
  pendingPingKind: PingKind | null;
  mode: InteractionMode;

  // Modals & Settings
  showTechPanel: boolean;
  showEncyclopedia: boolean;
  showSettings: boolean;
  showChat: boolean;
  sfxVolume: number;
  sfxMuted: boolean;
  bgmVolume: number;
  bgmMuted: boolean;
  antialias: boolean;
  ultraLight: boolean;
  toasts: ToastItem[];
  lastBossAlert: { bossName: string; skillName: string; hint: string; until: number } | null;
  bossEntrance: BossEntranceBanner | null;
  climaxBanner: ClimaxBanner | null;

  // Actions
  setConnected: (v: boolean) => void;
  setPlayerName: (n: string) => void;
  setRoomJoined: (data: {
    roomId: string;
    you: 1 | 2;
    isSolo: boolean;
    phase: RoomPhase;
    players: PlayerInfo[];
  }) => void;
  applyHudSnap: (data: {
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
    boss: BossBarState | null;
    syncWin: SyncWindowState | null;
  }) => void;
  setTowers: (towers: TowerNetState[], synergies: SynergyLink[]) => void;
  setGameOver: (data: GameOverData | null) => void;
  selectSlot: (slotIdx: number | null) => void;
  setHoveredSlot: (slotIdx: number | null) => void;
  startBuildMode: (type: TowerType) => void;
  startRallyMode: () => void;
  startUltMode: (kind: UltKind) => void;
  startPingMode: (kind: PingKind) => void;
  cancelMode: () => void;
  toggleModal: (which: 'tech' | 'encyclopedia' | 'settings' | 'chat') => void;
  setAudio: (volume: number, muted: boolean) => void;
  setBgm: (volume: number, muted: boolean) => void;
  setGraphics: (antialias: boolean, ultraLight: boolean) => void;
  pushToast: (text: string, tone?: ToastItem['tone']) => void;
  setBossAlert: (bossName: string, skillName: string, hint: string) => void;
  triggerBossEntrance: (name: string, tip: string) => void;
  triggerClimaxBanner: (title: string, subtitle: string, tone: ClimaxBanner['tone']) => void;
  resetToLobby: () => void;
}

let nextToastId = 1;
const initAudio = audioManager.getSettings();

export const useGameStore = create<GameStoreState>((set) => ({
  connected: false,
  roomId: '',
  you: 1,
  playerName: 'Đội Trưởng',
  isSolo: false,
  phase: 'lobby',
  wave: 0,
  prepLeft: 12,
  speed: 1,
  gateHp: 20,
  maxGateHp: 20,
  gateShields: 0,
  maxGateShields: 3,
  gateRepairCount: 0,
  endlessMode: false,
  bounty: null,
  players: [],
  towers: [],
  synergies: [],
  boss: null,
  syncWin: null,
  gameOver: null,

  selectedSlot: null,
  hoveredSlot: null,
  pendingBuildType: null,
  pendingUltKind: null,
  pendingPingKind: null,
  mode: 'idle',

  showTechPanel: false,
  showEncyclopedia: false,
  showSettings: false,
  showChat: false,
  sfxVolume: initAudio.sfxVolume,
  sfxMuted: initAudio.sfxMuted,
  bgmVolume: initAudio.bgmVolume,
  bgmMuted: initAudio.bgmMuted,
  antialias: false,
  ultraLight: false,
  toasts: [],
  lastBossAlert: null,
  bossEntrance: null,
  climaxBanner: null,

  setConnected: (connected) => set({ connected }),
  setPlayerName: (playerName) => set({ playerName }),
  setRoomJoined: (data) =>
    set({
      roomId: data.roomId,
      you: data.you,
      isSolo: data.isSolo,
      phase: data.phase,
      players: data.players,
      gameOver: null,
    }),
  applyHudSnap: (data) => set(data),
  setTowers: (towers, synergies) => set({ towers, synergies }),
  setGameOver: (gameOver) => set({ gameOver }),
  selectSlot: (selectedSlot) =>
    set({ selectedSlot, mode: 'idle', pendingBuildType: null, pendingUltKind: null, pendingPingKind: null }),
  setHoveredSlot: (hoveredSlot) => set({ hoveredSlot }),
  startBuildMode: (type) =>
    set({ mode: 'build', pendingBuildType: type, pendingUltKind: null, pendingPingKind: null }),
  startRallyMode: () =>
    set({ mode: 'rally', pendingUltKind: null, pendingPingKind: null }),
  startUltMode: (kind) =>
    set({ mode: 'ult', pendingUltKind: kind, pendingBuildType: null, pendingPingKind: null }),
  startPingMode: (kind) =>
    set({ mode: 'ping', pendingPingKind: kind, pendingBuildType: null, pendingUltKind: null }),
  cancelMode: () =>
    set({
      mode: 'idle',
      pendingBuildType: null,
      pendingUltKind: null,
      pendingPingKind: null,
      showTechPanel: false,
      showEncyclopedia: false,
      showSettings: false,
      showChat: false,
    }),
  toggleModal: (which) =>
    set((s) => ({
      showTechPanel: which === 'tech' ? !s.showTechPanel : false,
      showEncyclopedia: which === 'encyclopedia' ? !s.showEncyclopedia : false,
      showSettings: which === 'settings' ? !s.showSettings : false,
      showChat: which === 'chat' ? !s.showChat : false,
    })),
  setAudio: (sfxVolume, sfxMuted) => set({ sfxVolume, sfxMuted }),
  setBgm: (bgmVolume, bgmMuted) => set({ bgmVolume, bgmMuted }),
  setGraphics: (antialias, ultraLight) => set({ antialias, ultraLight }),
  pushToast: (text, tone = 'info') => {
    const id = nextToastId++;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, tone }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3600);
  },
  setBossAlert: (bossName, skillName, hint) => {
    const until = Date.now() + 4500;
    set({ lastBossAlert: { bossName, skillName, hint, until } });
    setTimeout(() => {
      set((s) =>
        s.lastBossAlert && s.lastBossAlert.until <= Date.now() ? { lastBossAlert: null } : s,
      );
    }, 4600);
  },
  triggerBossEntrance: (name, tip) => {
    const until = Date.now() + 2300;
    set({ bossEntrance: { name, tip, until } });
    setTimeout(() => {
      set((s) =>
        s.bossEntrance && s.bossEntrance.until <= Date.now() ? { bossEntrance: null } : s,
      );
    }, 2400);
  },
  triggerClimaxBanner: (title, subtitle, tone) => {
    const until = Date.now() + 2600;
    set({ climaxBanner: { title, subtitle, tone, until } });
    setTimeout(() => {
      set((s) =>
        s.climaxBanner && s.climaxBanner.until <= Date.now() ? { climaxBanner: null } : s,
      );
    }, 2700);
  },
  resetToLobby: () =>
    set({
      roomId: '',
      phase: 'lobby',
      towers: [],
      synergies: [],
      boss: null,
      syncWin: null,
      bounty: null,
      endlessMode: false,
      gameOver: null,
      selectedSlot: null,
      hoveredSlot: null,
      showTechPanel: false,
      mode: 'idle',
    }),
}));
