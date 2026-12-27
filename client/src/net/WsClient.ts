import { ENEMY_DEFS, type ClientMessage, type ServerMessage } from '@zoo/shared';
import type { GameEngine } from '../engine/GameEngine';
import { audioManager } from '../engine/AudioManager';
import { useGameStore } from '../store/gameStore';

class WsClient {
  private ws: WebSocket | null = null;
  private engine: GameEngine | null = null;
  private currentRoomId = '';
  private currentName = 'Đội Trưởng';
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private intentionalClose = false;
  private lastBossId: number | null = null;

  public bindEngine(engine: GameEngine | null): void {
    this.engine = engine;
  }

  public connectAndJoin(roomId: string, name: string): void {
    this.currentRoomId = roomId.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || 'ZOO01';
    this.currentName = name.trim().slice(0, 18) || 'Đội Trưởng';
    this.intentionalClose = false;

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      useGameStore.getState().setConnected(true);
      const token = sessionStorage.getItem(`zoo_tok_${this.currentRoomId}`) || undefined;
      this.send({
        type: 'join_room',
        roomId: this.currentRoomId,
        name: this.currentName,
        token,
      });
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data as string) as ServerMessage;
        this.handleMessage(msg);
      } catch {
        // ignore
      }
    };

    ws.onclose = () => {
      useGameStore.getState().setConnected(false);
      if (!this.intentionalClose && this.currentRoomId) {
        this.reconnectTimer = setTimeout(() => {
          this.connectAndJoin(this.currentRoomId, this.currentName);
        }, 1800);
      }
    };
  }

  public disconnect(): void {
    this.intentionalClose = true;
    this.currentRoomId = '';
    this.lastBossId = null;
    audioManager.setBgmContext(1, false);
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    useGameStore.getState().setConnected(false);
    useGameStore.getState().resetToLobby();
  }

  public send(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  private handleMessage(msg: ServerMessage): void {
    const store = useGameStore.getState();

    switch (msg.type) {
      case 'room_joined':
        sessionStorage.setItem(`zoo_tok_${msg.roomId}`, msg.token);
        window.history.replaceState(null, '', `/r/${msg.roomId}`);
        store.setRoomJoined(msg);
        this.engine?.setPlayerContext(msg.players[msg.you - 1]?.gold ?? 250, msg.you, msg.isSolo);
        audioManager.playSfx('ready', 0.65);
        break;

      case 'snap': {
        const hasBoss = !!msg.boss;
        const myGold = msg.players[store.you - 1]?.gold ?? 0;
        this.engine?.setPlayerContext(myGold, store.you, msg.isSolo);
        this.engine?.applySnapshot(
          msg.enemies,
          msg.melee,
          msg.puddles,
          msg.locks,
          msg.syncWin,
          msg.wave,
          msg.gateShields,
          hasBoss,
        );
        audioManager.setBgmContext(msg.wave, hasBoss);

        if (msg.boss && msg.boss.id !== this.lastBossId) {
          this.lastBossId = msg.boss.id;
          const def = ENEMY_DEFS[msg.boss.typeIdx];
          store.triggerBossEntrance(msg.boss.name, def?.roleTip ?? 'Phối hợp STVL & STPT phá khiên!');
          audioManager.playSfx('boss_warning', 0.95);
          audioManager.duckBgm(2200, 0.28);
          this.engine?.shake(0.35, 0.4);
        } else if (!msg.boss) {
          this.lastBossId = null;
        }

        store.applyHudSnap({
          phase: msg.phase,
          isSolo: msg.isSolo,
          wave: msg.wave,
          prepLeft: msg.prepLeft,
          speed: msg.speed,
          gateHp: msg.gateHp,
          maxGateHp: msg.maxGateHp,
          gateShields: msg.gateShields,
          maxGateShields: msg.maxGateShields,
          gateRepairCount: msg.gateRepairCount,
          endlessMode: msg.endlessMode,
          bounty: msg.bounty,
          players: msg.players,
          boss: msg.boss,
          syncWin: msg.syncWin,
        });
        break;
      }

      case 'towers_sync':
        this.engine?.syncTowers(msg.towers, msg.synergies);
        store.setTowers(msg.towers, msg.synergies);
        break;

      case 'vfx_event':
        this.engine?.handleVfxEvents(msg.events);
        for (const ev of msg.events) {
          if (ev.k === 'levelup' && (ev.kind === '6A' || ev.kind === '6B')) {
            store.triggerClimaxBanner(
              'TỐI THƯỢNG GIÁNG THẾ!',
              ev.sub ? `${ev.sub} đã thức tỉnh tuyệt kỹ Cấp 6!` : 'Tháp đã đạt Cấp 6 Tối Thượng!',
              'gold',
            );
          } else if (ev.k === 'levelup' && (ev.kind === '5A' || ev.kind === '5B')) {
            store.triggerClimaxBanner(
              'HUYỀN THOẠI GIÁNG THẾ!',
              ev.sub ? `${ev.sub} đã mở khóa tuyệt kỹ Cấp 5!` : 'Tháp đã đạt Cấp 5 Huyền Thoại!',
              'gold',
            );
          } else if (ev.k === 'sync_ult') {
            store.triggerClimaxBanner(
              'ĐẠI HỘI SỞ THÚ!',
              '+60% ST hỗn hợp • Giải khóa mọi tháp • Hồi 100% HP Cận chiến!',
              'purple',
            );
          } else if (ev.k === 'bounty') {
            store.pushToast(`Thử thách Wave hoàn thành! +${ev.val ?? 0}G (${ev.sub ?? ''})`, 'info');
          }
        }
        break;

      case 'boss_skill':
        store.setBossAlert(msg.bossName, msg.skillName, msg.hint);
        if (msg.kind === 'shield_phys' || msg.kind === 'shield_magic' || msg.kind === 'shield_dual') {
          audioManager.playSfx('boss_shield_up', 0.9);
        } else if (msg.kind === 'break') {
          audioManager.playSfx('boss_shield_break', 0.95);
          this.engine?.shake(0.5, 0.35);
          store.triggerClimaxBanner(msg.skillName, msg.hint, 'cyan');
        } else if (msg.kind === 'sweep') {
          audioManager.playSfx('boss_chainsaw', 0.85);
          this.engine?.shake(0.35, 0.25);
        } else if (msg.kind === 'net') {
          audioManager.playSfx('boss_net_trap', 0.85);
        } else if (msg.kind === 'summon') {
          audioManager.playSfx('boss_whistle_summon', 0.85);
        } else if (msg.kind === 'ram') {
          audioManager.playSfx('boss_train_ram', 0.9);
          this.engine?.shake(0.5, 0.4);
        } else if (msg.kind === 'freeze') {
          audioManager.playSfx('boss_drone_freeze', 0.85);
        } else if (msg.kind === 'quake') {
          audioManager.playSfx('boss_stomp', 0.9);
          this.engine?.shake(0.55, 0.4);
        }
        break;

      case 'coop_ping_bc':
        this.engine?.spawnPing(msg.gx, msg.gz, msg.kind);
        store.pushToast(
          `P${msg.from} Ping: ${
            msg.kind === 'alert'
              ? 'Dồn hỏa lực!'
              : msg.kind === 'cash'
                ? 'Hỗ trợ Vàng!'
                : msg.kind === 'heart'
                  ? 'Cần Cận chiến / Hồi máu!'
                  : 'Sẵn sàng Ultimate Đôi!'
          }`,
          'info',
        );
        break;

      case 'chat_bc':
        store.pushToast(`${msg.emote} ${msg.name}${msg.text ? `: ${msg.text}` : ''}`, 'chat');
        audioManager.playSfx('click', 0.45);
        break;

      case 'game_over':
        store.setGameOver(msg);
        audioManager.duckBgm(3500, 0.15);
        audioManager.playSfx(msg.won ? 'victory_fanfare' : 'defeat_sting', 0.95);
        break;

      case 'error_msg':
        store.pushToast(msg.message, 'warn');
        audioManager.playSfx('error', 0.7);
        break;
    }
  }
}

export const wsClient = new WsClient();
