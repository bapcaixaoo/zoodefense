import crypto from 'node:crypto';
import type { WebSocket } from 'ws';
import type { ClientMessage, ServerMessage } from '@zoo/shared';
import { Simulation } from './Simulation.js';

const MAX_ROOMS = 20;
const EMPTY_GC_MS = 60_000;
const FINISHED_GC_MS = 5 * 60_000;

interface ClientSlot {
  slot: 1 | 2;
  token: string;
  ws: WebSocket | null;
}

class Room {
  public readonly id: string;
  public readonly sim: Simulation;
  public clients: (ClientSlot | null)[] = [null, null];
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private gcTimer: ReturnType<typeof setTimeout> | null = null;
  private onDispose: (id: string) => void;

  constructor(id: string, onDispose: (id: string) => void) {
    this.id = id;
    this.onDispose = onDispose;
    this.sim = new Simulation({
      send: (msg) => this.broadcast(msg),
    });
  }

  public startLoop(): void {
    if (this.tickTimer) return;
    this.tickTimer = setInterval(() => {
      this.sim.tick10Hz();
      if (this.sim.phase === 'won' || this.sim.phase === 'lost') {
        this.scheduleGc(FINISHED_GC_MS);
      }
    }, 100);
  }

  public stopLoop(): void {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  public broadcast(msg: ServerMessage): void {
    const raw = JSON.stringify(msg);
    for (const c of this.clients) {
      if (c?.ws && c.ws.readyState === 1) {
        c.ws.send(raw);
      }
    }
  }

  public sendTo(slot: 1 | 2, msg: ServerMessage): void {
    const c = this.clients[slot - 1];
    if (c?.ws && c.ws.readyState === 1) {
      c.ws.send(JSON.stringify(msg));
    }
  }

  public join(
    ws: WebSocket,
    name: string,
    token?: string,
  ): { slot: 1 | 2; token: string } | { error: string } {
    this.clearGc();

    // F5 Reconnect by token
    if (token) {
      for (const c of this.clients) {
        if (c && c.token === token) {
          c.ws = ws;
          this.sim.players[c.slot - 1].connected = true;
          this.sim.players[c.slot - 1].name = name.trim().slice(0, 18) || this.sim.players[c.slot - 1].name;
          return { slot: c.slot, token: c.token };
        }
      }
    }

    // Assign first open seat
    for (const idx of [0, 1] as const) {
      if (!this.clients[idx]) {
        const slot = (idx + 1) as 1 | 2;
        const newToken = crypto.randomBytes(12).toString('hex');
        this.clients[idx] = { slot, token: newToken, ws };
        this.sim.players[idx].connected = true;
        this.sim.players[idx].name = name.trim().slice(0, 18) || `Đội Trưởng ${slot}`;
        return { slot, token: newToken };
      }
    }

    // If seat is disconnected, let new socket take over
    for (const idx of [0, 1] as const) {
      const c = this.clients[idx];
      if (c && (!c.ws || c.ws.readyState !== 1)) {
        c.ws = ws;
        this.sim.players[idx].connected = true;
        this.sim.players[idx].name = name.trim().slice(0, 18) || `Đội Trưởng ${idx + 1}`;
        return { slot: c.slot, token: c.token };
      }
    }

    return { error: 'Phòng đã đầy (tối đa 2 người chơi).' };
  }

  public detach(ws: WebSocket): void {
    for (const c of this.clients) {
      if (c && c.ws === ws) {
        c.ws = null;
        this.sim.players[c.slot - 1].connected = false;
      }
    }
    const anyConnected = this.clients.some((c) => c?.ws && c.ws.readyState === 1);
    if (!anyConnected) {
      this.stopLoop();
      this.scheduleGc(EMPTY_GC_MS);
    } else {
      this.sim.emitSnap();
    }
  }

  public scheduleGc(ms: number): void {
    if (this.gcTimer) return;
    this.gcTimer = setTimeout(() => {
      this.dispose();
      this.onDispose(this.id);
    }, ms);
  }

  public clearGc(): void {
    if (this.gcTimer) {
      clearTimeout(this.gcTimer);
      this.gcTimer = null;
    }
  }

  public dispose(): void {
    this.stopLoop();
    this.clearGc();
    for (const c of this.clients) {
      if (c?.ws && c.ws.readyState === 1) {
        c.ws.close(1000, 'Room closed');
      }
    }
    this.clients = [null, null];
  }
}

export class RoomManager {
  private rooms = new Map<string, Room>();
  private socketRoom = new WeakMap<WebSocket, { room: Room; slot: 1 | 2 }>();

