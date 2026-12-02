---
title: "ADR-002: Hybrid Bertahap MVP, Judul & Stack Teknis"
created: 2026-12-02
updated: 2026-12-02
tags:
  - nusalife
  - adr
  - architecture
status: accepted
---

# ADR-002: Hybrid Bertahap MVP, Judul Game, & Stack Teknis

Kembali ke [[00-Home]]. Terkait: [[GDD-NusaLife]], [[Tech-Stack-and-Multiplayer]], [[2026-12-02-Kickoff-Konsep-NusaLife]].

## Konteks
Dibutuhkan keputusan fondasional sebelum menulis kode atau membuat aset 3D agar ukuran game tetap ringan di browser, mampu menampung multiplayer roleplay + NPC, dan tetap memberi ruang ekspansi fitur bangun kota.

## Keputusan Terkunci
1. **Judul Proyek:** `NusaLife`.
2. **Tema & Gameplay:** Perpaduan **Modern Smart/Eco City + Nusantara Modern** dengan **Multiplayer Life-Sim Roleplay** (akun, custom avatar, kerja, ibadah, makan, minum, tidur) + **NPC** pengisi kota.
3. **Strategi Scope (Hybrid Bertahap):**
   - **Fase 1 (MVP):** 1 Distrik Nusantara Modern siap huni fokus pada Multiplayer RP + NPC.
   - **Fase 2 (Ekspansi):** Sistem kepemilikan lahan, bangun/dekorasi properti sendiri, dan pengelolaan kota.
4. **Kamera & Perangkat:** Mode **Third-Person** untuk roleplay + mode **Orbit/Isometric** untuk kelola properti/bangun kota, mendukung **Desktop & Mobile Browser**.
5. **Stack Teknis:** **Full-Stack TypeScript** — `Vite + Three.js + TypeScript` di client, `Node.js + Fastify + WebSocket` di server, dan `SQLite` untuk pengembangan lokal (skema siap migrasi ke `PostgreSQL`).
6. **Sistem Waktu:** Siklus siang–malam cepat (`1 hari in-game = ±24 menit waktu nyata`) yang sinkron via server clock.
7. **Sistem Komunikasi 3 Lapis:**
   - **Player ↔ Player:** Text Chat (`proximity`, `global`, `dm`) + **Chat Bubble 3D** + Emote Cepat via WebSocket.
   - **Player ↔ NPC:** Hybrid Ringan melalui kontrak `NpcDialogueProvider` (MVP pakai `RuleBasedDialogueProvider` kontekstual yang instan & nol biaya API, dengan hook opsional `LlmDialogueProvider` di Fase 2).
   - **NPC ↔ NPC:** *Deterministic Ambient Chatter* di sisi client berbasis `gameClock` lewat Chat Bubble 3D.

## Konsekuensi
- Kompleksitas MVP terkendali dan cepat bisa dimainkan/diuji lewat browser tanpa mengorbankan visi fitur City Building di fase berikutnya.
- Satu bahasa (TypeScript) di seluruh monorepo mempermudah validasi tipe antara pesan WebSocket client-server.
- Kota terasa hidup melalui percakapan 3 lapis sambil tetap menjaga beban bandwidth, server CPU, dan draw call browser tetap minimal.
