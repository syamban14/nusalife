import type { GameTimePhase } from './clock.js';
import type { PlayerNeeds } from './types.js';
import type { ZoneId } from './world.js';

export type ActivityId =
  | 'work-shift'
  | 'work-freelance'
  | 'eat-nasi-uduk'
  | 'eat-gorengan'
  | 'drink-es-teh'
  | 'drink-kopi-aren'
  | 'pray-wajib'
  | 'pray-dzikir'
  | 'sleep-full'
  | 'rest-nap'
  | 'relax-park';

export interface ActivityDefinition {
  id: ActivityId;
  zone: Exclude<ZoneId, 'jalan'>;
  title: string;
  description: string;
  cost: number;
  reward: number;
  cooldownMs: number;
  minNeeds?: Partial<PlayerNeeds>;
  effects: Partial<PlayerNeeds>;
  prayerBonusEffects?: Partial<PlayerNeeds>;
  bubbleText: string;
}

export const NEEDS_DECAY_PER_MINUTE: Readonly<PlayerNeeds> = {
  hunger: 1.8,
  thirst: 2.4,
  energy: 1.4,
  spiritual: 1.2,
  mood: 0.9
};

const MAX_PASSIVE_DECAY_MS = 30 * 60 * 1000;

export function clampNeed(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const clamped = Math.max(0, Math.min(100, value));
  return Math.round(clamped * 100) / 100;
}

export function applyPassiveDecay(needs: PlayerNeeds, elapsedMs: number): PlayerNeeds {
  const safeElapsedMs = Math.max(0, Math.min(MAX_PASSIVE_DECAY_MS, elapsedMs));
  const minutes = safeElapsedMs / 60_000;
  return {
    hunger: clampNeed(needs.hunger - NEEDS_DECAY_PER_MINUTE.hunger * minutes),
    thirst: clampNeed(needs.thirst - NEEDS_DECAY_PER_MINUTE.thirst * minutes),
    energy: clampNeed(needs.energy - NEEDS_DECAY_PER_MINUTE.energy * minutes),
    spiritual: clampNeed(needs.spiritual - NEEDS_DECAY_PER_MINUTE.spiritual * minutes),
    mood: clampNeed(needs.mood - NEEDS_DECAY_PER_MINUTE.mood * minutes)
  };
}

const PRAYER_PHASES: ReadonlySet<GameTimePhase> = new Set([
  'Subuh',
  'Dzuhur',
  'Ashar',
  'Maghrib',
  'Isya'
]);

export function isPrayerPhaseActive(phase: GameTimePhase): boolean {
  return PRAYER_PHASES.has(phase);
}

