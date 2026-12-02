---
title: "ADR-001: Pemisahan Folder & Obsidian Second Memory"
created: 2026-12-02
updated: 2026-12-02
tags:
  - nusalife
  - adr
  - obsidian
status: accepted
---

# ADR-001: Pemisahan Folder Proyek & Obsidian Second Memory Vault

Kembali ke [[00-Home]]. Terkait: [[ADR-002-Hybrid-MVP-and-Tech-Stack]], [[2026-12-02-Kickoff-Konsep-NusaLife]].

## Konteks
Sebelumnya pekerjaan aset 3D *Modern Tech Office* dan catatan strateginya tersimpan di `/Users/syamban/Documents/blender/`. Untuk proyek baru **NusaLife** (game simulasi kota & roleplay berbasis Three.js di browser), konteks produk, kode web multiplayer, dan aset 3D-nya memiliki siklus hidup berbeda dan tidak boleh tercampur dengan proyek aset kantor tersebut.

## Keputusan
1. Seluruh kode sumber, aset Blender khusus game, dan dokumentasi **NusaLife** ditempatkan di folder terpisah: `/Users/syamban/Documents/games/nusalife/`.
2. **Obsidian Second Memory Vault** khusus NusaLife ditempatkan di `/Users/syamban/Documents/games/nusalife/docs/` (dilengkapi konfigurasi `.obsidian/` mandiri dan [[00-Home]] sebagai MOC).
3. Setiap perubahan desain, keputusan arsitektur (ADR), catatan diskusi penting, serta progres milestone **wajib dicatat/diperbarui di vault ini** agar kontinuitas antar-sesi selalu terjaga meski context window chat terpotong.

## Konsekuensi
- Proyek `blender` (Modern Tech Office) tetap utuh dan tidak tersentuh.
- Sesi pengerjaan baru cukup membaca [[00-Home]] dan dokumen terkait di vault ini untuk langsung memahami seluruh spesifikasi dan status terbaru NusaLife.
