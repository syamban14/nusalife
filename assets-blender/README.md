# NusaLife — Aset Blender Distrik 1 & Karakter (.blend & .glb Draco)

Seluruh aset 3D **Milestone 3 (Nusantara Modern + Smart/Eco City)** dibuat di Blender 5.2.2 LTS menggunakan [build_district1_assets.py](file:///Users/syamban/Documents/games/nusalife/assets-blender/build_district1_assets.py) → [NusaLife_District1_Assets.blend](file:///Users/syamban/Documents/games/nusalife/assets-blender/NusaLife_District1_Assets.blend) dan [build_avatar_asset.py](file:///Users/syamban/Documents/games/nusalife/assets-blender/build_avatar_asset.py) → [NusaLife_Avatar_Modular.blend](file:///Users/syamban/Documents/games/nusalife/assets-blender/NusaLife_Avatar_Modular.blend).

## Audit Ukuran Ekspor Draco (`.glb`) & Tekstur
- **Tekstur PBR Atlas (`256×256`):** `textures/nusalife_atlas_color.png` (`2.1 KB`) + `textures/nusalife_atlas_orm.png` (`2.0 KB`).
- **Total 7 file `.glb` (Kota + Karakter):** **`106.8 KB`** (anggaran `< 2 MB`):
  1. `exports/masjid_nusantara.glb` — `13.6 KB` (`~916 tris`)
  2. `exports/kantor_eco.glb` — `10.4 KB` (`~828 tris`)
  3. `exports/warung_kafe.glb` — `9.7 KB` (`~464 tris`)
  4. `exports/kos_hijau.glb` — `9.9 KB` (`~596 tris`)
  5. `exports/alun_alun_props.glb` — `18.8 KB` (`~770 tris`, 6 prop: `Monumen_Eco`, `Gazebo_Eco`, `Bench_Eco`, `Tree_Tropical_A`, `Tree_Tropical_B`, `Solar_Lamp`)
  6. `exports/road_kit.glb` — `12.2 KB` (`~544 tris`, 5 ubin modular: `Road_Straight`, `Road_Crosswalk`, `Road_Intersection`, `Sidewalk_Eco_Tile`, `Plaza_Paving_Tile`)
  7. `exports/avatar_modular.glb` — `32.2 KB` (`~2208 tris`, 8 mesh modular: `Avatar_Torso`, `Avatar_Arm_L`, `Avatar_Arm_R`, `Avatar_Leg_L`, `Avatar_Leg_R`, `Headwear_Hair`, `Headwear_Hijab`, `Headwear_Peci`)

## Render Preview Studio (`renders/`)
- `renders/00_District1_Overview.png`
- `renders/01_Masjid_Nusantara.png`
- `renders/02_Kantor_Eco.png`
- `renders/03_Warung_Kafe.png`
- `renders/04_Kos_Hijau.png`
- `renders/05_AlunAlun_Props.png`
- `renders/06_Road_Kit.png`
- `renders/07_Avatar_Modular_3Variants.png`
