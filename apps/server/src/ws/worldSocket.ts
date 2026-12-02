import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { WebSocket } from 'ws';
import {
  EMOTE_META,
  clampWorldCoord,
  type AvatarConfig,
  type ChatChannel,
  type ChatMessagePayload,
  type EmoteId,
  type PlayerNeeds,
  type RemotePlayerSnapshot,
  type WsClientMessage,
  type WsServerMessage
} from '@nusalife/shared';
import type { ServerConfig } from '../config.js';
import type { NusaLifeDatabase } from '../db/database.js';

const PROXIMITY_CHAT_RADIUS = 20;
const EMOTE_BROADCAST_RADIUS = 25;
const SOCIAL_RATE_LIMIT_MS = 600;
const MAX_CHAT_LENGTH = 180;

interface OnlineClient {
  socket: WebSocket;
  snapshot: RemotePlayerSnapshot;
  lastSocialAtMs: number;
}

function sanitizeChatText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_CHAT_LENGTH);
}

function sendJson(socket: WebSocket, payload: WsServerMessage): void {
  if (socket.readyState === 1) {
    socket.send(JSON.stringify(payload));
  }
}

export interface WorldSocketHub {
  broadcastAction: (userId: number, bubbleText: string) => void;
  pushPlayerState: (userId: number, balance: number, needs: PlayerNeeds) => void;
  broadcastAvatarUpdate: (userId: number, avatar: AvatarConfig) => void;
}

