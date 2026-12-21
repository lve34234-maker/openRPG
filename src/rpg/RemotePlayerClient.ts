/**
 * PROJECT ECLIPSE — Real-Time Shared World WebSocket Client
 * Connects to /ws on the Express server, syncs local player state with throttling,
 * smoothly interpolates other players in the same open world, handles automatic
 * reconnection, and powers real-time global world chat.
 */

import { AnimState, Direction8 } from '../game/data/namelessCharacterData.ts';
import { PlayerClassId } from './types.ts';

export interface RemotePlayer {
  id: string;
  name: string;
  classId: PlayerClassId;
  regionId: string;
  dungeonId: string | null;
  interiorId: string | null;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  dir: Direction8;
  state: AnimState;
  frame: number;
  weaponItemId: string;
  weaponStyle: string;
  level: number;
  hp: number;
  maxHp: number;
  swimming: boolean;
  isDead: boolean;
}

export interface WorldChatMessage {
  id: string;
  senderId: string;
  name: string;
  classId: string;
  text: string;
  ts: number;
}

export interface LocalPlayerBroadcast {
  name: string;
  classId: PlayerClassId;
  regionId: string;
  dungeonId: string | null;
  interiorId: string | null;
  x: number;
  y: number;
  dir: Direction8;
  state: AnimState;
  frame: number;
  weaponItemId: string;
  weaponStyle: string;
  level: number;
  hp: number;
  maxHp: number;
  swimming: boolean;
  isDead: boolean;
}

const CLIENT_ID_KEY = 'eclipse_client_id_v1';

function getOrCreateClientId(): string {
  try {
    const existing = window.localStorage.getItem(CLIENT_ID_KEY);
    if (existing && existing.length >= 8) return existing;
    const next = `cli_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    window.localStorage.setItem(CLIENT_ID_KEY, next);
    return next;
  } catch {
    return `cli_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
  }
}

