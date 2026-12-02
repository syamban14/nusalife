import { computeGameTime, type GameTimePhase } from './clock.js';
import type { AvatarConfig } from './types.js';
import type { ZoneId } from './world.js';

export type NpcRole =
  | 'pejalan'
  | 'penjaga-warung'
  | 'pekerja'
  | 'jamaah'
  | 'penghuni-kos';

export interface NpcWaypoint {
  x: number;
  z: number;
  yaw?: number;
}

export interface NpcDefinition {
  id: string;
  name: string;
  role: NpcRole;
  roleLabel: string;
  homeZone: ZoneId;
  avatar: AvatarConfig;
  speed: number;
  pauseMs: number;
  waypoints: ReadonlyArray<NpcWaypoint>;
  prayerSpot?: { x: number; z: number; yaw: number };
}

export interface NpcPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  anim: 'idle' | 'walk';
}

const PRAYER_PHASES: ReadonlySet<GameTimePhase> = new Set([
  'Subuh',
  'Dzuhur',
  'Ashar',
  'Maghrib',
  'Isya'
]);

export const DISTRICT_1_NPCS: ReadonlyArray<NpcDefinition> = [
  {
    id: 'npc-siti',
    name: 'Mbak Siti',
    role: 'penjaga-warung',
    roleLabel: 'Penjaga Tenant Foodcourt',
    homeZone: 'warung',
    avatar: {
      skinColor: '#d99b78',
      headwear: 'hijab',
      hairColor: '#1f2937',
      shirtColor: '#d97706',
      pantsColor: '#3f3f46',
      shoeColor: '#1f2937'
    },
    speed: 1.8,
    pauseMs: 4000,
    waypoints: [
      { x: -32.2, z: -2.0, yaw: Math.PI / 2 },
      { x: -32.2, z: 2.5, yaw: Math.PI / 2 },
      { x: -29.5, z: 0.0, yaw: Math.PI / 2 }
    ]
  },
  {
    id: 'npc-eko',
    name: 'Mas Eko',
    role: 'penjaga-warung',
    roleLabel: 'Barista Kopi Foodcourt',
    homeZone: 'warung',
    avatar: {
      skinColor: '#c98863',
      headwear: 'hair',
      hairColor: '#18181b',
      shirtColor: '#b45309',
      pantsColor: '#1e293b',
      shoeColor: '#0f172a'
    },
    speed: 2.0,
    pauseMs: 3200,
    waypoints: [
      { x: -31.8, z: 4.5, yaw: Math.PI / 2 },
      { x: -27.2, z: 2.0, yaw: -Math.PI / 2 },
      { x: -27.2, z: -3.5, yaw: 0 }
    ]
  },
  {
    id: 'npc-ahmad',
    name: 'Pak Ahmad',
    role: 'jamaah',
    roleLabel: 'Marbot & Jamaah Masjid',
    homeZone: 'masjid',
    avatar: {
      skinColor: '#d49a73',
      headwear: 'peci',
      hairColor: '#374151',
      shirtColor: '#f8fafc',
      pantsColor: '#1e293b',
      shoeColor: '#111827'
    },
    speed: 2.1,
    pauseMs: 3500,
    waypoints: [
      { x: -2.5, z: -21.8, yaw: 0 },
      { x: 2.5, z: -21.8, yaw: 0 },
      { x: 0, z: -20.8, yaw: 0 }
    ],
    prayerSpot: { x: -2.0, z: -22.2, yaw: Math.PI }
  },
  {
    id: 'npc-aisyah',
    name: 'Bu Aisyah',
    role: 'jamaah',
    roleLabel: 'Jamaah & Pengajar',
    homeZone: 'masjid',
    avatar: {
      skinColor: '#e5b293',
      headwear: 'hijab',
      hairColor: '#1f2937',
      shirtColor: '#0f9d78',
      pantsColor: '#334155',
      shoeColor: '#1e293b'
    },
    speed: 2.2,
    pauseMs: 3000,
    waypoints: [
      { x: 3.0, z: -21.5, yaw: -Math.PI / 2 },
      { x: 7.0, z: -21.8, yaw: 0 },
      { x: -3.5, z: -21.8, yaw: Math.PI / 2 }
    ],
    prayerSpot: { x: 2.0, z: -22.2, yaw: Math.PI }
  },
  {
    id: 'npc-farhan',
    name: 'Farhan',
    role: 'jamaah',
    roleLabel: 'Warga & Jamaah',
    homeZone: 'masjid',
    avatar: {
      skinColor: '#c68b67',
      headwear: 'peci',
      hairColor: '#111827',
      shirtColor: '#059669',
      pantsColor: '#1f2937',
      shoeColor: '#0f172a'
    },
    speed: 2.6,
    pauseMs: 2500,
    waypoints: [
      { x: 0, z: -21.5 },
      { x: 0, z: -8.5 },
      { x: 3.5, z: -8.5 },
      { x: 0, z: -8.5 }
    ],
    prayerSpot: { x: 0, z: -22.0, yaw: Math.PI }
  },
  {
    id: 'npc-dimas',
    name: 'Dimas',
    role: 'pekerja',
    roleLabel: 'Desainer Smart City',
    homeZone: 'kantor',
    avatar: {
      skinColor: '#dba27e',
      headwear: 'hair',
      hairColor: '#18181b',
      shirtColor: '#2563eb',
      pantsColor: '#1e293b',
      shoeColor: '#111827'
    },
    speed: 2.5,
    pauseMs: 2800,
    waypoints: [
      { x: 22.0, z: -5.5 },
      { x: 22.0, z: 5.5 },
      { x: 21.2, z: 0.0 }
    ]
  },
  {
    id: 'npc-nadia',
    name: 'Nadia',
    role: 'pekerja',
    roleLabel: 'Analis Energi Hijau',
    homeZone: 'kantor',
    avatar: {
      skinColor: '#eac0a2',
      headwear: 'hijab',
      hairColor: '#1f2937',
      shirtColor: '#0284c7',
      pantsColor: '#334155',
      shoeColor: '#1f2937'
    },
    speed: 2.4,
    pauseMs: 3000,
    waypoints: [
      { x: 21.8, z: 0.0 },
      { x: 8.5, z: 0.0 },
      { x: 8.5, z: 3.5 },
      { x: 8.5, z: 0.0 }
    ]
  },
  {
    id: 'npc-bagas',
    name: 'Bagas',
    role: 'pekerja',
    roleLabel: 'Developer Coworking',
    homeZone: 'kantor',
    avatar: {
      skinColor: '#bf805d',
      headwear: 'hair',
      hairColor: '#09090b',
      shirtColor: '#4f46e5',
      pantsColor: '#0f172a',
      shoeColor: '#1e293b'
    },
    speed: 2.7,
    pauseMs: 2400,
    waypoints: [
      { x: 21.5, z: 4.0 },
      { x: 21.5, z: -4.0 },
      { x: 22.4, z: -1.5 }
    ]
  },
  {
    id: 'npc-rani',
    name: 'Rani',
    role: 'penghuni-kos',
    roleLabel: 'Mahasiswi & Penghuni Kos',
    homeZone: 'kos',
    avatar: {
      skinColor: '#e3b090',
      headwear: 'hair',
      hairColor: '#27272a',
      shirtColor: '#7c3aed',
      pantsColor: '#334155',
      shoeColor: '#1e293b'
    },
    speed: 2.3,
    pauseMs: 3000,
    waypoints: [
      { x: -5.5, z: 22.2 },
      { x: 5.5, z: 22.2 },
      { x: 0.0, z: 21.2 }
    ]
  },
  {
    id: 'npc-reza',
    name: 'Reza',
    role: 'penghuni-kos',
    roleLabel: 'Kreator Konten Nusantara',
    homeZone: 'kos',
    avatar: {
      skinColor: '#cb8e6a',
      headwear: 'peci',
      hairColor: '#18181b',
      shirtColor: '#8b5cf6',
      pantsColor: '#1f2937',
      shoeColor: '#111827'
    },
    speed: 2.4,
    pauseMs: 2800,
    waypoints: [
      { x: 0.0, z: 22.0 },
      { x: 0.0, z: 8.5 },
      { x: -3.5, z: 8.5 },
      { x: 0.0, z: 8.5 }
    ]
  },
  {
    id: 'npc-dewi',
    name: 'Dewi',
    role: 'pejalan',
    roleLabel: 'Warga Alun-Alun',
    homeZone: 'alun-alun',
    avatar: {
      skinColor: '#e4b393',
      headwear: 'hijab',
      hairColor: '#1f2937',
      shirtColor: '#ec4899',
      pantsColor: '#334155',
      shoeColor: '#111827'
    },
    speed: 2.2,
    pauseMs: 2600,
    waypoints: [
      { x: 0, z: -8.5 },
      { x: 6.5, z: -2.0 },
      { x: 8.5, z: 0 },
      { x: 2.0, z: 6.5 },
      { x: 0, z: 8.5 },
      { x: -6.5, z: 2.0 },
      { x: -8.5, z: 0 },
      { x: -2.0, z: -6.5 }
    ]
  },
  {
    id: 'npc-hendra',
    name: 'Pak Hendra',
    role: 'pejalan',
    roleLabel: 'Pengurus Taman Eco',
    homeZone: 'alun-alun',
    avatar: {
      skinColor: '#c38460',
      headwear: 'peci',
      hairColor: '#374151',
      shirtColor: '#16a34a',
      pantsColor: '#3f3f46',
      shoeColor: '#18181b'
    },
    speed: 2.0,
    pauseMs: 3200,
    waypoints: [
      { x: 0, z: 8.5 },
      { x: 2.0, z: 6.5 },
      { x: 8.5, z: 0 },
      { x: 6.5, z: -2.0 },
      { x: 0, z: -8.5 },
      { x: -2.0, z: -6.5 },
      { x: -8.5, z: 0 },
      { x: -6.5, z: 2.0 }
    ]
  },
  {
    id: 'npc-tari',
    name: 'Tari',
    role: 'pejalan',
    roleLabel: 'Pelari Pagi & Warga',
    homeZone: 'jalan',
    avatar: {
      skinColor: '#dba380',
      headwear: 'hair',
      hairColor: '#1c1917',
      shirtColor: '#14b8a6',
      pantsColor: '#1e293b',
      shoeColor: '#0f172a'
    },
    speed: 2.8,
    pauseMs: 2000,
    waypoints: [
      { x: -8.5, z: 0 },
      { x: -21.5, z: 0 },
      { x: -26.5, z: 0 },
      { x: -26.5, z: -3.5 },
      { x: -21.5, z: 0 }
    ]
  },
  {
    id: 'npc-bima',
    name: 'Bima',
    role: 'pejalan',
    roleLabel: 'Kurir Sepeda Listrik',
    homeZone: 'jalan',
    avatar: {
      skinColor: '#bd7f5c',
      headwear: 'hair',
      hairColor: '#111827',
      shirtColor: '#ea580c',
      pantsColor: '#1f2937',
      shoeColor: '#111827'
    },
    speed: 2.9,
    pauseMs: 2200,
    waypoints: [
      { x: -22.0, z: 4.0 },
      { x: -22.0, z: 22.0 },
      { x: -24.5, z: 30.0 },
      { x: -22.0, z: 22.0 }
    ]
  }
];

