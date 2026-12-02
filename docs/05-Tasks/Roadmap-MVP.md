---
title: Roadmap MVP & Ekspansi NusaLife
created: 2026-12-02
updated: 2026-12-02
tags:
  - nusalife
  - roadmap
  - tasks
status: active
---

# Roadmap MVP & Ekspansi — NusaLife

Kembali ke [[00-Home]]. Terkait: [[GDD-NusaLife]], [[Tech-Stack-and-Multiplayer]], [[3D-Asset-Budget-and-Blender-Pipeline]].

## Milestone 0 — Pre-Production & Second Memory (Selesai)
- [x] Diskusi kickoff 4 pilar (Tema, MVP Hybrid, Judul/Stack/Waktu, Pemisahan Folder).
- [x] Pembentukan folder terpisah `/Users/syamban/Documents/games/nusalife/` dan Obsidian Vault di `docs/`.
- [x] Penulisan [[GDD-NusaLife]], dokumen arsitektur, ADR-001, ADR-002, dan catatan kickoff.

## Milestone 1 — Scaffold Monorepo, Auth, & World Dasar (Selesai)
- [x] Inisialisasi monorepo (`apps/client`, `apps/server`, `packages/shared`, `assets-blender`).
- [x] Setup server `Fastify` + database `SQLite` (`node:sqlite`) + autentikasi akun (`register`, `login`, JWT).
- [x] Setup scene `Three.js` dasar (ground grid, sky & pencahayaan dinamis siklus 24 menit sinkron server).
- [x] Implementasi kamera Third-Person (+ toggle Orbit) & kontrol gerak responsif (Desktop WASD/Mouse & Mobile Virtual Joystick/Touch).

## Milestone 2 — Custom Avatar Modular & Multiplayer Real-Time (Selesai)
- [x] Definisikan skema `AvatarConfig` JSON di `packages/shared` (warna kulit, rambut/hijab/peci, baju, celana, sepatu).
- [x] Bangun UI kustomisasi avatar & preview 3D di client + simpan ke database.
- [x] Integrasikan `WebSocket` sync (posisi, rotasi, state animasi 10–15 Hz + interpolasi client), WebSocket Text Chat (`proximity`, `global`, `dm`), **Chat Bubble 3D**, dan **Emote Cepat** (Player ↔ Player).

## Milestone 3 — Aset 3D Distrik 1 Nusantara Modern (Blender + MCP) (Selesai)
- [x] Buat 1 base karakter *low-poly* modular (`avatar_modular.glb`, `32.2 KB`, `~2208 tris`, 3 varian headwear: `hair`, `hijab`, `peci`) & 1 PBR Texture Atlas ringan (`nusalife_atlas_color.png` `2.1 KB` + `nusalife_atlas_orm.png` `2.0 KB`).
- [x] Model 5 zona Distrik 1 & Road Kit di `/Users/syamban/Documents/games/nusalife/assets-blender/` sesuai grid modular:
  - [x] Alun-Alun & Taman Eco (`alun_alun_props.glb`, `18.8 KB`, `~770 tris`: `Monumen_Eco`, `Gazebo_Eco`, `Bench_Eco`, `Tree_Tropical_A/B`, `Solar_Lamp`)
  - [x] Masjid / Mushola Modern Nusantara (`masjid_nusantara.glb`, `13.6 KB`, `~916 tris`)
  - [x] Kantor / Coworking Space (`kantor_eco.glb`, `10.4 KB`, `~828 tris`)
  - [x] Foodcourt Nusantara Terbuka (`warung_kafe.glb`, `16.7 KB`, `~1388 tris` — walkable dengan 3 tenant kuliner & 6 meja makan)
  - [x] Kos / Apartemen (`kos_hijau.glb`, `9.9 KB`, `~596 tris`)
  - [x] Modular Road & Ring Road Kit (`road_kit.glb`, `12.2 KB`, `~544 tris`)
  - [x] Lahan Parkir Eco, Parkir Pinggir Jalan & Kendaraan (`parking_and_vehicles.glb`, `29.9 KB`, `~1324 tris`)
  - [x] Lampu Merah Animasi & Rambu Petunjuk Jalan (`traffic_and_signs.glb`, `10.2 KB`, `~316 tris`)
- [x] Ekspor 9 file `.glb` terkompresi Draco (`153.9 KB` total, jauh di bawah target `< 2 MB`) dengan self-hosted decoder `/draco/` dan integrasi penuh ke client Three.js (`AssetLoader.ts`, `WorldScene.ts`, `AvatarMesh.ts`, `NpcManager.ts`).

## Milestone 4 — Core Gameplay Loop (5 Needs, Ekonomi, & NPC) (Selesai)
- [x] Implementasi server-authoritative 5 Needs (`Lapar`, `Haus`, `Energi`, `Spiritual/Ibadah`, `Mood`) + HUD indikator.
- [x] Implementasi aktivitas **Kerja** di Kantor/Coworking + sistem mata uang & transaksi `Warung/Kafe`.
- [x] Implementasi jadwal **5 Waktu Ibadah** di Masjid/Mushola + fitur **Tidur/Istirahat** di Kos/Apartemen.
- [x] Tambahkan NPC pengisi kota (pejalan kaki, penjaga warung, rekan kerja, jamaah) secara deterministik mengikuti clock 24 menit.
- [x] Implementasi `NpcDialogueProvider` (`RuleBasedDialogueProvider` kontekstual untuk interaksi **Player ↔ NPC** + hook siap AI LLM).
- [x] Implementasi **NPC ↔ NPC Ambient Chatter** deterministik berbasis `gameClock` + Chat Bubble 3D.

## Milestone 5 (Fase 2) — Ekspansi City Building & Properti Pemain
- [ ] Implementasi mode kamera **Orbit / Isometric** untuk pengelolaan lahan.
- [ ] Aktifkan tabel `plots` & `buildings` untuk kepemilikan kavling dan penempatan bangunan/dekorasi modular di grid kota.
- [ ] Fitur kolaborasi pengembangan distrik & kunjungan antar properti pemain.
- [ ] Opsional: Integrasi `LlmDialogueProvider` untuk NPC kunci dengan pembatasan kuota/rate server.
