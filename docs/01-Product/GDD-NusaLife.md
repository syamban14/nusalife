---
title: Game Design Document (GDD) NusaLife
created: 2026-12-02
updated: 2026-12-02
tags:
  - nusalife
  - gdd
  - product
status: draft-locked
---

# Game Design Document (GDD) — NusaLife

Kembali ke [[00-Home]]. Terkait: [[Tech-Stack-and-Multiplayer]], [[3D-Asset-Budget-and-Blender-Pipeline]], [[ADR-002-Hybrid-MVP-and-Tech-Stack]], [[Roadmap-MVP]].

## 1. Visi & Identitas
- **Konsep Utama:** Simulasi kehidupan & kota multiplayer berbasis browser (Three.js) tanpa perlu download atau instalasi.
- **Estetika Visual:** Perpaduan **Modern Smart/Eco City** (energi bersih, ruang terbuka hijau, bangunan modular modern) dan **Nusantara Modern** (arsitektur tropis kontemporer, nuansa lokal Indonesia) dengan gaya *low-poly stylized* ringan.
- **Target Perangkat:** Desktop & Mobile Browser dengan target performa ringan dan responsif.

## 2. Strategi Hybrid Bertahap
- **Fase 1 (MVP — Life-Sim Roleplay):** Fokus pada **1 Distrik Nusantara Modern siap huni** tempat pemain nyata membuat akun, mengkustomisasi avatar, bekerja, beribadah, makan, minum, tidur, dan berinteraksi bersama NPC yang meramaikan kota.
- **Fase 2 (Ekspansi — City Building):** Membuka sistem kepemilikan lahan (`plots`), pembangunan serta dekorasi properti pribadi di atas grid modular, hingga kolaborasi pengembangan distrik kota oleh komunitas/pemain.

## 3. Zona Distrik 1 (MVP)
Distrik pertama dirancang ringkas namun lengkap untuk mendukung seluruh siklus hidup harian pemain:

1. **Alun-Alun & Taman Eco**
   - Ruang berkumpul sosial multiplayer, jalur pejalan kaki/sepeda, area duduk, dan pencahayaan tenaga surya (*solar lighting*).
2. **Masjid / Mushola Modern Nusantara**
   - Pusat aktivitas ibadah (5 waktu sholat/ibadah harian), area wudhu, dan ruang kajian/kumpul komunitas yang tenang.
3. **Kantor / Coworking Space**
   - Lokasi kerja resmi dan freelance (mini-task atau shift kerja interaktif untuk mendapatkan penghasilan).
4. **Warung / Kafe Modern**
   - Tempat membeli makanan dan minuman untuk memulihkan kebutuhan fisik sekaligus tempat nongkrong multiplayer.
5. **Kos / Apartemen**
   - Tempat istirahat/tidur untuk memulihkan energi serta akses lemari/kustomisasi ulang tampilan avatar.

## 4. Sistem Kebutuhan Dasar (5 Needs) & Ekonomi
Setiap pemain memiliki 5 indikator kebutuhan dasar yang memengaruhi kondisi karakter dan bonus aktivitas:

| Kebutuhan | Cara Memenuhi | Lokasi Utama |
| :--- | :--- | :--- |
| **Lapar** | Membeli & menyantap makanan | Warung / Kafe Modern |
| **Haus** | Membeli & meminum minuman | Warung / Kafe Modern |
| **Energi** | Tidur atau beristirahat | Kos / Apartemen |
| **Spiritual / Ibadah** | Melaksanakan ibadah tepat waktu | Masjid / Mushola Modern |
| **Mood / Sosial** | Interaksi komunikasi Player ↔ Player & Player ↔ NPC, nongkrong, jalan di taman | Alun-Alun & area publik |

- **Ekonomi Dasar:**
  - Pemain bekerja di Kantor/Coworking (atau pekerjaan harian) untuk mendapatkan mata uang in-game (misal **NusaCoin** / **Rp**).
  - Penghasilan digunakan untuk membeli makanan, minuman, biaya sewa/upgrade kos, serta item kosmetik avatar (dan nantinya membeli lahan/properti di Fase 2).