export class RemotePlayerClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private disposed = false;
  private lastSendAt = 0;
  private lastSignature = '';
  private retryDelay = 1200;
  private clientId = getOrCreateClientId();
  private accountUid: string | null = null;
  private inWorld = false;
  private lastLocalState: LocalPlayerBroadcast | null = null;

  selfId = '';
  connected = false;
  onlineCount = 0;
  remotes = new Map<string, RemotePlayer>();

  onOnlineCount?: (count: number) => void;
  onConnectionChange?: (connected: boolean) => void;
  onChatMessage?: (msg: WorldChatMessage) => void;
  onChatHistory?: (msgs: WorldChatMessage[]) => void;

  setAccountUid(uid: string | null): void {
    this.accountUid = uid;
    if (this.inWorld && this.lastLocalState && this.ws?.readyState === WebSocket.OPEN) {
      this.sendRaw({
        type: 'join',
        clientId: this.clientId,
        uid: this.accountUid,
        ...this.lastLocalState,
      });
    }
  }

  enterWorld(initialState?: LocalPlayerBroadcast): void {
    this.inWorld = true;
    if (initialState) this.lastLocalState = initialState;
    if (this.ws?.readyState === WebSocket.OPEN && this.lastLocalState) {
      this.sendRaw({
        type: 'join',
        clientId: this.clientId,
        uid: this.accountUid,
        ...this.lastLocalState,
      });
    }
  }

  leaveWorld(): void {
    this.inWorld = false;
    this.lastSignature = '';
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.sendRaw({ type: 'leave' });
    }
  }

  connect(): void {
    if (this.disposed || this.ws) return;
    const configuredUrl = (import.meta.env.VITE_WS_URL as string | undefined)?.trim();
    if (!configuredUrl && /\.github\.io$/i.test(window.location.hostname)) {
      this.connected = false;
      this.onConnectionChange?.(false);
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = configuredUrl || `${proto}//${window.location.host}/ws`;

    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      this.connected = true;
      this.retryDelay = 1200;
      this.onConnectionChange?.(true);
      if (this.inWorld && this.lastLocalState) {
        this.sendRaw({
          type: 'join',
          clientId: this.clientId,
          uid: this.accountUid,
          ...this.lastLocalState,
        });
      }
      if (this.pingTimer) window.clearInterval(this.pingTimer);
      this.pingTimer = window.setInterval(() => {
        if (this.ws?.readyState === WebSocket.OPEN) {
          this.sendRaw({ type: 'ping' });
        }
      }, 12000);
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(String(evt.data));
        if (msg.type === 'init') {
          this.selfId = msg.selfId || '';
          this.remotes.clear();
          if (Array.isArray(msg.players)) {
            for (const p of msg.players) {
              if (p && p.id !== this.selfId) this.upsertRemote(p);
            }
          }
          if (typeof msg.onlineCount === 'number') {
            this.onlineCount = msg.onlineCount;
            this.onOnlineCount?.(msg.onlineCount);
          }
          if (Array.isArray(msg.chatHistory)) {
            this.onChatHistory?.(msg.chatHistory);
          }
        } else if (msg.type === 'player:joined' || msg.type === 'player:updated') {
          if (msg.player && msg.player.id !== this.selfId) {
            this.upsertRemote(msg.player);
          }
        } else if (msg.type === 'player:left') {
          if (typeof msg.id === 'string') this.remotes.delete(msg.id);
        } else if (msg.type === 'online_count' || msg.type === 'pong') {
          if (typeof msg.count === 'number') {
            this.onlineCount = msg.count;
            this.onOnlineCount?.(msg.count);
          }
        } else if (msg.type === 'chat' && msg.entry) {
          this.onChatMessage?.(msg.entry as WorldChatMessage);
        }
      } catch {
        // ignore malformed packets
      }
    };

    ws.onclose = (evt) => {
      this.connected = false;
      this.ws = null;
      this.remotes.clear();
      this.onConnectionChange?.(false);
      if (this.pingTimer) {
        window.clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      // If replaced by a newer tab/session of the exact same browser/account, don't fight it in a loop!
      if (evt.code === 4000) return;
      this.scheduleReconnect();
    };

    ws.onerror = () => {
      ws.close();
    };
  }

  private scheduleReconnect(): void {
    if (this.disposed || this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.retryDelay = Math.min(8000, this.retryDelay * 1.4);
      this.connect();
    }, this.retryDelay);
  }

  private upsertRemote(raw: Record<string, unknown>): void {
    const id = String(raw.id ?? '');
    if (!id || id === this.selfId) return;
    const tx = Number(raw.x ?? 0);
    const ty = Number(raw.y ?? 0);
    const rawState = String(raw.state ?? '');
    const validState = (Object.values(AnimState) as string[]).includes(rawState)
      ? (rawState as AnimState)
      : AnimState.IDLE;
    const existing = this.remotes.get(id);
    if (existing) {
      existing.name = String(raw.name ?? existing.name);
      existing.classId = (raw.classId as PlayerClassId) ?? existing.classId;
      existing.regionId = String(raw.regionId ?? existing.regionId);
      existing.dungeonId = raw.dungeonId ? String(raw.dungeonId) : null;
      existing.interiorId = raw.interiorId ? String(raw.interiorId) : null;
      existing.targetX = tx;
      existing.targetY = ty;
      // Snap on teleport / huge gap so players don't streak across continents
      if (Math.hypot(tx - existing.x, ty - existing.y) > 420) {
        existing.x = tx;
        existing.y = ty;
      }
      existing.dir = Number(raw.dir ?? existing.dir) as Direction8;
      existing.state = validState;
      existing.frame = Number(raw.frame ?? existing.frame);
      existing.weaponItemId = String(raw.weaponItemId ?? '');
      existing.weaponStyle = String(raw.weaponStyle ?? '');
      existing.level = Number(raw.level ?? 1);
      existing.hp = Number(raw.hp ?? 100);
      existing.maxHp = Math.max(1, Number(raw.maxHp ?? 100));
      existing.swimming = Boolean(raw.swimming);
      existing.isDead = Boolean(raw.isDead);
    } else {
      this.remotes.set(id, {
        id,
        name: String(raw.name ?? '모험가'),
        classId: (raw.classId as PlayerClassId) ?? 'eclipse_knight',
        regionId: String(raw.regionId ?? 'arden'),
        dungeonId: raw.dungeonId ? String(raw.dungeonId) : null,
        interiorId: raw.interiorId ? String(raw.interiorId) : null,
        x: tx,
        y: ty,
        targetX: tx,
        targetY: ty,
        dir: Number(raw.dir ?? 0) as Direction8,
        state: validState,
        frame: Number(raw.frame ?? 0),
        weaponItemId: String(raw.weaponItemId ?? ''),
        weaponStyle: String(raw.weaponStyle ?? ''),
        level: Number(raw.level ?? 1),
        hp: Number(raw.hp ?? 100),
        maxHp: Math.max(1, Number(raw.maxHp ?? 100)),
        swimming: Boolean(raw.swimming),
        isDead: Boolean(raw.isDead),
      });
    }
  }

  interpolate(dt: number): void {
    const k = 1 - Math.exp(-12 * dt);
    for (const p of this.remotes.values()) {
      p.x += (p.targetX - p.x) * k;
      p.y += (p.targetY - p.y) * k;
    }
  }

  sendState(state: LocalPlayerBroadcast, force = false): void {
    this.lastLocalState = state;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    if (!this.inWorld) {
      this.enterWorld(state);
      return;
    }
    const now = performance.now();
    const sig = `${state.name}|${state.classId}|${state.regionId}|${state.dungeonId ?? ''}|${state.interiorId ?? ''}|${Math.round(state.x / 2)}|${Math.round(state.y / 2)}|${state.dir}|${state.state}|${state.frame}|${state.weaponItemId}|${state.isDead}|${state.swimming}`;
    if (!force && sig === this.lastSignature) return;
    if (!force && now - this.lastSendAt < 75) return;
    this.lastSendAt = now;
    this.lastSignature = sig;
    this.sendRaw({ type: 'state', ...state });
  }

  sendChat(text: string): void {
    const cleaned = text.trim().slice(0, 120);
    if (!cleaned) return;
    this.sendRaw({ type: 'chat', text: cleaned });
  }

  private sendRaw(obj: object): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }

  dispose(): void {
    this.disposed = true;
    this.inWorld = false;
    this.remotes.clear();
    if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
    if (this.pingTimer !== null) window.clearInterval(this.pingTimer);
    this.ws?.close();
    this.ws = null;
  }
}
