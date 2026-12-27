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
  prepLeftSec: number;
  speed: 1 | 2;
  gateHp: number;
  maxGateHp: number;
  gateShields: number;
  maxGateShields: number;
  gateRepairCount: number;
  endlessMode: boolean;
  bounty: WaveBountyState | null;

  // Flat primitive player selectors to prevent 10Hz React tree re-renders!
  myGold: number;
  allyGold: number;
  allySlot: 1 | 2;
  myReadyWave: boolean;
  allyReadyWave: boolean;
  myUltCd1Sec: number;
  myUltCd2Sec: number;
  myTechPhys: number;
  myTechMagic: number;
  myTechMelee: number;
  myTechUlt: number;
  players: PlayerInfo[];

  towers: TowerNetState[];
  synergies: SynergyLink[];
  boss: BossBarState | null;
  syncWin: SyncWindowState | null;
  gameOver: GameOverData | null;

  // UI Selection & Modes
  selectedSlot: number | null;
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
  prepLeftSec: 12,
  speed: 1,
  gateHp: 20,
  maxGateHp: 20,
  gateShields: 0,
  maxGateShields: 3,
  gateRepairCount: 0,
  endlessMode: false,
  bounty: null,

  myGold: 250,
  allyGold: 250,
  allySlot: 2,
  myReadyWave: false,
  allyReadyWave: false,
  myUltCd1Sec: 0,
  myUltCd2Sec: 0,
  myTechPhys: 0,
  myTechMagic: 0,
  myTechMelee: 0,
  myTechUlt: 0,
  players: [],

  towers: [],
  synergies: [],
  boss: null,
  syncWin: null,
  gameOver: null,

  selectedSlot: null,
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
  setRoomJoined: (data) => {
    const me = data.players[data.you - 1];
    const ally = data.players[data.you === 1 ? 1 : 0];
    set({
      roomId: data.roomId,
      you: data.you,
      allySlot: data.you === 1 ? 2 : 1,
      isSolo: data.isSolo,
      phase: data.phase,
      players: data.players,
      myGold: me?.gold ?? 250,
      allyGold: ally?.gold ?? 250,
      myTechPhys: me?.tech?.phys ?? 0,
      myTechMagic: me?.tech?.magic ?? 0,
      myTechMelee: me?.tech?.melee ?? 0,
      myTechUlt: me?.tech?.ult ?? 0,
      gameOver: null,
    });
  },

  /**
   * Smart equality-gated snapshot update:
   * React ONLY re-renders narrow leaf components when displayed values actually change!
   */
  applyHudSnap: (data) =>
    set((s) => {
      const me = data.players[s.you - 1];
      const ally = data.players[s.you === 1 ? 1 : 0];
      const prepLeftSec = Math.ceil(data.prepLeft);
      const myGold = me?.gold ?? 0;
      const allyGold = ally?.gold ?? 0;
      const myReadyWave = !!me?.readyWave;
      const allyReadyWave = !!ally?.readyWave;
      const myUltCd1Sec = Math.ceil(me?.ultCd1 ?? 0);
      const myUltCd2Sec = Math.ceil(me?.ultCd2 ?? 0);
      const myTechPhys = me?.tech?.phys ?? 0;
      const myTechMagic = me?.tech?.magic ?? 0;
      const myTechMelee = me?.tech?.melee ?? 0;
      const myTechUlt = me?.tech?.ult ?? 0;

      const bossChanged =
        (s.boss === null) !== (data.boss === null) ||
        (s.boss !== null &&
          data.boss !== null &&
          (s.boss.id !== data.boss.id ||
            s.boss.hp !== data.boss.hp ||
            s.boss.shieldPhys !== data.boss.shieldPhys ||
            s.boss.shieldMagic !== data.boss.shieldMagic ||
            s.boss.phaseLabel !== data.boss.phaseLabel));

      const syncChanged =
        (s.syncWin === null) !== (data.syncWin === null) ||
        (s.syncWin !== null &&
          data.syncWin !== null &&
          (s.syncWin.ultKind !== data.syncWin.ultKind ||
            Math.ceil(s.syncWin.timeLeft * 2) !== Math.ceil(data.syncWin.timeLeft * 2)));

      const bountyChanged =
        (s.bounty === null) !== (data.bounty === null) ||
        (s.bounty !== null &&
          data.bounty !== null &&
          (s.bounty.wave !== data.bounty.wave ||
            s.bounty.status !== data.bounty.status ||
            Math.ceil(s.bounty.elapsedSec ?? 0) !== Math.ceil(data.bounty.elapsedSec ?? 0)));

      const patch: Partial<GameStoreState> = {};
      let changed = false;

      if (s.phase !== data.phase) { patch.phase = data.phase; changed = true; }
      if (s.isSolo !== data.isSolo) { patch.isSolo = data.isSolo; changed = true; }
      if (s.wave !== data.wave) { patch.wave = data.wave; changed = true; }
      if (s.prepLeftSec !== prepLeftSec) { patch.prepLeftSec = prepLeftSec; changed = true; }
      if (s.speed !== data.speed) { patch.speed = data.speed; changed = true; }
      if (s.gateHp !== data.gateHp) { patch.gateHp = data.gateHp; changed = true; }
      if (s.maxGateHp !== data.maxGateHp) { patch.maxGateHp = data.maxGateHp; changed = true; }
      if (s.gateShields !== data.gateShields) { patch.gateShields = data.gateShields; changed = true; }
      if (s.maxGateShields !== data.maxGateShields) { patch.maxGateShields = data.maxGateShields; changed = true; }
      if (s.gateRepairCount !== data.gateRepairCount) { patch.gateRepairCount = data.gateRepairCount; changed = true; }
      if (s.endlessMode !== data.endlessMode) { patch.endlessMode = data.endlessMode; changed = true; }
      if (s.myGold !== myGold) { patch.myGold = myGold; changed = true; }
      if (s.allyGold !== allyGold) { patch.allyGold = allyGold; changed = true; }
      if (s.myReadyWave !== myReadyWave) { patch.myReadyWave = myReadyWave; changed = true; }
      if (s.allyReadyWave !== allyReadyWave) { patch.allyReadyWave = allyReadyWave; changed = true; }
      if (s.myUltCd1Sec !== myUltCd1Sec) { patch.myUltCd1Sec = myUltCd1Sec; changed = true; }
      if (s.myUltCd2Sec !== myUltCd2Sec) { patch.myUltCd2Sec = myUltCd2Sec; changed = true; }
      if (s.myTechPhys !== myTechPhys) { patch.myTechPhys = myTechPhys; changed = true; }
      if (s.myTechMagic !== myTechMagic) { patch.myTechMagic = myTechMagic; changed = true; }
      if (s.myTechMelee !== myTechMelee) { patch.myTechMelee = myTechMelee; changed = true; }
      if (s.myTechUlt !== myTechUlt) { patch.myTechUlt = myTechUlt; changed = true; }
      if (bossChanged) { patch.boss = data.boss; changed = true; }
      if (syncChanged) { patch.syncWin = data.syncWin; changed = true; }
      if (bountyChanged) { patch.bounty = data.bounty; changed = true; }
      if (changed) {
        patch.players = data.players;
        return patch;
      }
      return s;
    }),

  setTowers: (towers, synergies) => set({ towers, synergies }),
  setGameOver: (gameOver) => set({ gameOver }),
  selectSlot: (selectedSlot) =>
    set({ selectedSlot, mode: 'idle', pendingBuildType: null, pendingUltKind: null, pendingPingKind: null }),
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
      showTechPanel: false,
      mode: 'idle',
    }),
}));