## 5. Siklus Waktu Cepat (Synchronized Day-Night Cycle)
- **Skala Waktu:** `1 hari in-game = ±24 menit waktu nyata` (`1 jam in-game = 1 menit waktu nyata`).
- **Sinkronisasi Global:** Waktu kota mengikuti *server clock* sehingga seluruh pemain yang online merasakan fase waktu yang sama secara bersamaan:
  - **Subuh** → **Pagi / Jam Kerja** → **Dzuhur** → **Ashar** → **Maghrib** → **Isya** → **Malam / Istirahat**.
- Efek langsung pada pencahayaan Three.js (matahari/bulan, langit, lampu jalan otomatis menyala saat senja/malam) serta jadwal aktivitas kerja, toko, ibadah, dan NPC.

## 6. Akun & Custom Avatar Modular
- Pemain mendaftar dan masuk menggunakan akun persisten (data karakter, saldo, status kebutuhan, dan tampilan tersimpan di database).
- **Kustomisasi Modular Ringan:** Menggunakan 1 base karakter *low-poly* dengan komponen modular yang dapat dipilih:
  - Warna kulit
  - Gaya rambut / hijab / peci
  - Baju / atasan
  - Celana / bawahan
  - Sepatu & aksesoris ringan
- Konfigurasi avatar disimpan dan dikirim sebagai **JSON ringan**, tanpa memerlukan upload file model 3D per pemain.

## 7. NPC Pengisi Kota
- Kota tetap terasa hidup bahkan saat pemain nyata yang online masih sedikit.
- Peran NPC di Distrik 1:
  - **Pejalan kaki** di trotoar & alun-alun
  - **Penjaga warung / barista kafe**
  - **Rekan kerja** di kantor/coworking
  - **Jamaah masjid** saat mendekati waktu ibadah
- Selain mengisi aktivitas kota, NPC juga berperan sebagai **lawan bicara langsung pemain (Player ↔ NPC)** dan **peserta obrolan ambient antar-NPC (NPC ↔ NPC)** sehingga suasana Distrik 1 terasa alami.
- Pergerakan NPC mengikuti jadwal siklus waktu 24 menit secara deterministik agar efisien di sisi server dan client.

## 8. Sistem Komunikasi 3 Lapis (Sosial & Living City)
Untuk memperkuat nuansa roleplay sosial dan kota yang hidup tanpa membebani performa browser maupun biaya server:

1. **Player ↔ Player (MVP):**
   - **Text Chat Multi-Channel:**
     - `Proximity / Area`: terbaca oleh pemain lain di sekitar lokasi karakter.
     - `Global Distrik`: komunikasi lintas zona di dalam 1 distrik.
     - `Bisik / DM`: pesan privat langsung ke pemain tertentu.
   - **Chat Bubble 3D:** Muncul singkat di atas kepala avatar saat berbicara agar mudah diikuti secara visual.
   - **Emote Cepat:** Aksi ekspresi instan (sapa, senyum, duduk, berdoa, semangat).
2. **Player ↔ NPC (Hybrid Ringan):**
   - **MVP:** Dialog kontekstual terstruktur yang merespons **waktu siklus 24 menit**, **zona lokasi**, **profesi NPC**, serta **kondisi kebutuhan pemain** (respon instan, nol biaya API).
   - **Ekspansi:** Dirancang di balik abstraksi provider sehingga **AI LLM** dapat dipasang opsional pada fase lanjut untuk NPC kunci.
3. **NPC ↔ NPC (Ambient Living City):**
   - Obrolan otonom singkat lewat **Chat Bubble 3D** ketika dua NPC berpapasan atau berkumpul di satu zona (misal saling sapa pagi saat berangkat kerja, ngobrol di warung/kafe, saling mengajak ke masjid menjelang adzan, atau bersantai sore di alun-alun).

## 9. Kamera & Kontrol (Desktop & Mobile)
- **Mode Roleplay (MVP):** Kamera **Third-Person** yang mengikuti avatar.
  - **Desktop:** Gerak `WASD` / panah + rotasi kamera `Mouse` + tombol interaksi kontekstual (`E` / klik).
  - **Mobile Browser:** *Virtual Joystick* di sisi kiri + *Touch Drag* untuk rotasi kamera + tombol tap aksi/interaksi di sisi kanan.
- **Mode Properti / Bangun Kota (Fase 2):** Kamera **Orbit / Isometric** agar penempatan bangunan dan dekorasi di atas grid modular terasa presisi di Desktop maupun Mobile.
