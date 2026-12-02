import type { GameTimeSnapshot } from './clock.js';
import type { NpcDefinition } from './npc.js';
import type { PlayerNeeds } from './types.js';
import type { ZoneId } from './world.js';

export interface DialogueOption {
  id: string;
  label: string;
  reply: string;
}

export interface DialogueTurn {
  greeting: string;
  options: ReadonlyArray<DialogueOption>;
}

export interface DialogueContext {
  npc: NpcDefinition;
  playerName: string;
  playerZone: ZoneId;
  playerNeeds: PlayerNeeds;
  gameTime: GameTimeSnapshot;
}

/**
 * Kontrak provider dialog NPC.
 * MVP memakai RuleBasedDialogueProvider (0 ms, gratis), siap disambung ke LLM pada Fase 2.
 */
export interface NpcDialogueProvider {
  readonly kind: 'rule-based' | 'llm';
  getGreeting(ctx: DialogueContext): DialogueTurn;
}

export class RuleBasedDialogueProvider implements NpcDialogueProvider {
  readonly kind = 'rule-based' as const;

  getGreeting(ctx: DialogueContext): DialogueTurn {
    const { npc, playerName, gameTime, playerNeeds } = ctx;
    const isPrayerPhase =
      gameTime.phase === 'Subuh' ||
      gameTime.phase === 'Dzuhur' ||
      gameTime.phase === 'Ashar' ||
      gameTime.phase === 'Maghrib' ||
      gameTime.phase === 'Isya';

    if (npc.role === 'penjaga-warung') {
      const hungryHint =
        playerNeeds.hunger < 65 || playerNeeds.thirst < 65
          ? 'Kelihatannya kamu butuh makan atau minum dulu nih.'
          : 'Mau pesan kopi gula aren atau nasi hangat?';
      return {
        greeting: `Halo ${playerName}! Selamat ${gameTime.phase.toLowerCase()} di Warung Nusantara. ${hungryHint}`,
        options: [
          {
            id: 'menu',
            label: 'Menu andalan hari ini apa?',
            reply:
              'Hari ini ada nasi uduk hangat, tempe mendoan, dan es teh/kopi Nusantara!'
          },
          {
            id: 'ramai',
            label: 'Bagaimana suasana kota hari ini?',
            reply:
              'Alhamdulillah ramai terus! Banyak pekerja mampir sarapan sebelum jam kantor.'
          },
          {
            id: 'pamit',
            label: 'Terima kasih, saya keliling dulu ya.',
            reply: `Siap ${playerName}, jangan lupa mampir lagi kalau lapar atau haus!`
          }
        ]
      };
    }

    if (npc.role === 'jamaah') {
      const prayerNote = isPrayerPhase
        ? `Sekarang masuk waktu ${gameTime.phase}, mari kita tunaikan ibadah berjamaah.`
        : `Jadwal sholat berikutnya ${gameTime.nextPrayer}.`;
      return {
        greeting: `Assalamu'alaikum ${playerName}! ${prayerNote}`,
        options: [
          {
            id: 'jadwal',
            label: 'Kapan waktu ibadah berikutnya?',
            reply: `Sekarang pukul ${gameTime.formattedClock} (${gameTime.phase}). Berikutnya ${gameTime.nextPrayer}.`
          },
          {
            id: 'masjid',
            label: 'Masjidnya adem banget ya.',
            reply:
              'Iya, Masjid Modern Nusantara ini memakai ventilasi silang dan panel surya di atapnya.'
          },
          {
            id: 'salam',
            label: 'Waalaikumsalam, semoga berkah hari ini.',
            reply: 'Aamiin, semoga aktivitas kerja dan istirahatmu hari ini penuh berkah!'
          }
        ]
      };
    }

    if (npc.role === 'pekerja') {
      const workMood =
        gameTime.phase === 'Pagi' || gameTime.phase === 'Dzuhur'
          ? 'Lagi fokus menyelesaikan target proyek Distrik 1 nih.'
          : 'Jam santai setelah shift, lumayan buat ngobrol di trotoar kantor.';
      return {
        greeting: `Hai ${playerName}! ${workMood}`,
        options: [
          {
            id: 'proyek',
            label: 'Lagi mengerjakan apa di Kantor Eco?',
            reply:
              'Kami lagi memetakan jaringan panel surya dan jalur sepeda listrik di sekitar Alun-Alun.'
          },
          {
            id: 'tips',
            label: 'Ada tips kerja cepat di NusaLife?',
            reply:
              'Jaga energi & mood tetap tinggi dengan makan di warung, istirahat di kos, dan ibadah tepat waktu!'
          },
          {
            id: 'semangat',
            label: 'Semangat kerjanya ya!',
            reply: `Makasih ${playerName}, kamu juga semangat terus!`
          }
        ]
      };
    }

    if (npc.role === 'penghuni-kos') {
      const energyHint =
        playerNeeds.energy < 60
          ? 'Wajahmu kelihatan capek, jangan lupa istirahat di Kos ya!'
          : 'Suasana depan Kos lagi sejuk buat cari udara segar.';
      return {
        greeting: `Halo tetangga ${playerName}! ${energyHint}`,
        options: [
          {
            id: 'kos',
            label: 'Nyaman tinggal di Kos Hijau?',
            reply:
              'Nyaman banget! Dekat Alun-Alun, tinggal jalan kaki ke warung atau masjid.'
          },
          {
            id: 'malam',
            label: 'Kalau malam suasana di sini bagaimana?',
            reply:
              'Tenang dan terang, lampu tenaga suryanya otomatis menyala saat senja tiba.'
          },
          {
            id: 'pamit',
            label: 'Sip, duluan ya!',
            reply: 'Oke, hati-hati di jalan ya!'
          }
        ]
      };
    }

    return {
      greeting: `Halo ${playerName}! Nikmati suasana ${gameTime.phase.toLowerCase()} di Distrik 1 NusaLife.`,
      options: [
        {
          id: 'alun',
          label: 'Area paling ramai di mana ya?',
          reply:
            'Coba jalan ke Alun-Alun Eco di tengah kota atau mampir ke Warung Nusantara di sisi barat!'
        },
        {
          id: 'waktu',
          label: 'Sekarang jam berapa di kota?',
          reply: `Sekarang pukul ${gameTime.formattedClock} (${gameTime.phase}). Berikutnya ${gameTime.nextPrayer}.`
        },
        {
          id: 'sapa',
          label: 'Senang berkenalan denganmu!',
          reply: `Sama-sama ${playerName}! Semoga betah tinggal di NusaLife.`
        }
      ]
    };
  }
}

