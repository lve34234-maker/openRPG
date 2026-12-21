/**
 * PROJECT ECLIPSE — Shared Multiplayer Open-World Server (Express + WebSocket)
 * Runs free on port 3000 alongside Vite dev middlewares (or dist/ in production).
 * Keeps all connected players inside one authoritative shared open world with
 * live position/animation/class/weapon sync and rate-limited global world chat.
 */

import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

const VALID_CLASSES = new Set([
  'eclipse_knight',
  'shadow_blade',
  'blood_alchemist',
  'runic_warden',
]);

const VALID_REGIONS = new Set([
  'arden',
  'eldrion',
  'frostheim',
  'draconia',
  'necropolis',
  'abyss',
  'solaris',
  'eclipse',
]);

const VALID_ANIM_STATES = new Set([
  'IDLE',
  'WALK',
  'RUN',
  'SPRINT',
  'TURN',
  'JUMP',
  'FALL',
  'LANDING',
  'ATTACK_01',
  'ATTACK_02',
  'ATTACK_03',
  'HEAVY_ATTACK',
  'CHARGED_ATTACK',
  'BLOCK',
  'PARRY',
  'DODGE',
  'HIT',
  'HIT_BACK',
  'KNOCKBACK',
  'DEATH',
  'VICTORY',
  'INTERACT',
  'PICKUP',
  'DRINK_POTION',
  'CAST_SKILL',
]);

interface OnlinePlayer {
  id: string;
  clientId: string;
  uid: string | null;
  name: string;
  classId: string;
  regionId: string;
  dungeonId: string | null;
  interiorId: string | null;
  x: number;
  y: number;
  dir: number;
  state: string;
  frame: number;
  weaponItemId: string;
  weaponStyle: string;
  level: number;
  hp: number;
  maxHp: number;
  swimming: boolean;
  isDead: boolean;
  lastSeen: number;
}

interface SocketMeta {
  ws: WebSocket;
  isAlive: boolean;
  inWorld: boolean;
  clientId: string;
  uid: string | null;
}

interface ChatEntry {
  id: string;
  senderId: string;
  name: string;
  classId: string;
  text: string;
  ts: number;
}

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

