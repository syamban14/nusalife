---
title: NusaLife — Second Memory Home
created: 2026-12-02
updated: 2026-12-02
tags:
  - nusalife
  - moc
  - home
status: active
---

# NusaLife — Second Memory

Game simulasi kehidupan & kota berbasis browser menggunakan **Three.js** — ringan tanpa download, memadukan estetika **Nusantara Modern + Smart/Eco City**, dengan sistem **Multiplayer Life-Sim Roleplay + NPC**, **komunikasi 3 lapis (Player ↔ Player, Player ↔ NPC, NPC ↔ NPC)**, serta ekspansi **City Building** secara bertahap.

## Status Proyek

| Parameter | Nilai |
| :--- | :--- |
| **Phase** | Milestones 1, 2 & 4 Complete — Full Multiplayer Life-Sim Live |
| **Strategi Produk** | Hybrid Bertahap (MVP Multiplayer RP → Fase 2 City Building) |
| **Target Platform** | Desktop & Mobile Browser |
| **Stack Utama** | Vite + Three.js + TypeScript + Fastify + WebSocket + SQLite/PostgreSQL |
| **Lokasi Vault** | `/Users/syamban/Documents/games/nusalife/docs/` (terpisah dari proyek `blender`) |

## Peta Dokumen (Map of Content)

### 01. Produk & Desain Game
- [[GDD-NusaLife|Game Design Document (GDD) NusaLife]] — Visi, zona Distrik 1, 5 kebutuhan dasar, ekonomi, siklus waktu 24 menit, avatar modular, NPC, komunikasi 3 lapis, dan kontrol kamera.

### 02. Arsitektur & Pipeline Teknis
- [[Tech-Stack-and-Multiplayer|Arsitektur Tech Stack & Multiplayer]] — Rencana monorepo, backend Fastify/WebSocket, skema database SQLite/PostgreSQL, sinkronisasi server clock, dan arsitektur komunikasi 3 lapis.
- [[3D-Asset-Budget-and-Blender-Pipeline|Anggaran Aset 3D & Pipeline Blender]] — Target muatan awal `< 2 MB`, `InstancedMesh`, texture atlas, dan catatan teknis Blender 5.2 + MCP.

### 03. Catatan Keputusan Arsitektur (ADR)
- [[ADR-001-Obsidian-Second-Memory|ADR-001: Pemisahan Folder & Obsidian Second Memory]]
- [[ADR-002-Hybrid-MVP-and-Tech-Stack|ADR-002: Hybrid Bertahap MVP, Judul & Stack Teknis]]

### 04. Diskusi & Riset
- [[2026-12-02-Kickoff-Konsep-NusaLife|2026-12-02: Kickoff Konsep & Arsitektur NusaLife]]

### 05. Tugas, Setup & Roadmap
- [[Roadmap-MVP|Roadmap MVP & Ekspansi NusaLife]]
- [[Deployment-GitHub-Actions|Deployment Docker & GitHub Actions (GHCR + VPS SSH)]]