const AMBIENT_EXCHANGES_DAY: ReadonlyArray<[string, string]> = [
  ['Pagi! Mau berangkat kerja ke Kantor Eco?', 'Iya nih, mampir ngopi sebentar di warung dulu.'],
  ['Udara Alun-Alun sejuk banget hari ini ya.', 'Betul, pohon-pohon eco bikin kota makin adem.'],
  ['Sudah dengar info jalur sepeda baru?', 'Sudah! Katanya bakal nyambung sampai area Kos.'],
  ['Nanti istirahat makan siang di Warung Nusantara yuk.', 'Boleh! Nasi hangat di sana enak banget.'],
  ['Ramai juga ya Distrik 1 siang ini.', 'Iya, makin banyak warga yang aktivitas bareng di Alun-Alun.'],
  ['Panel surya di atap kantor kelihatan rapi banget.', 'Keren kan, listrik distrik jadi lebih hemat & ramah lingkungan.']
];

const AMBIENT_EXCHANGES_PRAYER: ReadonlyArray<[string, string]> = [
  ['Sudah masuk waktu sholat nih, ke Masjid yuk?', 'Ayo bareng, sekalian ketemu jamaah lain.'],
  ['Sebentar lagi waktunya ibadah di Masjid.', 'Siap, saya selesaikan langkah ini langsung ke sana.'],
  ['Alhamdulillah suara adzan menenangkan ya.', 'Iya, mari kita utamakan ibadah tepat waktu.']
];

const AMBIENT_EXCHANGES_NIGHT: ReadonlyArray<[string, string]> = [
  ['Lampu tenaga suryanya udah nyala semua nih.', 'Keren ya, malam di Distrik 1 tetap terang & hemat energi.'],
  ['Habis ini mau langsung istirahat ke Kos?', 'Iya, biar besok pagi energi penuh lagi buat kerja.'],
  ['Malam-malam gini enak minum teh hangat di warung.', 'Setuju! Suasananya santai banget.'],
  ['Angin malam di sekitar monumen adem sekali ya.', 'Betul, enak buat duduk sebentar di bangku taman.'],
  ['Lampu Masjid sama Kos Hijau kelihatan syahdu pas malam.', 'Iya, cahayanya bikin Alun-Alun terasa hidup.'],
  ['Besok pagi kita mulai aktivitas lebih awal yuk.', 'Siap! Jangan lupa isi penuh energi di Kos malam ini.']
];

/**
 * Memilih 2 baris obrolan natural antar-NPC (NPC ↔ NPC) secara deterministik sesuai waktu.
 */
export function pickAmbientNpcExchange(
  npcA: NpcDefinition,
  npcB: NpcDefinition,
  gameTime: GameTimeSnapshot,
  bucketSeed: number
): [string, string] {
  if (npcA.role === 'jamaah' || npcB.role === 'jamaah') {
    if (
      gameTime.phase === 'Subuh' ||
      gameTime.phase === 'Dzuhur' ||
      gameTime.phase === 'Ashar' ||
      gameTime.phase === 'Maghrib' ||
      gameTime.phase === 'Isya'
    ) {
      const idx = Math.abs(bucketSeed) % AMBIENT_EXCHANGES_PRAYER.length;
      return AMBIENT_EXCHANGES_PRAYER[idx]!;
    }
  }

  if (gameTime.isNight) {
    const idx = Math.abs(bucketSeed) % AMBIENT_EXCHANGES_NIGHT.length;
    return AMBIENT_EXCHANGES_NIGHT[idx]!;
  }

  const idx = Math.abs(bucketSeed) % AMBIENT_EXCHANGES_DAY.length;
  return AMBIENT_EXCHANGES_DAY[idx]!;
}