export function registerWorldSocket(
  app: FastifyInstance,
  db: NusaLifeDatabase,
  config: ServerConfig
): WorldSocketHub {
  const onlinePlayers = new Map<number, OnlineClient>();

  function pushPlayerState(userId: number, balance: number, needs: PlayerNeeds): void {
    const client = onlinePlayers.get(userId);
    if (!client) return;
    sendJson(client.socket, { type: 'player:state', balance, needs });
  }

  function broadcastAction(userId: number, bubbleText: string): void {
    const sender = onlinePlayers.get(userId);
    if (!sender) return;
    for (const client of onlinePlayers.values()) {
      const dist = Math.hypot(
        client.snapshot.x - sender.snapshot.x,
        client.snapshot.z - sender.snapshot.z
      );
      if (dist <= EMOTE_BROADCAST_RADIUS) {
        sendJson(client.socket, {
          type: 'player:action',
          id: userId,
          username: sender.snapshot.username,
          bubbleText
        });
      }
    }
  }

  function broadcastExcept(senderId: number, payload: WsServerMessage): void {
    const raw = JSON.stringify(payload);
    for (const [id, client] of onlinePlayers.entries()) {
      if (id !== senderId && client.socket.readyState === 1) {
        client.socket.send(raw);
      }
    }
  }

  app.get('/ws', { websocket: true }, (socket, request) => {
    const query = request.query as { token?: string };
    const token = query.token;
    if (!token) {
      socket.close(4001, 'Token diperlukan');
      return;
    }

    let userId: number;
    try {
      const payload = app.jwt.verify<{ sub: number; username: string }>(token);
      userId = Number(payload.sub);
    } catch {
      socket.close(4001, 'Token tidak valid');
      return;
    }

    const profile = db.getPlayerProfileById(userId);
    if (!profile) {
      socket.close(4001, 'Profil warga tidak ditemukan');
      return;
    }

    // Jika pemain sudah terhubung dari tab lama, tutup socket lama dengan aman
    const existing = onlinePlayers.get(userId);
    if (existing && existing.socket !== socket) {
      existing.socket.close(4000, 'Login dari sesi baru');
    }

    const snapshot: RemotePlayerSnapshot = {
      id: profile.id,
      username: profile.username,
      avatar: profile.avatar,
      x: profile.state.x,
      y: profile.state.y,
      z: profile.state.z,
      yaw: profile.state.yaw,
      anim: 'idle'
    };

    onlinePlayers.set(userId, { socket, snapshot, lastSocialAtMs: 0 });

    sendJson(socket, {
      type: 'clock:sync',
      serverTimeMs: Date.now(),
      worldEpochMs: config.worldEpochMs
    });

    const peers: RemotePlayerSnapshot[] = [];
    for (const [peerId, client] of onlinePlayers.entries()) {
      if (peerId !== userId) {
        peers.push(client.snapshot);
      }
    }
    sendJson(socket, { type: 'world:players', players: peers });

    broadcastExcept(userId, { type: 'player:joined', player: snapshot });

    socket.on('message', (rawData: Buffer | ArrayBuffer | Buffer[]) => {
      let msg: WsClientMessage;
      try {
        msg = JSON.parse(rawData.toString()) as WsClientMessage;
      } catch {
        return;
      }

      if (msg.type === 'ping') {
        sendJson(socket, {
          type: 'pong',
          clientTimeMs: msg.clientTimeMs,
          serverTimeMs: Date.now()
        });
        return;
      }

      if (msg.type === 'player:move') {
        const entry = onlinePlayers.get(userId);
        if (!entry) return;

        const safeX = clampWorldCoord(Number(msg.x) || 0);
        const safeZ = clampWorldCoord(Number(msg.z) || 0);
        const safeY = Math.max(0, Math.min(20, Number(msg.y) || 0));
        const safeYaw = Number.isFinite(msg.yaw) ? msg.yaw : 0;
        const anim = msg.anim === 'walk' ? 'walk' : 'idle';

        entry.snapshot.x = safeX;
        entry.snapshot.y = safeY;
        entry.snapshot.z = safeZ;
        entry.snapshot.yaw = safeYaw;
        entry.snapshot.anim = anim;

        broadcastExcept(userId, {
          type: 'player:moved',
          id: userId,
          x: safeX,
          y: safeY,
          z: safeZ,
          yaw: safeYaw,
          anim
        });
        return;
      }

      if (msg.type === 'chat:send') {
        const sender = onlinePlayers.get(userId);
        if (!sender) return;

        const nowMs = Date.now();
        if (nowMs - sender.lastSocialAtMs < SOCIAL_RATE_LIMIT_MS) {
          sendJson(socket, { type: 'chat:error', error: 'Terlalu cepat mengirim pesan.' });
          return;
        }

        const cleanText = sanitizeChatText(msg.text);
        if (!cleanText) return;

        const channel: ChatChannel =
          msg.channel === 'global' || msg.channel === 'dm' ? msg.channel : 'proximity';
        sender.lastSocialAtMs = nowMs;

        if (channel === 'dm') {
          const targetNameQuery = sanitizeChatText(msg.targetUsername ?? '').toLowerCase();
          if (!targetNameQuery) {
            sendJson(socket, { type: 'chat:error', error: 'Username tujuan DM wajib diisi.' });
            return;
          }
          let targetClient: OnlineClient | undefined;
          for (const client of onlinePlayers.values()) {
            if (client.snapshot.username.toLowerCase() === targetNameQuery) {
              targetClient = client;
              break;
            }
          }
          if (!targetClient) {
            sendJson(socket, {
              type: 'chat:error',
              error: `Warga "${msg.targetUsername}" sedang tidak online.`
            });
            return;
          }

          const dmPayload: ChatMessagePayload = {
            id: randomUUID(),
            channel: 'dm',
            senderId: userId,
            senderName: sender.snapshot.username,
            targetId: targetClient.snapshot.id,
            targetName: targetClient.snapshot.username,
            text: cleanText,
            sentAtMs: nowMs
          };
          sendJson(sender.socket, { type: 'chat:receive', message: dmPayload });
          if (targetClient.snapshot.id !== userId) {
            sendJson(targetClient.socket, { type: 'chat:receive', message: dmPayload });
          }
          const updatedMood = db.boostPlayerMood(userId, 1);
          if (updatedMood) pushPlayerState(userId, updatedMood.balance, updatedMood.needs);
          return;
        }

        const payload: ChatMessagePayload = {
          id: randomUUID(),
          channel,
          senderId: userId,
          senderName: sender.snapshot.username,
          text: cleanText,
          sentAtMs: nowMs
        };

        for (const client of onlinePlayers.values()) {
          if (channel === 'proximity') {
            const dist = Math.hypot(
              client.snapshot.x - sender.snapshot.x,
              client.snapshot.z - sender.snapshot.z
            );
            if (dist > PROXIMITY_CHAT_RADIUS) continue;
          }
          sendJson(client.socket, { type: 'chat:receive', message: payload });
        }
        const updatedMood = db.boostPlayerMood(userId, 1);
        if (updatedMood) pushPlayerState(userId, updatedMood.balance, updatedMood.needs);
        return;
      }

      if (msg.type === 'player:emote') {
        const sender = onlinePlayers.get(userId);
        if (!sender) return;

        const nowMs = Date.now();
        if (nowMs - sender.lastSocialAtMs < SOCIAL_RATE_LIMIT_MS) return;

        const emoteKey = msg.emote as EmoteId;
        if (!(emoteKey in EMOTE_META)) return;
        sender.lastSocialAtMs = nowMs;

        for (const client of onlinePlayers.values()) {
          const dist = Math.hypot(
            client.snapshot.x - sender.snapshot.x,
            client.snapshot.z - sender.snapshot.z
          );
          if (dist <= EMOTE_BROADCAST_RADIUS) {
            sendJson(client.socket, {
              type: 'player:emote',
              id: userId,
              username: sender.snapshot.username,
              emote: emoteKey
            });
          }
        }
        const updatedMood = db.boostPlayerMood(userId, 1);
        if (updatedMood) pushPlayerState(userId, updatedMood.balance, updatedMood.needs);
      }
    });

    socket.on('close', () => {
      const current = onlinePlayers.get(userId);
      if (current && current.socket === socket) {
        db.updatePlayerPosition(
          userId,
          current.snapshot.x,
          current.snapshot.y,
          current.snapshot.z,
          current.snapshot.yaw
        );
        onlinePlayers.delete(userId);
        broadcastExcept(userId, { type: 'player:left', id: userId });
      }
    });
  });

  const decayTimer = setInterval(() => {
    for (const uid of onlinePlayers.keys()) {
      const decayed = db.applyPassiveNeedsDecay(uid);
      if (decayed) {
        pushPlayerState(uid, decayed.balance, decayed.needs);
      }
    }
  }, 30_000);

  app.addHook('onClose', async () => {
    clearInterval(decayTimer);
    for (const [uid, client] of onlinePlayers.entries()) {
      db.updatePlayerPosition(
        uid,
        client.snapshot.x,
        client.snapshot.y,
        client.snapshot.z,
        client.snapshot.yaw
      );
      client.socket.close(1001, 'Server shutting down');
    }
    onlinePlayers.clear();
  });

  function broadcastAvatarUpdate(userId: number, avatar: AvatarConfig): void {
    const client = onlinePlayers.get(userId);
    if (client) {
      client.snapshot.avatar = avatar;
    }
    broadcastExcept(userId, { type: 'player:avatar', id: userId, avatar });
  }

  return {
    broadcastAction,
    pushPlayerState,
    broadcastAvatarUpdate
  };
}