function finiteNum(raw: unknown, fallback: number, min = -2000000, max = 2000000): number {
  const n = typeof raw === 'number' && Number.isFinite(raw) ? raw : fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeState(existing: OnlinePlayer, payload: Record<string, unknown>): OnlinePlayer {
  const nextName = cleanText(payload.name, 20);
  const nextClass = typeof payload.classId === 'string' && VALID_CLASSES.has(payload.classId)
    ? payload.classId
    : existing.classId;
  const nextRegion = typeof payload.regionId === 'string' && VALID_REGIONS.has(payload.regionId)
    ? payload.regionId
    : existing.regionId;
  const nextDungeon = typeof payload.dungeonId === 'string' ? cleanText(payload.dungeonId, 48) || null : null;
  const nextInterior = typeof payload.interiorId === 'string' ? cleanText(payload.interiorId, 64) || null : null;

  return {
    id: existing.id,
    clientId: existing.clientId,
    uid: existing.uid,
    name: nextName || existing.name,
    classId: nextClass,
    regionId: nextRegion,
    dungeonId: nextDungeon,
    interiorId: nextInterior,
    x: finiteNum(payload.x, existing.x),
    y: finiteNum(payload.y, existing.y),
    dir: Math.round(finiteNum(payload.dir, existing.dir, 0, 7)),
    state: typeof payload.state === 'string' && VALID_ANIM_STATES.has(payload.state)
      ? payload.state
      : existing.state,
    frame: Math.round(finiteNum(payload.frame, existing.frame, 0, 64)),
    weaponItemId: cleanText(payload.weaponItemId, 40),
    weaponStyle: cleanText(payload.weaponStyle, 24),
    level: Math.round(finiteNum(payload.level, existing.level, 1, 999)),
    hp: Math.round(finiteNum(payload.hp, existing.hp, 0, 100000)),
    maxHp: Math.round(finiteNum(payload.maxHp, existing.maxHp, 1, 100000)),
    swimming: Boolean(payload.swimming),
    isDead: Boolean(payload.isDead),
    lastSeen: Date.now(),
  };
}

function toPublicPlayer(p: OnlinePlayer) {
  return {
    id: p.id,
    name: p.name,
    classId: p.classId,
    regionId: p.regionId,
    dungeonId: p.dungeonId,
    interiorId: p.interiorId,
    x: p.x,
    y: p.y,
    dir: p.dir,
    state: p.state,
    frame: p.frame,
    weaponItemId: p.weaponItemId,
    weaponStyle: p.weaponStyle,
    level: p.level,
    hp: p.hp,
    maxHp: p.maxHp,
    swimming: p.swimming,
    isDead: p.isDead,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  const players = new Map<string, OnlinePlayer>();
  const sockets = new Map<string, SocketMeta>();
  const chatRate = new Map<string, number>();
  const chatHistory: ChatEntry[] = [];

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      onlineCount: players.size,
      connectedSockets: sockets.size,
      uptimeSec: Math.round(process.uptime()),
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });

  const broadcast = (msg: object, excludeId?: string) => {
    const raw = JSON.stringify(msg);
    for (const [sid, meta] of sockets.entries()) {
      if (sid === excludeId || meta.ws.readyState !== WebSocket.OPEN) continue;
      meta.ws.send(raw);
    }
  };

  const broadcastCount = () => {
    broadcast({ type: 'online_count', count: players.size });
  };

  const removePlayer = (id: string) => {
    const meta = sockets.get(id);
    if (meta) meta.inWorld = false;
    if (players.delete(id)) {
      broadcast({ type: 'player:left', id }, id);
      broadcastCount();
    }
  };

  const evictDuplicateSessions = (keepId: string, clientId: string, uid: string | null) => {
    for (const [otherId, otherMeta] of Array.from(sockets.entries())) {
      if (otherId === keepId) continue;
      const sameClient = Boolean(clientId) && otherMeta.clientId === clientId;
      const sameUid = Boolean(uid) && otherMeta.uid === uid;
      if (sameClient || sameUid) {
        removePlayer(otherId);
        sockets.delete(otherId);
        chatRate.delete(otherId);
        try {
          otherMeta.ws.close(4000, 'replaced_by_new_session');
        } catch {
          otherMeta.ws.terminate();
        }
      }
    }
  };

  wss.on('connection', (ws) => {
    const id = `p_${crypto.randomBytes(6).toString('hex')}`;
    const meta: SocketMeta = {
      ws,
      isAlive: true,
      inWorld: false,
      clientId: '',
      uid: null,
    };
    sockets.set(id, meta);

    ws.on('pong', () => {
      meta.isAlive = true;
      const p = players.get(id);
      if (p) p.lastSeen = Date.now();
    });

    // Send initial world snapshot WITHOUT spawning this socket into the world yet.
    // A player only enters the shared world after explicitly sending 'join' (clicking 모험 시작).
    ws.send(
      JSON.stringify({
        type: 'init',
        selfId: id,
        players: Array.from(players.values()).map(toPublicPlayer),
        chatHistory: chatHistory.slice(-20),
        onlineCount: players.size,
      })
    );

    ws.on('message', (data) => {
      meta.isAlive = true;
      let parsed: Record<string, unknown>;
      try {
        const text = typeof data === 'string' ? data : data.toString('utf8');
        const obj = JSON.parse(text);
        if (!obj || typeof obj !== 'object') return;
        parsed = obj as Record<string, unknown>;
      } catch {
        return;
      }

      const type = parsed.type;
      if (type === 'join') {
        const clientId = cleanText(parsed.clientId, 64);
        const uid = typeof parsed.uid === 'string' ? cleanText(parsed.uid, 80) || null : null;
        meta.clientId = clientId;
        meta.uid = uid;
        if (clientId || uid) {
          evictDuplicateSessions(id, clientId, uid);
        }

        const base: OnlinePlayer = players.get(id) ?? {
          id,
          clientId,
          uid,
          name: cleanText(parsed.name, 20) || '무명의 기사',
          classId: 'eclipse_knight',
          regionId: 'arden',
          dungeonId: null,
          interiorId: null,
          x: 0,
          y: 95,
          dir: 0,
          state: 'IDLE',
          frame: 0,
          weaponItemId: '',
          weaponStyle: '',
          level: 1,
          hp: 190,
          maxHp: 190,
          swimming: false,
          isDead: false,
          lastSeen: Date.now(),
        };
        const next = sanitizeState(base, parsed);
        next.clientId = clientId;
        next.uid = uid;
        const wasInWorld = meta.inWorld;
        meta.inWorld = true;
        players.set(id, next);

        // Send fresh snapshot to the joining player so they don't see evicted duplicates
        ws.send(
          JSON.stringify({
            type: 'init',
            selfId: id,
            players: Array.from(players.values())
              .filter((p) => p.id !== id)
              .map(toPublicPlayer),
            chatHistory: chatHistory.slice(-20),
            onlineCount: players.size,
          })
        );
        broadcast(
          { type: wasInWorld ? 'player:updated' : 'player:joined', player: toPublicPlayer(next) },
          id
        );
        if (!wasInWorld) broadcastCount();
      } else if (type === 'leave') {
        removePlayer(id);
      } else if (type === 'state') {
        const cur = players.get(id);
        if (!cur || !meta.inWorld) return;
        const next = sanitizeState(cur, parsed);
        players.set(id, next);
        broadcast({ type: 'player:updated', player: toPublicPlayer(next) }, id);
      } else if (type === 'chat') {
        const now = Date.now();
        const prevTs = chatRate.get(id) ?? 0;
        if (now - prevTs < 400) return; // gentle anti-spam rate limit
        const msgText = cleanText(parsed.text, 120);
        if (!msgText) return;
        chatRate.set(id, now);
        const cur = players.get(id);
        const entry: ChatEntry = {
          id: `c_${crypto.randomBytes(5).toString('hex')}`,
          senderId: id,
          name: cur?.name || '무명의 기사',
          classId: cur?.classId || 'eclipse_knight',
          text: msgText,
          ts: now,
        };
        chatHistory.push(entry);
        if (chatHistory.length > 30) chatHistory.shift();
        broadcast({ type: 'chat', entry });
      } else if (type === 'ping') {
        const cur = players.get(id);
        if (cur) cur.lastSeen = Date.now();
        ws.send(JSON.stringify({ type: 'pong', count: players.size }));
      }
    });

    const cleanup = () => {
      if (!sockets.has(id)) return;
      sockets.delete(id);
      chatRate.delete(id);
      if (players.delete(id)) {
        broadcast({ type: 'player:left', id }, id);
        broadcastCount();
      }
    };

    ws.on('close', cleanup);
    ws.on('error', cleanup);
  });

  // Fast WebSocket ping/pong heartbeat reaper (every 10s) to instantly drop ghost/stale sockets
  const reaper = setInterval(() => {
    const staleCutoff = Date.now() - 25000;
    for (const [id, meta] of Array.from(sockets.entries())) {
      const p = players.get(id);
      if (!meta.isAlive || (p && p.lastSeen < staleCutoff)) {
        sockets.delete(id);
        chatRate.delete(id);
        if (players.delete(id)) {
          broadcast({ type: 'player:left', id });
          broadcastCount();
        }
        try {
          meta.ws.terminate();
        } catch {
          // ignore
        }
        continue;
      }
      meta.isAlive = false;
      try {
        meta.ws.ping();
      } catch {
        // ignore
      }
    }
  }, 10000);
  reaper.unref();

  // Serve Vite middlewares in dev, or built dist/ in production
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    if (fs.existsSync(indexHtml)) {
      app.use(
        express.static(distDir, {
          setHeaders: (res, filePath) => {
            if (filePath.endsWith(`${path.sep}index.html`)) {
              res.setHeader('Cache-Control', 'no-store');
            }
          },
        }),
      );
      app.use((req, res) => {
        if (/\.[a-z0-9]+$/i.test(req.path)) {
          res.status(404).end();
          return;
        }
        res.setHeader('Cache-Control', 'no-store');
        res.sendFile(indexHtml);
      });
    } else {
      console.error(`[PROJECT ECLIPSE] Missing build output at ${indexHtml}. Run "npm run build" before starting in production.`);
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[PROJECT ECLIPSE] Multiplayer server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