export const DISTRICT_ACTIVITIES: ReadonlyArray<ActivityDefinition> = [
  {
    id: 'work-shift',
    zone: 'kantor',
    title: 'Shift Kerja Smart City',
    description: 'Selesaikan 1 shift proyek kota hijau dan dapatkan gaji penuh.',
    cost: 0,
    reward: 25000,
    cooldownMs: 20_000,
    minNeeds: { energy: 15, hunger: 10, thirst: 10 },
    effects: { energy: -18, hunger: -12, thirst: -14, mood: -4 },
    bubbleText: '💼 Menyelesaikan shift kerja!'
  },
  {
    id: 'work-freelance',
    zone: 'kantor',
    title: 'Tugas Kilat Coworking',
    description: 'Bantu riset ringan di coworking space untuk pemasukan cepat.',
    cost: 0,
    reward: 12000,
    cooldownMs: 12_000,
    minNeeds: { energy: 10 },
    effects: { energy: -10, hunger: -6, thirst: -8, mood: 2 },
    bubbleText: '💻 Tugas kilat selesai!'
  },
  {
    id: 'eat-nasi-uduk',
    zone: 'warung',
    title: 'Nasi Uduk Komplit',
    description: 'Makan hangat Nusantara untuk memulihkan rasa lapar dan tenaga.',
    cost: 15000,
    reward: 0,
    cooldownMs: 6_000,
    effects: { hunger: 42, energy: 6, mood: 6 },
    bubbleText: '🍛 Menikmati Nasi Uduk hangat'
  },
  {
    id: 'eat-gorengan',
    zone: 'warung',
    title: 'Tempe Mendoan Hangat',
    description: 'Camilan ringan ramah kantong saat santai di teras warung.',
    cost: 6000,
    reward: 0,
    cooldownMs: 5_000,
    effects: { hunger: 18, mood: 4 },
    bubbleText: '🥟 Ngemil tempe mendoan'
  },
  {
    id: 'drink-es-teh',
    zone: 'warung',
    title: 'Es Teh Manis Segar',
    description: 'Melepas dahaga cepat setelah beraktivitas di kota.',
    cost: 5000,
    reward: 0,
    cooldownMs: 5_000,
    effects: { thirst: 35, mood: 3 },
    bubbleText: '🧊 Minum es teh segar'
  },
  {
    id: 'drink-kopi-aren',
    zone: 'warung',
    title: 'Kopi Gula Aren Eco',
    description: 'Penambah fokus dan energi sebelum lanjut bekerja.',
    cost: 12000,
    reward: 0,
    cooldownMs: 6_000,
    effects: { thirst: 28, energy: 14, mood: 6 },
    bubbleText: '☕ Ngopi gula aren eco'
  },
  {
    id: 'pray-wajib',
    zone: 'masjid',
    title: 'Sholat Berjamaah',
    description: 'Tunaikan ibadah di Masjid. Bonus ekstra saat masuk waktu 5 sholat!',
    cost: 0,
    reward: 0,
    cooldownMs: 25_000,
    effects: { spiritual: 22, mood: 8, energy: 4 },
    prayerBonusEffects: { spiritual: 14, mood: 4 },
    bubbleText: '🕌 Menunaikan ibadah di Masjid'
  },
  {
    id: 'pray-dzikir',
    zone: 'masjid',
    title: 'Dzikir & Mengaji Tenang',
    description: 'Menenangkan pikiran dan menjaga keseimbangan spiritual.',
    cost: 0,
    reward: 0,
    cooldownMs: 15_000,
    effects: { spiritual: 16, mood: 10 },
    bubbleText: '🤲 Berdzikir & mengaji tenang'
  },
  {
    id: 'sleep-full',
    zone: 'kos',
    title: 'Tidur Nyenyak di Kos',
    description: 'Istirahat penuh memulihkan energi agar siap beraktivitas lagi.',
    cost: 0,
    reward: 0,
    cooldownMs: 20_000,
    effects: { energy: 55, mood: 10, hunger: -6, thirst: -8 },
    bubbleText: '😴 Tidur nyenyak di Kos'
  },
  {
    id: 'rest-nap',
    zone: 'kos',
    title: 'Rebahan Sejenak',
    description: 'Istirahat singkat di ruang santai Kos Hijau.',
    cost: 0,
    reward: 0,
    cooldownMs: 10_000,
    effects: { energy: 24, mood: 5 },
    bubbleText: '🛋️ Istirahat sejenak'
  },
  {
    id: 'relax-park',
    zone: 'alun-alun',
    title: 'Santai di Taman Eco',
    description: 'Hirup udara segar pepohonan Alun-Alun bersama warga.',
    cost: 0,
    reward: 0,
    cooldownMs: 12_000,
    effects: { mood: 16, energy: 8 },
    bubbleText: '🌿 Santai menikmati Taman Eco'
  }
];

export function getActivitiesForZone(zone: ZoneId): ReadonlyArray<ActivityDefinition> {
  if (zone === 'jalan') return [];
  return DISTRICT_ACTIVITIES.filter((item) => item.zone === zone);
}

export function getActivityById(id: string): ActivityDefinition | undefined {
  return DISTRICT_ACTIVITIES.find((item) => item.id === id);
}
