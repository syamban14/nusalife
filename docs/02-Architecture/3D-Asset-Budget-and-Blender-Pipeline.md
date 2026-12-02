---
title: Anggaran Aset 3D & Pipeline Blender
created: 2026-12-02
updated: 2026-12-02
tags:
  - nusalife
  - 3d-assets
  - blender
  - performance
status: active
---

# Anggaran Aset 3D & Pipeline Blender

Kembali ke [[00-Home]]. Terkait: [[GDD-NusaLife]], [[Tech-Stack-and-Multiplayer]].

## 1. Anggaran Performa Browser (*Asset Budget*)
Agar NusaLife langsung terbuka cepat di browser (laptop standar maupun HP menengah) tanpa proses download berat:
- **Muatan Awal Aset 3D:** Target total `< 2 MB` untuk seluruh file `.glb` terkompresi (Draco / Meshopt) di Distrik 1.
- **Frame Rate:** Target stabil `60 FPS` pada resolusi layar standar dan tetap nyaman di mobile browser (`pixelRatio` dibatasi maks `1.5–2`).
- **Draw Calls:** Minimalisasi draw call (`< 100` draw calls aktif di viewport) melalui penggabungan material atlas dan instancing.

## 2. Strategi Aset Ringan Three.js
1. **Low-Poly Stylized Modular (Grid-Ready):**
   - Seluruh bangunan dan elemen lingkungan didesain mengikuti grid konsisten (`1m` / `2m` / `4m`) agar aset MVP Distrik 1 dapat dipakai ulang langsung pada fitur bangun kota di Fase 2.
2. **1–4 PBR Texture Atlas:**
   - Gunakan maksimal **1–4 material PBR Texture Atlas** ukuran kecil (`64x64` hingga `256x256` PNG Color + ORM, target `< 5 KB` per tekstur).
   - Hindari tekstur beresolusi besar (1K/2K/4K) agar waktu unduh dan penggunaan VRAM di browser tetap rendah.
3. **Instancing (`THREE.InstancedMesh`):**
   - Wajib digunakan untuk objek berulang: pohon & tanaman eco, lampu jalan tenaga surya, kursi taman, kendaraan listrik/motor, bagian gedung modular berulang, serta mesh dasar NPC.
4. **Custom Avatar Modular:**
   - Gunakan **1 rig karakter low-poly ringan** yang dibagikan oleh semua pemain & NPC.
   - Variasi tampilan (kulit, rambut/hijab/peci, baju, celana, sepatu/aksesoris) dilakukan lewat *swap* sub-mesh ringan & pewarnaan material/UV atlas berdasar JSON config dari server.

## 3. Pipeline Blender 5.2 + Official Blender Lab MCP
- **Lokasi Sumber Aset:** Seluruh file `.blend` dan script Blender untuk game ini disimpan di `/Users/syamban/Documents/games/nusalife/assets-blender/` (terpisah penuh dari proyek `modern-tech-office-pack` di folder `blender`).
- **Praktik & Pitfall Teknis Blender 5.2 (Wajib Diikuti saat Generate Script):**
  - Lingkungan Python bawaan Blender tidak memiliki `PIL/Pillow`, namun memiliki `numpy` — buat tekstur atlas PNG secara prosedural via `numpy` + `bpy.data.images.new`.
  - Selalu atur `me.materials.clear()` dan tambahkan material **sebelum** memanggil `bm.to_mesh(me)`, karena membersihkan material setelah `to_mesh` akan me-reset `poly.material_index` ke `0`.
  - Saat menggunakan `bmesh.ops.subdivide_edges`, bangun sub-part di instance `bmesh` terisolasi lalu salin vertex/face ke target `bmesh` untuk menghindari invalidasi referensi vertex.
  - Gunakan identifier render engine `'BLENDER_EEVEE'` (bukan `'BLENDER_EEVEE_NEXT'`) dan profil AgX `'AgX - Medium High Contrast'` untuk preview render.
  - Saat memanggil `execute_blender_code` melalui Blender MCP setelah `open_mainfile`, `bpy.context.screen` / `window` bisa bernilai `None`; gunakan `bpy.context.window_manager.windows[0]` secara aman jika diperlukan.

## 4. Audit Aset Distrik 1 & Karakter (Milestone 3 — Selesai & Terintegrasi)
- **Script & Master Blend:**
  - `assets-blender/build_district1_assets.py` → `assets-blender/NusaLife_District1_Assets.blend`
  - `assets-blender/build_avatar_asset.py` → `assets-blender/NusaLife_Avatar_Modular.blend`
  - `assets-blender/simulate_district1_masterplan.py` & `assets-blender/build_city_additions.py` → Masterplan Ring Road, Foodcourt Terbuka, Parkir Eco, Lampu Merah & Rambu Jalan
- **Tekstur PBR Atlas (`256×256`):** `nusalife_atlas_color.png` (`2.1 KB`) + `nusalife_atlas_orm.png` (`2.0 KB`)
- **Total Ekspor 9 `.glb` (Draco level 6):** **`153.9 KB`** (jauh di bawah anggaran `< 2 MB`):
  - `masjid_nusantara.glb` (`13.6 KB`, `~916 tris`)
  - `kantor_eco.glb` (`10.4 KB`, `~828 tris`)
  - `warung_kafe.glb` (`16.7 KB`, `~1388 tris` — `Foodcourt_Nusantara` terbuka & walkable)
  - `kos_hijau.glb` (`9.9 KB`, `~596 tris`)
  - `alun_alun_props.glb` (`18.8 KB`, `~770 tris`)
  - `road_kit.glb` (`12.2 KB`, `~544 tris` — `Road_Straight`, `Road_Crosswalk`, `Road_Intersection`, `Sidewalk_Eco_Tile`, `Plaza_Paving_Tile`)
  - `parking_and_vehicles.glb` (`29.9 KB`, `~1324 tris` — `Parking_Lot_Eco`, `Road_Parking_Bay`, 3 `Car_Eco_*`, `Scooter_Eco`)
  - `traffic_and_signs.glb` (`10.2 KB`, `~316 tris` — `Traffic_Light_Pole` 3-lensa R/Y/G, `Street_Sign_Post`)
  - `avatar_modular.glb` (`32.2 KB`, `~2208 tris` — 8 mesh modular termasuk `Headwear_Hair`, `Headwear_Hijab`, `Headwear_Peci`)
- **Integrasi Three.js (`apps/client`):**
  - Decoder Draco self-hosted di `apps/client/public/draco/` (`draco_decoder.wasm`, `draco_wasm_wrapper.js`, `draco_decoder.js`) dan 9 model di `apps/client/public/models/`.
  - `AssetLoader.ts` memuat seluruh aset secara paralel, lalu `WorldScene.applyLoadedAssets()`, `updateTrafficLights()`, `AvatarMesh.ts`, `NpcManager.refreshMeshes()`, dan `main.ts` merender Ring Road penuh + Foodcourt terbuka + Parkir Eco + Lampu Merah animasi + Plang Petunjuk Jalan + Pocket Parks.
