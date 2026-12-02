import type { ActivityId } from './activities.js';
import type { ZoneId } from './world.js';

export type HeadwearStyle = 'hair' | 'hijab' | 'peci';

export interface AvatarConfig {
  skinColor: string;
  headwear: HeadwearStyle;
  hairColor: string;
  shirtColor: string;
  pantsColor: string;
  shoeColor: string;
}

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  skinColor: '#e0ac8b',
  headwear: 'hair',
  hairColor: '#1f2937',
  shirtColor: '#0f9d78',
  pantsColor: '#334155',
  shoeColor: '#111827'
};

export const AVATAR_PRESETS = {
  skin: ['#f5d0b5', '#e5b293', '#d99b78', '#c6865c', '#8d5524'],
  hair: ['#111827', '#3f2a1d', '#0f9d78', '#e11d48', '#f8fafc'],
  shirt: ['#0f9d78', '#2563eb', '#d97706', '#7c3aed', '#e11d48', '#f8fafc'],
  pants: ['#1e293b', '#334155', '#3f3f46', '#78350f', '#0f172a'],
  shoe: ['#111827', '#451a03', '#334155', '#f1f5f9']
} as const;

export interface PlayerNeeds {
  hunger: number;
  thirst: number;
  energy: number;
  spiritual: number;
  mood: number;
}

export interface PlayerState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  zone: ZoneId;
  balance: number;
  needs: PlayerNeeds;
}

export interface PublicPlayerInfo {
  id: number;
  username: string;
  avatar: AvatarConfig;
  state: PlayerState;
}

export interface RemotePlayerSnapshot {
  id: number;
  username: string;
  avatar: AvatarConfig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  anim: 'idle' | 'walk';
}

export type ChatChannel = 'proximity' | 'global' | 'dm';

export type EmoteId = 'wave' | 'smile' | 'pray' | 'cheer' | 'sit';

export const EMOTE_META: Record<EmoteId, { label: string; bubble: string }> = {
  wave: { label: 'Sapa', bubble: '👋 Halo!' },
  smile: { label: 'Senyum', bubble: '😊' },
  pray: { label: 'Doa', bubble: '🤲 Aamiin' },
  cheer: { label: 'Semangat', bubble: '💪 Semangat!' },
  sit: { label: 'Santai', bubble: '☕ Santai dulu' }
};

export interface ChatMessagePayload {
  id: string;
  channel: ChatChannel;
  senderId: number;
  senderName: string;
  targetId?: number;
  targetName?: string;
  text: string;
  sentAtMs: number;
}

export type WsClientMessage =
  | {
      type: 'ping';
      clientTimeMs: number;
    }
  | {
      type: 'player:move';
      x: number;
      y: number;
      z: number;
      yaw: number;
      anim: 'idle' | 'walk';
    }
  | {
      type: 'chat:send';
      channel: ChatChannel;
      text: string;
      targetUsername?: string;
    }
  | {
      type: 'player:emote';
      emote: EmoteId;
    };

export interface PlayerTransactionRecord {
  id: number;
  kind: string;
  amount: number;
  note: string;
  createdAt: string;
}

export interface ActivityPerformResponse {
  ok: true;
  activityId: ActivityId;
  message: string;
  bonusApplied: boolean;
  balance: number;
  needs: PlayerNeeds;
  cooldownUntilMs: number;
}

export type WsServerMessage =
  | {
      type: 'pong';
      clientTimeMs: number;
      serverTimeMs: number;
    }
  | {
      type: 'clock:sync';
      serverTimeMs: number;
      worldEpochMs: number;
    }
  | {
      type: 'world:players';
      players: RemotePlayerSnapshot[];
    }
  | {
      type: 'player:joined';
      player: RemotePlayerSnapshot;
    }
  | {
      type: 'player:moved';
      id: number;
      x: number;
      y: number;
      z: number;
      yaw: number;
      anim: 'idle' | 'walk';
    }
  | {
      type: 'player:left';
      id: number;
    }
  | {
      type: 'chat:receive';
      message: ChatMessagePayload;
    }
  | {
      type: 'chat:error';
      error: string;
    }
  | {
      type: 'player:emote';
      id: number;
      username: string;
      emote: EmoteId;
    }
  | {
      type: 'player:state';
      balance: number;
      needs: PlayerNeeds;
    }
  | {
      type: 'player:action';
      id: number;
      username: string;
      bubbleText: string;
    }
  | {
      type: 'player:avatar';
      id: number;
      avatar: AvatarConfig;
    };
