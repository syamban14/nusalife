---
title: Arsitektur Tech Stack & Multiplayer
created: 2026-12-02
updated: 2026-12-02
tags:
  - nusalife
  - architecture
  - multiplayer
  - backend
status: draft-locked
---

# Arsitektur Tech Stack & Multiplayer

Kembali ke [[00-Home]]. Terkait: [[GDD-NusaLife]], [[3D-Asset-Budget-and-Blender-Pipeline]], [[ADR-002-Hybrid-MVP-and-Tech-Stack]].

## 1. Pilihan Stack (Full-Stack TypeScript)
- **Monorepo:** `npm workspaces` (`packages/shared`, `apps/client`, `apps/server`).
- **Client (Frontend 3D):** `Vite` + `Three.js` + `TypeScript` (UI HUD ringan HTML/CSS overlay di atas canvas WebGL agar ramah Desktop & Mobile; bundle produksi awal `~131 KB` gzipped).
- **Server (API & Real-time):** `Node.js` (v26+) + `TypeScript` + `Fastify` + `@fastify/websocket` + `@fastify/jwt`.
- **Shared Package:** Skema tipe pesan WebSocket, konstanta siklus waktu, zona Distrik 1, dan helper koordinat dipakai bersama antara client & server untuk menghindari duplikasi.
- **Database & Hashing (Nol Kompilasi Native):** `node:sqlite` (`DatabaseSync`, mode WAL) dan `node:crypto` (`scryptSync` + `timingSafeEqual`) untuk pengembangan lokal cepat tanpa native build C++, dengan skema siap dimigrasi ke `PostgreSQL` saat produksi.

### Menjalankan Secara Lokal
- Jalankan server: `npm run dev:server` (port `3001`)
- Jalankan client: `npm run dev:client` (port `5173`, dengan proxy `/api` dan `/ws` ke `127.0.0.1:3001`)

## 2. Struktur Monorepo Aktual (Terpasang di Milestone 1)
```text
nusalife/
├── apps/
│   ├── client/          # Vite + Three.js + TypeScript (UI HUD + Renderer + Input Desktop/Mobile)
│   └── server/          # Node.js + Fastify + WebSocket + DB Auth/State/Economy
├── packages/
│   └── shared/          # Kontrak WS, tipe AvatarConfig, konstanta World/Clock/Needs
├── assets-blender/      # File sumber .blend khusus NusaLife & script generator/export
└── docs/                # Obsidian Second Memory Vault (vault ini)
```

## 3. Desain Backend & Skema Data Awal
- **Autentikasi:** Registrasi & login dengan hashing password (`argon2` atau `bcrypt`) dan token `JWT`.
- **Tabel Inti (MVP):**
  - `users` — `id`, `username`, `email`, `password_hash`, `created_at`
  - `avatars` — `user_id`, konfigurasi JSON modular (warna kulit, rambut/hijab/peci, baju, celana, sepatu/aksesoris)
  - `player_states` — `user_id`, posisi/zona terakhir, `hunger`, `thirst`, `energy`, `spiritual`, `mood`, `balance`, `updated_at`
  - `inventories` — item konsumsi / kosmetik yang dimiliki pemain
  - `transactions` — log audit transaksi kerja, pembelian makanan/minuman, dan sewa
- **Tabel Siap Ekspansi (Fase 2 City Building):**
  - `plots` — kavling/lahan grid modular dan pemiliknya
  - `buildings` — objek bangunan/dekorasi milik pemain beserta koordinat grid & rotasi

## 4. Protokol Sinkronisasi WebSocket Ringan
- **Tick Rate Terkendali:** Broadcast posisi & aksi antar pemain di kisaran **10–15 Hz**, dipadukan dengan *interpolation* di client agar gerakan tetap mulus pada `60 FPS`.
- **Payload Minimal:** Hanya menyinkronkan:
  - Posisi `(x, y, z)`, rotasi `yaw`, state animasi (`idle`, `walk`, `work`, `pray`, `eat`, `sleep`)
  - Pesan chat / emote singkat
  - Perubahan state kebutuhan & saldo
- **Otoritas Server (*Server-Authoritative*):**
  - Gerakan menggunakan *client-side prediction* & interpolasi agar terasa responsif di browser.
  - Seluruh perubahan **uang, transaksi pembelian, hadiah kerja, dan status kebutuhan kritis** divalidasi dan diputuskan oleh server untuk mencegah manipulasi di client.

## 5. Server Game Clock & NPC Deterministik
- Server mengirimkan timestamp referensi siklus **24 menit real = 1 hari in-game** saat client terhubung dan secara periodik menjaga sinkronisasi.
- **NPC Berbasis Clock (Client-Side Deterministik):**
  - NPC pejalan kaki, jamaah, maupun lalu lintas ringan dihitung secara deterministik di sisi client menggunakan `gameClock` dan jalur (*waypoints*) tetap.
  - Pendekatan ini memastikan kota terlihat ramai sekaligus menjaga beban CPU server dan bandwidth WebSocket tetap sangat kecil.

## 6. Arsitektur Komunikasi 3 Lapis
Sistem komunikasi dirancang agar tetap ringan di jaringan, stabil di browser Desktop/Mobile, dan hemat biaya operasional:

1. **Player ↔ Player via WebSocket:**
   - Menggunakan event ringan `chat:send` dan `chat:receive` dengan tipe channel:
     - `proximity`: disaring berdasarkan radius jarak di server (misal `15–20m`), bersifat *ephemeral* (tidak disimpan permanen) agar database tetap ringan.
     - `global`: broadcast ke seluruh pemain aktif di distrik.
     - `dm`: pengiriman terarah ke `targetUserId`.
     - `emote`: sinkronisasi emote cepat & animasi singkat.
   - Server menerapkan *rate-limiting* dan sanitasi teks untuk mencegah spam/XSS.
2. **3D Chat Bubble Ringan:**
   - Dirender menggunakan HTML overlay terproyeksi dari koordinat 3D kepala avatar (atau CSS2D ringan), hanya aktif dalam jarak pandang pemain agar **tidak menambah draw call WebGL**.
3. **Player ↔ NPC (`NpcDialogueProvider`):**
   - Kontrak interface `NpcDialogueProvider` didefinisikan di `packages/shared` / server:
     - **Default MVP (`RuleBasedDialogueProvider`):** Memilih cabang dialog JSON/rule secara kontekstual berdasarkan `npcRole`, `zone`, `timeOfDay`, dan `playerNeeds` (latensi `0 ms`, nol biaya API).
     - **Hook Ekspansi (`LlmDialogueProvider`):** Siap dipasang opsional pada Fase 2 untuk NPC tertentu tanpa mengubah logika rendering atau UI dialog di client.
4. **NPC ↔ NPC (*Deterministic Ambient Chatter*):**
   - Dipicu lokal di sisi client menggunakan seed `gameClock` ketika dua NPC deterministik berada dalam jarak dekat di zona/waypoint pertemuan.
   - Menampilkan 2–3 baris dialog singkat berjeda di **Chat Bubble 3D**, dan hanya dievaluasi untuk NPC dalam radius kamera pemain sehingga menghasilkan **`0` beban bandwidth server**.
