import type {
  ActivityId,
  ActivityPerformResponse,
  AvatarConfig,
  ChatChannel,
  ChatMessagePayload,
  EmoteId,
  PlayerNeeds,
  PlayerTransactionRecord,
  PublicPlayerInfo,
  RemotePlayerSnapshot,
  WsClientMessage,
  WsServerMessage
} from '@nusalife/shared';

export interface AuthResponse {
  token: string;
  player: PublicPlayerInfo;
  serverTimeMs: number;
  worldEpochMs: number;
}

export interface WorldNetworkCallbacks {
  onStatusChange: (online: boolean) => void;
  onClockSync: (serverTimeMs: number, worldEpochMs: number) => void;
  onWorldPlayers: (players: RemotePlayerSnapshot[]) => void;
  onPlayerJoined: (player: RemotePlayerSnapshot) => void;
  onPlayerMoved: (msg: Extract<WsServerMessage, { type: 'player:moved' }>) => void;
  onPlayerLeft: (id: number) => void;
  onChatReceive: (message: ChatMessagePayload) => void;
  onChatError: (error: string) => void;
  onPlayerEmote: (msg: Extract<WsServerMessage, { type: 'player:emote' }>) => void;
  onPlayerState: (balance: number, needs: PlayerNeeds) => void;
  onPlayerAction: (msg: Extract<WsServerMessage, { type: 'player:action' }>) => void;
  onPlayerAvatar: (id: number, avatar: AvatarConfig) => void;
}

const TOKEN_STORAGE_KEY = 'nusalife_jwt_token';

export class NetworkClient {
  private ws: WebSocket | null = null;
  private lastMoveSentMs = 0;

  getSavedToken(): string | null {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  }

  saveToken(token: string): void {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  }

  clearToken(): void {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }

  async register(input: {
    username: string;
    email: string;
    password: string;
    avatar: Partial<AvatarConfig>;
  }): Promise<AuthResponse> {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input)
    });
    const data = (await res.json()) as AuthResponse & { error?: string };
    if (!res.ok) {
      throw new Error(data.error ?? 'Registrasi gagal');
    }
    this.saveToken(data.token);
    return data;
  }

  async login(input: { identifier: string; password: string }): Promise<AuthResponse> {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input)
    });
    const data = (await res.json()) as AuthResponse & { error?: string };
    if (!res.ok) {
      throw new Error(data.error ?? 'Login gagal');
    }
    this.saveToken(data.token);
    return data;
  }

  async me(token: string): Promise<Omit<AuthResponse, 'token'>> {
    const res = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = (await res.json()) as Omit<AuthResponse, 'token'> & { error?: string };
    if (!res.ok) {
      throw new Error(data.error ?? 'Sesi berakhir');
    }
    return data;
  }

  async savePosition(token: string, x: number, y: number, z: number, yaw: number): Promise<void> {
    await fetch('/api/player/position', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ x, y, z, yaw })
    });
  }

  async performActivity(
    token: string,
    activityId: ActivityId,
    x: number,
    z: number
  ): Promise<ActivityPerformResponse> {
    const res = await fetch('/api/activities/perform', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ activityId, x, z })
    });
    const data = (await res.json()) as ActivityPerformResponse & { error?: string };
    if (!res.ok) {
      throw new Error(data.error ?? 'Gagal menjalankan aktivitas');
    }
    return data;
  }

  async getTransactions(token: string): Promise<{
    balance: number;
    needs: PlayerNeeds;
    transactions: PlayerTransactionRecord[];
  }> {
    const res = await fetch('/api/player/transactions', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = (await res.json()) as {
      balance: number;
      needs: PlayerNeeds;
      transactions: PlayerTransactionRecord[];
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error ?? 'Gagal memuat riwayat transaksi');
    }
    return data;
  }

  async updateAvatar(
    token: string,
    avatar: AvatarConfig
  ): Promise<{ ok: true; avatar: AvatarConfig }> {
    const res = await fetch('/api/player/avatar', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(avatar)
    });
    const data = (await res.json()) as { ok: true; avatar: AvatarConfig; error?: string };
    if (!res.ok) {
      throw new Error(data.error ?? 'Gagal menyimpan tampilan avatar');
    }
    return data;
  }

  connectSocket(token: string, callbacks: WorldNetworkCallbacks): void {
    this.disconnectSocket();
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.addEventListener('open', () => {
      callbacks.onStatusChange(true);
    });

    ws.addEventListener('close', () => {
      callbacks.onStatusChange(false);
    });

    ws.addEventListener('message', (event) => {
      let msg: WsServerMessage;
      try {
        msg = JSON.parse(String(event.data)) as WsServerMessage;
      } catch {
        return;
      }

      if (msg.type === 'clock:sync') {
        callbacks.onClockSync(msg.serverTimeMs, msg.worldEpochMs);
      } else if (msg.type === 'world:players') {
        callbacks.onWorldPlayers(msg.players);
      } else if (msg.type === 'player:joined') {
        callbacks.onPlayerJoined(msg.player);
      } else if (msg.type === 'player:moved') {
        callbacks.onPlayerMoved(msg);
      } else if (msg.type === 'player:left') {
        callbacks.onPlayerLeft(msg.id);
      } else if (msg.type === 'chat:receive') {
        callbacks.onChatReceive(msg.message);
      } else if (msg.type === 'chat:error') {
        callbacks.onChatError(msg.error);
      } else if (msg.type === 'player:emote') {
        callbacks.onPlayerEmote(msg);
      } else if (msg.type === 'player:state') {
        callbacks.onPlayerState(msg.balance, msg.needs);
      } else if (msg.type === 'player:action') {
        callbacks.onPlayerAction(msg);
      } else if (msg.type === 'player:avatar') {
        callbacks.onPlayerAvatar(msg.id, msg.avatar);
      }
    });
  }

  sendChat(channel: ChatChannel, text: string, targetUsername?: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const payload: WsClientMessage = {
      type: 'chat:send',
      channel,
      text,
      targetUsername
    };
    this.ws.send(JSON.stringify(payload));
  }

  sendEmote(emote: EmoteId): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const payload: WsClientMessage = {
      type: 'player:emote',
      emote
    };
    this.ws.send(JSON.stringify(payload));
  }

  sendMove(x: number, y: number, z: number, yaw: number, anim: 'idle' | 'walk'): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    // Throttle pengiriman ke ~10 Hz agar bandwidth hemat
    if (anim === 'walk' && now - this.lastMoveSentMs < 100) return;
    if (anim === 'idle' && now - this.lastMoveSentMs < 250) return;

    this.lastMoveSentMs = now;
    const payload: WsClientMessage = {
      type: 'player:move',
      x,
      y,
      z,
      yaw,
      anim
    };
    this.ws.send(JSON.stringify(payload));
  }

  disconnectSocket(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