interface SegmentInfo {
  from: NpcWaypoint;
  to: NpcWaypoint;
  walkMs: number;
  pauseMs: number;
  totalMs: number;
}

function buildSegments(npc: NpcDefinition): { segments: SegmentInfo[]; loopMs: number } {
  const pts = npc.waypoints;
  const segments: SegmentInfo[] = [];
  let loopMs = 0;

  for (let i = 0; i < pts.length; i++) {
    const from = pts[i]!;
    const to = pts[(i + 1) % pts.length]!;
    const dist = Math.hypot(to.x - from.x, to.z - from.z);
    const walkMs = Math.max(800, Math.round((dist / Math.max(0.5, npc.speed)) * 1000));
    const totalMs = walkMs + npc.pauseMs;
    segments.push({ from, to, walkMs, pauseMs: npc.pauseMs, totalMs });
    loopMs += totalMs;
  }

  return { segments, loopMs: Math.max(1000, loopMs) };
}

const SEGMENT_CACHE = new Map<string, { segments: SegmentInfo[]; loopMs: number }>();

export function computeNpcPose(
  npc: NpcDefinition,
  worldEpochMs: number,
  nowMs: number
): NpcPose {
  const gameTime = computeGameTime(worldEpochMs, nowMs);

  // Jamaah berhenti khidmat menghadap Masjid saat jendela waktu ibadah utama
  if (npc.prayerSpot && PRAYER_PHASES.has(gameTime.phase) && gameTime.minute < 35) {
    return {
      x: npc.prayerSpot.x,
      y: 0,
      z: npc.prayerSpot.z,
      yaw: npc.prayerSpot.yaw,
      anim: 'idle'
    };
  }

  let cached = SEGMENT_CACHE.get(npc.id);
  if (!cached) {
    cached = buildSegments(npc);
    SEGMENT_CACHE.set(npc.id, cached);
  }

  const rawOffset = nowMs - worldEpochMs;
  let t = ((rawOffset % cached.loopMs) + cached.loopMs) % cached.loopMs;

  for (const seg of cached.segments) {
    if (t < seg.totalMs) {
      if (t < seg.walkMs) {
        const ratio = t / seg.walkMs;
        const x = seg.from.x + (seg.to.x - seg.from.x) * ratio;
        const z = seg.from.z + (seg.to.z - seg.from.z) * ratio;
        const yaw = Math.atan2(seg.to.x - seg.from.x, seg.to.z - seg.from.z);
        return { x, y: 0, z, yaw, anim: 'walk' };
      }

      const yaw =
        seg.to.yaw ?? Math.atan2(seg.to.x - seg.from.x, seg.to.z - seg.from.z);
      return { x: seg.to.x, y: 0, z: seg.to.z, yaw, anim: 'idle' };
    }
    t -= seg.totalMs;
  }

  const first = npc.waypoints[0]!;
  return { x: first.x, y: 0, z: first.z, yaw: first.yaw ?? 0, anim: 'idle' };
}
