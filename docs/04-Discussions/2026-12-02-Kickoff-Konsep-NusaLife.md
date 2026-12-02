---
title: "2026-12-02: Kickoff Konsep & Arsitektur NusaLife"
created: 2026-12-02
updated: 2026-12-02
tags:
  - nusalife
  - discussion
  - kickoff
status: locked
---

# 2026-12-02: Kickoff Konsep & Arsitektur NusaLife

Kembali ke [[00-Home]]. Terkait: [[GDD-NusaLife]], [[ADR-001-Obsidian-Second-Memory]], [[ADR-002-Hybrid-MVP-and-Tech-Stack]], [[Roadmap-MVP]].

## Ringkasan Diskusi (4 Pilar)

### Pilar 1 — Tema & Gaya Simulasi
- **Pilihan User:** Menggabungkan **Modern Smart/Eco City** dengan **Nusantara Modern (Indonesia)**, ditambah mekanik **Multiplayer Roleplay** (pemain nyata membuat akun, kustomisasi avatar sendiri, melakukan aktivitas harian seperti kerja, ibadah, tidur, makan, dan minum) serta tetap menghadirkan **NPC** untuk meramaikan kota.
- **Evaluasi Teknis:** Sangat layak tetap ringan di Three.js dengan menggabungkan aset *low-poly stylized*, PBR Texture Atlas kecil, `THREE.InstancedMesh`, custom avatar berbasis JSON config, dan NPC deterministik di client.

### Pilar 2 — Fokus Gameplay MVP (Roleplay vs City Building)
- **Keputusan:** **Hybrid Bertahap**.
- MVP difokuskan pada 1 distrik Nusantara Modern siap huni agar loop hidup sehari-hari + multiplayer RP cepat jadi dan stabil; fitur beli lahan & bangun properti/kelola kota dibuka di Fase 2.

### Pilar 3 — Judul, Kamera, Stack, & Siklus Waktu
- **Judul:** **NusaLife**.
- **Kamera & Target Perangkat:** **Third-Person** saat RP + **Orbit/Isometric** saat kelola properti, mendukung **Desktop & Mobile Browser**.
- **Stack Backend & DB:** **Full-Stack TypeScript** (`Vite + Three.js` + `Node.js/Fastify + WebSocket` + `SQLite` dev / `PostgreSQL` prod).
- **Siklus Siang–Malam:** **Siklus Cepat (`1 hari in-game = ±24 menit real`)** sehingga aktivitas kerja, makan, tidur, dan 5 waktu ibadah terasa hidup dalam 1 sesi bermain.

### Pilar 4 — Lokasi Folder & Pemisahan Obsidian
- **Keputusan:** Proyek ditempatkan di `/Users/syamban/Documents/games/nusalife/` dengan Obsidian Second Memory Vault di `/Users/syamban/Documents/games/nusalife/docs/`, terpisah sepenuhnya dari `/Users/syamban/Documents/blender/`.

## Tambahan Diskusi — Sistem Komunikasi 3 Lapis
- **Masukan User:** Pemain harus dapat berkomunikasi dalam 3 arah: **Player ↔ Player**, **Player ↔ NPC**, dan **NPC ↔ NPC**.
- **Keputusan Terkunci:**
  1. **Player ↔ Player (MVP):** Menggunakan **Text Chat** (`Proximity/Area`, `Global Distrik`, `Bisik/DM`) + **Chat Bubble 3D** di atas kepala avatar + **Emote Cepat** (ringan di Desktop & Mobile Browser, tanpa WebRTC voice di MVP).
  2. **Player ↔ NPC & NPC ↔ NPC:** Menggunakan pendekatan **Hybrid Ringan** — MVP memakai dialog kontekstual (`RuleBasedDialogueProvider` instan & gratis) serta obrolan ambient **NPC ↔ NPC** deterministik via **Chat Bubble 3D**, dengan arsitektur siap sambung ke AI LLM opsional di fase lanjut (`NpcDialogueProvider`).
