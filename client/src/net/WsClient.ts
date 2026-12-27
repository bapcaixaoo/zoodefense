import type { ClientMessage, ServerMessage } from '@zoo/shared';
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
        audioManager.play('ready.ogg', 0.6);
        break;

      case 'snap':
        // High-frequency enemy/melee/puddle data goes straight to Three.js engine!
        this.engine?.applySnapshot(msg.enemies, msg.melee, msg.puddles, msg.locks, msg.syncWin);
        store.applyHudSnap({
          phase: msg.phase,
          isSolo: msg.isSolo,
          wave: msg.wave,
          prepLeft: msg.prepLeft,
          speed: msg.speed,
          gateHp: msg.gateHp,
          maxGateHp: msg.maxGateHp,
          players: msg.players,
          boss: msg.boss,
          syncWin: msg.syncWin,
        });
        break;

      case 'towers_sync':
        this.engine?.syncTowers(msg.towers, msg.synergies);
        store.setTowers(msg.towers, msg.synergies);
        break;

      case 'vfx_event':
        this.engine?.handleVfxEvents(msg.events);
        break;

      case 'boss_skill':
        store.setBossAlert(msg.bossName, msg.skillName, msg.hint);
        if (msg.kind === 'shield_phys' || msg.kind === 'shield_magic' || msg.kind === 'shield_dual') {
          audioManager.play('forceField_002.ogg', 0.8);
        } else if (msg.kind === 'break') {
          audioManager.play('power_up.ogg', 0.8);
        } else {
          audioManager.play('impactMetal_heavy_002.ogg', 0.75);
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
        audioManager.play('click1.ogg', 0.4);
        break;

      case 'game_over':
        store.setGameOver(msg);
        audioManager.play(msg.won ? 'you_win.ogg' : 'game_over.ogg', 0.85);
        break;

      case 'error_msg':
        store.pushToast(msg.message, 'warn');
        audioManager.play('error_002.ogg', 0.6);
        break;
    }
  }
}

export const wsClient = new WsClient();
