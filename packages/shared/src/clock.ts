export const GAME_DAY_DURATION_MS = 24 * 60 * 1000;

export type GameTimePhase =
  | 'Subuh'
  | 'Pagi'
  | 'Dzuhur'
  | 'Ashar'
  | 'Maghrib'
  | 'Isya'
  | 'Malam';

export interface GameTimeSnapshot {
  hour: number;
  minute: number;
  totalMinutes: number;
  normalizedDayProgress: number;
  phase: GameTimePhase;
  isNight: boolean;
  formattedClock: string;
  nextPrayer: string;
  sunElevation: number;
}

const PRAYER_SCHEDULE: ReadonlyArray<{ name: string; totalMinutes: number }> = [
  { name: 'Subuh', totalMinutes: 4 * 60 + 30 },
  { name: 'Dzuhur', totalMinutes: 12 * 60 },
  { name: 'Ashar', totalMinutes: 15 * 60 + 15 },
  { name: 'Maghrib', totalMinutes: 18 * 60 },
  { name: 'Isya', totalMinutes: 19 * 60 + 15 }
];

function resolvePhase(totalMinutes: number): GameTimePhase {
  if (totalMinutes >= 4 * 60 + 30 && totalMinutes < 6 * 60) return 'Subuh';
  if (totalMinutes >= 6 * 60 && totalMinutes < 12 * 60) return 'Pagi';
  if (totalMinutes >= 12 * 60 && totalMinutes < 15 * 60 + 15) return 'Dzuhur';
  if (totalMinutes >= 15 * 60 + 15 && totalMinutes < 18 * 60) return 'Ashar';
  if (totalMinutes >= 18 * 60 && totalMinutes < 19 * 60 + 15) return 'Maghrib';
  if (totalMinutes >= 19 * 60 + 15 && totalMinutes < 21 * 60) return 'Isya';
  return 'Malam';
}

function resolveNextPrayer(totalMinutes: number): string {
  for (const item of PRAYER_SCHEDULE) {
    if (totalMinutes < item.totalMinutes) {
      const hh = String(Math.floor(item.totalMinutes / 60)).padStart(2, '0');
      const mm = String(item.totalMinutes % 60).padStart(2, '0');
      return `${item.name} ${hh}:${mm}`;
    }
  }
  return 'Subuh 04:30';
}

/**
 * Menghitung waktu in-game berdasarkan epoch server (1 hari in-game = 24 menit real).
 */
export function computeGameTime(worldEpochMs: number, nowMs: number): GameTimeSnapshot {
  const rawElapsed = nowMs - worldEpochMs;
  const elapsedInDay =
    ((rawElapsed % GAME_DAY_DURATION_MS) + GAME_DAY_DURATION_MS) % GAME_DAY_DURATION_MS;
  const normalizedDayProgress = elapsedInDay / GAME_DAY_DURATION_MS;

  const totalMinutes = Math.floor(normalizedDayProgress * 24 * 60) % (24 * 60);
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;

  const formattedClock = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  const phase = resolvePhase(totalMinutes);
  const nextPrayer = resolveNextPrayer(totalMinutes);

  // 0.25 = 06:00 (terbit), 0.50 = 12:00 (puncak), 0.75 = 18:00 (terbenam)
  const sunAngle = (normalizedDayProgress - 0.25) * Math.PI * 2;
  const sunElevation = Math.sin(sunAngle);
  const isNight = sunElevation < 0.05;

  return {
    hour,
    minute,
    totalMinutes,
    normalizedDayProgress,
    phase,
    isNight,
    formattedClock,
    nextPrayer,
    sunElevation
  };
}
