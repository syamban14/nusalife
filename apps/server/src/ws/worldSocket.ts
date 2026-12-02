import type { FastifyInstance } from 'fastify';
import type { WebSocket } from 'ws';
import {
  clampWorldCoord,
  type RemotePlayerSnapshot,
  type WsClientMessage,
  type WsServerMessage
} from '@nusalife/shared';
import type { ServerConfig } from '../config.js';
import type { NusaLifeDatabase } from '../db/database.js';

interface OnlineClient {
  socket: WebSocket;
  snapshot: RemotePlayerSnapshot;
}

function sendJson(socket: WebSocket, payload: WsServerMessage): void {
  if (socket.readyState === 1) {
    socket.send(JSON.stringify(payload));
  }
}

export function registerWorldSocket(
  app: FastifyInstance,
  db: NusaLifeDatabase,
  config: ServerConfig
): void {
  const onlinePlayers = new Map<number, OnlineClient>();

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

    onlinePlayers.set(userId, { socket, snapshot });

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

  app.addHook('onClose', async () => {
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
}