  public getRoomCount(): number {
    return this.rooms.size;
  }

  public handleMessage(ws: WebSocket, msg: ClientMessage): void {
    if (msg.type === 'join_room') {
      const roomId = (msg.roomId || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || 'ZOO01';
      let room = this.rooms.get(roomId);
      if (!room) {
        if (this.rooms.size >= MAX_ROOMS) {
          ws.send(JSON.stringify({ type: 'error_msg', message: 'Server đã đầy (20/20 phòng). Vui lòng thử lại sau!' }));
          return;
        }
        room = new Room(roomId, (id) => this.rooms.delete(id));
        this.rooms.set(roomId, room);
      }

      const res = room.join(ws, msg.name, msg.token);
      if ('error' in res) {
        ws.send(JSON.stringify({ type: 'error_msg', message: res.error }));
        return;
      }

      this.socketRoom.set(ws, { room, slot: res.slot });
      room.sendTo(res.slot, {
        type: 'room_joined',
        roomId: room.id,
        you: res.slot,
        token: res.token,
        isSolo: room.sim.isSolo,
        phase: room.sim.phase,
        players: room.sim.players,
      });
      room.broadcast(room.sim.getTowersSyncPacket());
      room.sim.emitSnap();
      if (room.sim.phase === 'prep' || room.sim.phase === 'wave') {
        room.startLoop();
      }
      return;
    }

    const ctx = this.socketRoom.get(ws);
    if (!ctx) return;
    const { room, slot } = ctx;
    const sim = room.sim;

    let err: string | null = null;
    switch (msg.type) {
      case 'start_solo':
        sim.startGame(true);
        room.startLoop();
        break;
      case 'start_coop':
        sim.startGame(false);
        room.startLoop();
        break;
      case 'restart_game':
        sim.startGame(sim.isSolo);
        room.startLoop();
        break;
      case 'ready_wave':
        sim.readyWave(slot);
        break;
      case 'set_speed':
        sim.setSpeed(msg.speed);
        break;
      case 'tower_build':
        err = sim.buildTower(slot, msg.slotIdx, msg.towerType);
        break;
      case 'tower_upgrade':
        err = sim.upgradeTower(slot, msg.slotIdx, msg.targetLevel);
        break;
      case 'tower_equip_mod':
        err = sim.equipTowerMod(slot, msg.slotIdx, msg.mod);
        break;
      case 'tower_sell':
        err = sim.sellTower(slot, msg.slotIdx);
        break;
      case 'upgrade_tech':
        err = sim.upgradeTech(slot, msg.branch);
        break;
      case 'gate_repair':
        err = sim.repairGate(slot);
        break;
      case 'gate_buy_shield':
        err = sim.buyGateShield(slot);
        break;
      case 'continue_endless':
        err = sim.continueEndless();
        break;
      case 'set_rally':
        err = sim.setRally(slot, msg.slotIdx, msg.gx, msg.gz);
        break;
      case 'set_target_mode':
        err = sim.setTargetMode(slot, msg.slotIdx, msg.mode);
        break;
      case 'send_gold':
        err = sim.sendGold(slot, msg.amount);
        break;
      case 'cast_ultimate':
        err = sim.castUltimate(slot, msg.kind, msg.gx, msg.gz);
        break;
      case 'coop_ping':
        room.broadcast({
          type: 'coop_ping_bc',
          from: slot,
          kind: msg.kind,
          gx: msg.gx,
          gz: msg.gz,
        });
        break;
      case 'chat_emote':
        room.broadcast({
          type: 'chat_bc',
          from: slot,
          name: sim.players[slot - 1].name,
          emote: msg.emote,
          text: msg.text?.slice(0, 80),
        });
        break;
    }

    if (err) {
      room.sendTo(slot, { type: 'error_msg', message: err });
    } else if (sim.phase !== 'lobby') {
      sim.emitSnap();
    }
  }

  public handleDisconnect(ws: WebSocket): void {
    const ctx = this.socketRoom.get(ws);
    if (!ctx) return;
    ctx.room.detach(ws);
    this.socketRoom.delete(ws);
  }

  public disposeAll(): void {
    for (const room of this.rooms.values()) {
      room.dispose();
    }
    this.rooms.clear();
  }
}
