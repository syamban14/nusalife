"""Simulasi Masterplan Distrik 1 NusaLife — Open Foodcourt & Sistem Parkir.

Menyajikan revisi simulasi di Blender sebelum diimplementasikan ke Three.js:
1. Ring Road penuh mengelilingi Alun-Alun + Boulevard Grid (zero jalan memotong bangunan).
2. Foodcourt Nusantara (menggantikan Warung): desain Pendopo terbuka tanpa dinding depan/samping,
   bisa berjalan masuk langsung ke dalam area makan & 3 tenant counter makanan/minuman.
3. Lahan Parkir Khusus (`Parking_Lot_Eco` di blok SW): 8 slot mobil, kanopi solar carport motor/skuter,
   gate masuk + palang otomatis langsung tersambung ke boulevard.
4. Parkir Pinggir Jalan (`Road_Parking_Bay`): slot parkir paralel di tepi luar Ring Road & boulevard
   dengan garis putih, rambu P, dan kendaraan demo tanpa mengganggu crosswalk & trotoar.

Jalankan headless:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python simulate_district1_masterplan.py
"""

import math
import os
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

BASE_DIR = "/Users/syamban/Documents/games/nusalife/assets-blender"
SRC_BLEND = os.path.join(BASE_DIR, "NusaLife_District1_Assets.blend")
OUT_BLEND = os.path.join(BASE_DIR, "NusaLife_District1_Masterplan_Sim.blend")
RENDERS_DIR = os.path.join(BASE_DIR, "renders")

REQUIRED_OBJECTS = [
    "Masjid_Nusantara",
    "Kantor_Eco",
    "Kos_Hijau",
    "Monumen_Eco",
    "Gazebo_Eco",
    "Bench_Eco",
    "Tree_Tropical_A",
    "Tree_Tropical_B",
    "Solar_Lamp",
    "Road_Straight",
    "Road_Crosswalk",
    "Road_Intersection",
    "Sidewalk_Eco_Tile",
    "Plaza_Paving_Tile",
]


def make_collection(name):
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def load_templates():
    with bpy.data.libraries.load(SRC_BLEND, link=False) as (data_from, data_to):
        available = set(data_from.objects)
        missing = [n for n in REQUIRED_OBJECTS if n not in available]
        if missing:
            raise RuntimeError(f"Missing objects in {SRC_BLEND}: {missing}")
        data_to.objects = list(REQUIRED_OBJECTS)

    meshes = {}
    for name in REQUIRED_OBJECTS:
        obj = bpy.data.objects.get(name)
        if obj is None or obj.data is None:
            raise RuntimeError(f"Failed loading template mesh: {name}")
        meshes[name] = obj.data
        bpy.data.objects.remove(obj, do_unlink=True)
    return meshes


def spawn(col, mesh_map, template_name, inst_name, loc, rot_z=0.0, scale=(1.0, 1.0, 1.0)):
    obj = bpy.data.objects.new(inst_name, mesh_map[template_name])
    obj.location = Vector(loc)
    obj.rotation_euler = (0.0, 0.0, rot_z)
    obj.scale = Vector(scale)
    col.objects.link(obj)
    return obj


def make_mat(name, rgba, roughness=0.72, metallic=0.0, emission=None, emission_strength=1.5):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def create_sim_palette():
    return {
        "andesite": make_mat("MAT_Sim_Andesite", (0.48, 0.50, 0.52, 1.0), 0.85),
        "asphalt": make_mat("MAT_Sim_Asphalt", (0.17, 0.19, 0.22, 1.0), 0.90),
        "cream": make_mat("MAT_Sim_Cream", (0.94, 0.91, 0.84, 1.0), 0.78),
        "white": make_mat("MAT_Sim_White", (0.96, 0.97, 0.98, 1.0), 0.72),
        "bamboo": make_mat("MAT_Sim_Bamboo", (0.78, 0.62, 0.39, 1.0), 0.72),
        "teak": make_mat("MAT_Sim_Teak", (0.43, 0.25, 0.14, 1.0), 0.70),
        "charcoal": make_mat("MAT_Sim_Charcoal", (0.15, 0.17, 0.20, 1.0), 0.45, metallic=0.5),
        "clay_roof": make_mat("MAT_Sim_Clay", (0.76, 0.34, 0.21, 1.0), 0.72),
        "emerald": make_mat("MAT_Sim_Emerald", (0.09, 0.55, 0.41, 1.0), 0.65),
        "foliage": make_mat("MAT_Sim_Foliage", (0.20, 0.62, 0.28, 1.0), 0.82),
        "gold": make_mat("MAT_Sim_Gold", (0.91, 0.69, 0.19, 1.0), 0.38, metallic=0.35),
        "solar": make_mat("MAT_Sim_Solar", (0.10, 0.24, 0.54, 1.0), 0.28, metallic=0.45),
        "sign_blue": make_mat("MAT_Sim_SignBlue", (0.11, 0.42, 0.84, 1.0), 0.45),
        "terracotta": make_mat("MAT_Sim_Terracotta", (0.72, 0.36, 0.25, 1.0), 0.80),
        "glass": make_mat("MAT_Sim_Glass", (0.35, 0.68, 0.82, 1.0), 0.15, metallic=0.2),
        "glow_warm": make_mat(
            "MAT_Sim_GlowWarm",
            (1.0, 0.86, 0.52, 1.0),
            0.25,
            emission=(1.0, 0.80, 0.38, 1.0),
            emission_strength=1.6,
        ),
        "glow_food": make_mat(
            "MAT_Sim_GlowFood",
            (0.98, 0.78, 0.32, 1.0),
            0.30,
            emission=(0.98, 0.72, 0.22, 1.0),
            emission_strength=1.4,
        ),
        "car_mint": make_mat("MAT_Sim_CarMint", (0.14, 0.66, 0.54, 1.0), 0.35, metallic=0.2),
        "car_amber": make_mat("MAT_Sim_CarAmber", (0.90, 0.52, 0.16, 1.0), 0.35, metallic=0.2),
        "car_sky": make_mat("MAT_Sim_CarSky", (0.20, 0.49, 0.84, 1.0), 0.35, metallic=0.2),
        "grass": make_mat("MAT_Sim_Grass", (0.27, 0.48, 0.32, 1.0), 0.95),
        "kavling_mass": make_mat("MAT_Sim_KavlingMass", (0.58, 0.78, 0.74, 1.0), 0.55),
        "kavling_roof": make_mat("MAT_Sim_KavlingRoof", (0.14, 0.48, 0.42, 1.0), 0.60),
        "traffic_red": make_mat(
            "MAT_Traffic_Red",
            (0.94, 0.27, 0.27, 1.0),
            0.20,
            emission=(0.94, 0.20, 0.20, 1.0),
            emission_strength=2.2,
        ),
        "traffic_yellow": make_mat(
            "MAT_Traffic_Yellow",
            (0.96, 0.62, 0.04, 1.0),
            0.20,
            emission=(0.96, 0.62, 0.04, 1.0),
            emission_strength=0.1,
        ),
        "traffic_green": make_mat(
            "MAT_Traffic_Green",
            (0.13, 0.77, 0.37, 1.0),
            0.20,
            emission=(0.13, 0.77, 0.37, 1.0),
            emission_strength=0.1,
        ),
        "sign_green": make_mat("MAT_Sign_Green", (0.06, 0.46, 0.29, 1.0), 0.55),
    }


class SimMeshBuilder:
    """Helper BMesh dengan urutan material aman Blender 5.2 (append sebelum to_mesh)."""

    def __init__(self, name, palette):
        self.name = name
        self.palette = palette
        self.bm = bmesh.new()
        self.mats = []
        self.mat_idx = {}

    def _get_mat_index(self, mat_key):
        if mat_key not in self.mat_idx:
            self.mat_idx[mat_key] = len(self.mats)
            self.mats.append(self.palette[mat_key])
        return self.mat_idx[mat_key]

    def _append_tmp(self, tmp, mat_key):
        idx = self._get_mat_index(mat_key)
        vert_map = {}
        for v in tmp.verts:
            vert_map[v] = self.bm.verts.new(v.co)
        for f in tmp.faces:
            try:
                nf = self.bm.faces.new([vert_map[v] for v in f.verts])
                nf.material_index = idx
            except ValueError:
                pass
        tmp.free()

    def add_box(self, size_xyz, center, mat_key, rot_euler=(0.0, 0.0, 0.0)):
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1.0)
        sx, sy, sz = size_xyz
        for v in tmp.verts:
            v.co.x *= sx
            v.co.y *= sy
            v.co.z *= sz
        rot_m = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
        xform = Matrix.Translation(center) @ rot_m
        bmesh.ops.transform(tmp, matrix=xform, verts=tmp.verts)
        self._append_tmp(tmp, mat_key)

    def add_cylinder(self, r_bot, r_top, height, segs, center, mat_key, rot_euler=(0.0, 0.0, 0.0)):
        tmp = bmesh.new()
        bmesh.ops.create_cone(
            tmp, cap_ends=True, cap_tris=False, segments=segs, radius1=r_bot, radius2=r_top, depth=height
        )
        rot_m = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
        bmesh.ops.transform(tmp, matrix=Matrix.Translation(center) @ rot_m, verts=tmp.verts)
        self._append_tmp(tmp, mat_key)

    def add_pyramid_roof(self, base_x, base_y, top_x, top_y, height, center, mat_key):
        tmp = bmesh.new()
        hx, hy = base_x * 0.5, base_y * 0.5
        tx, ty = max(0.05, top_x * 0.5), max(0.05, top_y * 0.5)
        hz = height * 0.5
        vb = [
            tmp.verts.new((-hx, -hy, -hz)),
            tmp.verts.new((hx, -hy, -hz)),
            tmp.verts.new((hx, hy, -hz)),
            tmp.verts.new((-hx, hy, -hz)),
        ]
        vt = [
            tmp.verts.new((-tx, -ty, hz)),
            tmp.verts.new((tx, -ty, hz)),
            tmp.verts.new((tx, ty, hz)),
            tmp.verts.new((-tx, ty, hz)),
        ]
        tmp.faces.new(vb[::-1])
        tmp.faces.new(vt)
        for i in range(4):
            ni = (i + 1) % 4
            tmp.faces.new([vb[i], vb[ni], vt[ni], vt[i]])
        bmesh.ops.transform(tmp, matrix=Matrix.Translation(center), verts=tmp.verts)
        self._append_tmp(tmp, mat_key)

    def add_icosphere(self, radius, subdivisions, center, mat_key):
        tmp = bmesh.new()
        bmesh.ops.create_icosphere(tmp, subdivisions=subdivisions, radius=radius)
        bmesh.ops.transform(tmp, matrix=Matrix.Translation(center), verts=tmp.verts)
        self._append_tmp(tmp, mat_key)

    def build_mesh(self):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        me = bpy.data.meshes.new(self.name)
        me.materials.clear()
        for mat in self.mats:
            me.materials.append(mat)
        self.bm.to_mesh(me)
        self.bm.free()
        for p in me.polygons:
            p.use_smooth = False
        return me


def build_foodcourt_mesh(palette):
    """Foodcourt terbuka Pendopo Nusantara (menghadap local -Y, walkable tanpa dinding depan/samping)."""
    b = SimMeshBuilder("Foodcourt_Nusantara", palette)

    # 1. Lantai dek kayu terbuka + tangga masuk landai di sisi depan (-Y = -7.0..-6.5)
    b.add_box((16.0, 13.5, 0.16), (0.0, -0.25, 0.08), "andesite")
    b.add_box((15.2, 12.7, 0.05), (0.0, -0.25, 0.185), "bamboo")
    b.add_box((14.6, 0.65, 0.09), (0.0, -7.0, 0.045), "andesite")

    # 2. 8 Pilar keliling kayu jati (tengah ruangan 100% bebas kolom agar leluasa jalan/makan)
    for px in (-7.4, -2.5, 2.5, 7.4):
        b.add_box((0.28, 0.28, 3.85), (px, -6.2, 2.12), "teak")
        b.add_box((0.36, 0.36, 0.22), (px, -6.2, 0.30), "andesite")
        b.add_box((0.28, 0.28, 3.85), (px, 5.9, 2.12), "teak")
    for px in (-7.4, 7.4):
        b.add_box((0.28, 0.28, 3.85), (px, 0.0, 2.12), "teak")
        b.add_box((0.36, 0.36, 0.22), (px, 0.0, 0.30), "andesite")

    # Gerbang papan nama depan (-Y) bercahaya
    b.add_box((15.2, 0.28, 0.26), (0.0, -6.2, 3.92), "teak")
    b.add_box((5.6, 0.34, 0.68), (0.0, -6.2, 3.92), "teak")
    b.add_box((5.2, 0.38, 0.46), (0.0, -6.2, 3.92), "glow_food")

    # 3. 3 Tenant / Booth Kuliner terbuka di sisi belakang (+Y = 3.2..6.1)
    stall_specs = [
        (-5.0, "clay_roof", "Sate & Bakar"),
        (0.0, "emerald", "Nasi Nusantara"),
        (5.0, "gold", "Kopi & Es Segar"),
    ]
    for sx, awning_mat, _ in stall_specs:
        # Dinding belakang rendah tenant + meja counter kasir depan + etalase hangat
        b.add_box((4.4, 0.24, 3.1), (sx, 5.95, 1.75), "cream")
        b.add_box((4.5, 0.30, 0.85), (sx, 5.92, 0.62), "terracotta")
        b.add_box((4.3, 0.68, 1.02), (sx, 3.35, 0.71), "teak")
        b.add_box((4.4, 0.76, 0.12), (sx, 3.35, 1.24), "cream")
        # Etalase kaca display makanan di atas counter
        b.add_box((1.9, 0.45, 0.55), (sx - 0.85, 3.35, 1.56), "glow_warm")
        # Awning tenant + papan menu di atas booth
        b.add_box((4.45, 1.1, 0.14), (sx, 3.15, 2.95), awning_mat, rot_euler=(0.24, 0.0, 0.0))
        b.add_box((3.2, 0.18, 0.52), (sx, 3.10, 3.32), "charcoal")
        b.add_box((2.9, 0.22, 0.34), (sx, 3.08, 3.32), "glow_food")

    # 4. 6 Set Meja & Bangku Makan Kayu di area terbuka dalam (2 baris x 3 kolom)
    for tx in (-4.8, 0.0, 4.8):
        for ty in (-0.6, -3.7):
            # Meja + kaki + 2 bangku panjang
            b.add_box((1.95, 1.05, 0.10), (tx, ty, 0.96), "bamboo")
            b.add_box((0.18, 0.85, 0.74), (tx - 0.65, ty, 0.57), "charcoal")
            b.add_box((0.18, 0.85, 0.74), (tx + 0.65, ty, 0.57), "charcoal")
            b.add_box((1.85, 0.38, 0.09), (tx, ty - 0.82, 0.64), "teak")
            b.add_box((1.85, 0.38, 0.09), (tx, ty + 0.82, 0.64), "teak")
            for bx in (tx - 0.65, tx + 0.65):
                b.add_box((0.14, 0.30, 0.40), (bx, ty - 0.82, 0.40), "charcoal")
                b.add_box((0.14, 0.30, 0.40), (bx, ty + 0.82, 0.40), "charcoal")

    # 5. Pot tanaman tropis penyambut di sudut depan kiri & kanan
    for px in (-7.2, 7.2):
        b.add_box((0.85, 0.85, 0.55), (px, -6.55, 0.47), "terracotta")
        b.add_icosphere(0.55, 1, (px, -6.55, 1.0), "foliage")

    # 6. Atap Pendopo Tropis Bertingkat + Lampu Gantung Hangat
    b.add_pyramid_roof(17.2, 14.2, 10.6, 8.2, 1.35, (0.0, -0.15, 4.65), "clay_roof")
    b.add_box((17.3, 14.3, 0.16), (0.0, -0.15, 3.96), "teak")
    b.add_box((9.6, 7.2, 0.55), (0.0, -0.15, 5.45), "glow_warm")
    b.add_pyramid_roof(10.8, 8.2, 3.2, 2.2, 1.15, (0.0, -0.15, 6.25), "emerald")
    # 3 lampu gantung di bawah plafon
    for lx in (-4.8, 0.0, 4.8):
        b.add_box((0.45, 0.45, 0.25), (lx, -1.8, 3.65), "glow_warm")

    return b.build_mesh()


def build_parking_lot_mesh(palette):
    """Lahan parkir ekologi khusus (18x18m + driveway ke jalan + solar carport motor + gate)."""
    b = SimMeshBuilder("Parking_Lot_Eco", palette)

    # 1. Hamparan aspal utama (18m x 18m) + driveway masuk/keluar (3.2m ke boulevard x = -18)
    b.add_box((18.0, 18.0, 0.06), (0.0, 0.0, 0.03), "asphalt")
    b.add_box((3.2, 6.2, 0.06), (10.5, 0.0, 0.03), "asphalt")

    # Pulau pembatas gate + palang parkir kuning-hitam + booth mini eco-gate
    b.add_box((2.2, 0.9, 0.16), (8.6, 0.0, 0.08), "andesite")
    b.add_box((1.3, 0.75, 1.95), (8.4, 0.0, 1.05), "emerald")
    b.add_box((0.8, 0.8, 0.85), (8.4, -0.02, 1.35), "glass")
    # Tiang & palang gate lajur masuk (y = +1.8)
    b.add_box((0.26, 0.26, 1.0), (8.6, 0.65, 0.58), "gold")
    b.add_box((0.10, 2.35, 0.10), (8.6, 1.85, 0.96), "gold")
    b.add_box((0.12, 0.40, 0.12), (8.6, 1.5, 0.96), "charcoal")
    b.add_box((0.12, 0.40, 0.12), (8.6, 2.4, 0.96), "charcoal")

    # 2. Kanstin batas sekeliling lahan parkir (berhenti terbuka pada celah driveway y = -3.1..+3.1)
    b.add_box((18.4, 0.45, 0.16), (0.0, -9.0, 0.08), "andesite")
    b.add_box((18.4, 0.45, 0.16), (0.0, 9.0, 0.08), "andesite")
    b.add_box((0.45, 18.4, 0.16), (-9.0, 0.0, 0.08), "andesite")
    b.add_box((0.45, 5.9, 0.16), (9.0, -6.05, 0.08), "andesite")
    b.add_box((0.45, 5.9, 0.16), (9.0, 6.05, 0.08), "andesite")

    # 3. Marka parkir deret selatan (5 slot mobil, y = -6.0)
    for lx in (-7.4, -4.6, -1.8, 1.0, 3.8, 6.6):
        b.add_box((0.12, 4.8, 0.015), (lx, -6.1, 0.068), "white")
    for sx in (-6.0, -3.2, -0.4, 2.4, 5.2):
        b.add_box((1.9, 0.18, 0.10), (sx, -8.3, 0.11), "cream")

    # 4. Marka parkir deret utara sisi barat (3 slot mobil, y = +6.0)
    for lx in (-7.4, -4.6, -1.8, 1.0):
        b.add_box((0.12, 4.8, 0.015), (lx, 6.1, 0.068), "white")
    for sx in (-6.0, -3.2, -0.4):
        b.add_box((1.9, 0.18, 0.10), (sx, 8.3, 0.11), "cream")

    # 5. Kanopi Solar Carport Motor / Skuter Listrik (sisi timur laut, x = +1.8..+7.6, y = +4.2..+8.4)
    for cx in (2.0, 7.4):
        for cy in (4.4, 8.2):
            b.add_cylinder(0.10, 0.10, 2.45, 6, (cx, cy, 1.28), "charcoal")
    b.add_box((6.2, 4.3, 0.12), (4.7, 6.3, 2.58), "solar", rot_euler=(-0.18, 0.0, 0.0))
    for mx in (2.2, 3.4, 4.6, 5.8, 7.0):
        b.add_box((0.08, 2.4, 0.015), (mx, 6.2, 0.068), "white")
    # Bollard EV charger menyala
    b.add_box((0.35, 0.35, 1.25), (4.7, 8.4, 0.68), "emerald")
    b.add_box((0.38, 0.38, 0.25), (4.7, 8.4, 1.18), "glow_warm")

    # 6. Panah sirkulasi putih di tengah jalur & Rambu "P" biru di gerbang masuk
    b.add_box((1.6, 0.22, 0.015), (8.2, 1.7, 0.068), "white")
    b.add_box((1.6, 0.22, 0.015), (8.2, -1.7, 0.068), "white")
    b.add_cylinder(0.06, 0.06, 2.5, 6, (9.4, 3.6, 1.25), "charcoal")
    b.add_box((0.12, 0.85, 0.85), (9.4, 3.6, 2.55), "sign_blue")
    b.add_box((0.15, 0.45, 0.52), (9.4, 3.6, 2.55), "white")

    return b.build_mesh()


def build_road_parking_bay_mesh(palette):
    """Teluk parkir paralel pinggir jalan (8.0m panjang lokal Y x 2.5m dalam lokal X)."""
    b = SimMeshBuilder("Road_Parking_Bay", palette)

    # Permukaan aspal parkir + kanstin belakang di sisi +X (sisi trotoar)
    b.add_box((2.5, 8.0, 0.045), (0.0, 0.0, 0.0225), "asphalt")
    b.add_box((0.22, 8.0, 0.11), (1.14, 0.0, 0.055), "andesite")

    # Garis marka putih slot parkir paralel (2 slot mobil 4m + 4m)
    for ly in (-3.92, 0.0, 3.92):
        b.add_box((2.15, 0.12, 0.012), (-0.08, ly, 0.05), "white")
    for dy in (-3.0, -1.4, 0.2, 1.8, 3.4):
        b.add_box((0.10, 0.85, 0.012), (-1.18, dy - 0.2, 0.05), "white")

    # Rambu "P" mungil di sisi belakang teluk parkir
    b.add_cylinder(0.045, 0.045, 2.2, 6, (1.14, -3.5, 1.15), "charcoal")
    b.add_box((0.08, 0.56, 0.56), (1.14, -3.5, 2.25), "sign_blue")
    b.add_box((0.11, 0.28, 0.34), (1.14, -3.5, 2.25), "white")

    return b.build_mesh()


def build_car_mesh(palette, body_key, name):
    """Mobil listrik low-poly bergaya kompak (4.0m panjang x 1.75m lebar x 1.45m tinggi)."""
    b = SimMeshBuilder(name, palette)
    b.add_box((1.72, 3.95, 0.62), (0.0, 0.0, 0.52), body_key)
    b.add_box((1.50, 2.05, 0.56), (0.0, -0.15, 1.08), "glass")
    b.add_box((1.46, 1.65, 0.10), (0.0, -0.18, 1.38), body_key)
    # 4 roda
    for wx in (-0.82, 0.82):
        for wy in (-1.22, 1.22):
            b.add_cylinder(0.30, 0.30, 0.22, 10, (wx, wy, 0.30), "charcoal", rot_euler=(0.0, math.pi / 2, 0.0))
    # Lampu depan glow
    for lx in (-0.56, 0.56):
        b.add_box((0.28, 0.08, 0.16), (lx, 1.98, 0.56), "glow_warm")
    return b.build_mesh()


def build_scooter_mesh(palette):
    """Skuter listrik kompak (0.65m x 1.65m x 1.05m)."""
    b = SimMeshBuilder("Scooter_Eco", palette)
    b.add_box((0.36, 1.25, 0.26), (0.0, -0.08, 0.38), "emerald")
    b.add_box((0.28, 0.55, 0.20), (0.0, -0.25, 0.58), "charcoal")
    b.add_box((0.10, 0.12, 0.72), (0.0, 0.45, 0.72), "charcoal", rot_euler=(-0.18, 0.0, 0.0))
    b.add_box((0.68, 0.08, 0.08), (0.0, 0.38, 1.06), "charcoal")
    for wy in (-0.52, 0.52):
        b.add_cylinder(0.20, 0.20, 0.12, 8, (0.0, wy, 0.20), "charcoal", rot_euler=(0.0, math.pi / 2, 0.0))
    return b.build_mesh()


def setup_scene_lighting_and_ground(scene, palette):
    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = 32
    scene.render.resolution_x = 1440
    scene.render.resolution_y = 900
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"

    world = bpy.data.worlds.new("NusaLife_Masterplan_World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.56, 0.78, 0.94, 1.0)
        bg.inputs["Strength"].default_value = 0.95

    sun_data = bpy.data.lights.new("Sun_Main", type="SUN")
    sun_data.energy = 3.1
    sun_data.color = (1.0, 0.96, 0.88)
    sun = bpy.data.objects.new("Sun_Main", sun_data)
    sun.rotation_euler = (math.radians(46), math.radians(14), math.radians(-35))
    scene.collection.objects.link(sun)

    fill_data = bpy.data.lights.new("Fill_Sky", type="SUN")
    fill_data.energy = 0.85
    fill_data.color = (0.76, 0.88, 1.0)
    fill = bpy.data.objects.new("Fill_Sky", fill_data)
    fill.rotation_euler = (math.radians(65), 0.0, math.radians(140))
    scene.collection.objects.link(fill)

    ground_col = make_collection("00_Ground")
    gb = SimMeshBuilder("District1_Grass_Ground", palette)
    gb.add_box((116.0, 116.0, 0.1), (0.0, 0.0, -0.055), "grass")
    ground_obj = bpy.data.objects.new("District1_Grass_Ground", gb.build_mesh())
    ground_col.objects.link(ground_obj)


def build_traffic_light_pole_mesh(palette):
    """Tiang lampu merah kantilever (lengan +X, muka sinyal menghadap Blender -Y)."""
    b = SimMeshBuilder("Traffic_Light_Pole", palette)

    b.add_box((0.42, 0.42, 0.35), (0.0, 0.0, 0.175), "andesite")
    b.add_cylinder(0.11, 0.09, 5.0, 8, (0.0, 0.0, 2.5), "charcoal")
    b.add_box((1.95, 0.14, 0.14), (0.95, 0.0, 4.75), "charcoal")

    b.add_box((0.42, 0.36, 1.18), (1.55, -0.05, 4.35), "charcoal")
    for lz, mkey in ((4.68, "traffic_red"), (4.35, "traffic_yellow"), (4.02, "traffic_green")):
        b.add_cylinder(0.11, 0.11, 0.08, 10, (1.55, -0.24, lz), mkey, rot_euler=(math.pi / 2, 0.0, 0.0))
        b.add_box((0.28, 0.16, 0.04), (1.55, -0.30, lz + 0.12), "charcoal")

    b.add_box((0.30, 0.26, 0.86), (0.0, -0.20, 3.05), "charcoal")
    for lz, mkey in ((3.30, "traffic_red"), (3.05, "traffic_yellow"), (2.80, "traffic_green")):
        b.add_cylinder(0.08, 0.08, 0.06, 8, (0.0, -0.34, lz), mkey, rot_euler=(math.pi / 2, 0.0, 0.0))

    return b.build_mesh()


def build_street_sign_post_mesh(palette):
    """Tiang rambu petunjuk arah jalan hijau-putih khas Indonesia (bilah +X & -Y)."""
    b = SimMeshBuilder("Street_Sign_Post", palette)

    b.add_box((0.34, 0.34, 0.25), (0.0, 0.0, 0.125), "andesite")
    b.add_cylinder(0.065, 0.055, 3.35, 8, (0.0, 0.0, 1.675), "charcoal")

    b.add_box((1.65, 0.08, 0.38), (0.45, 0.0, 3.05), "white")
    b.add_box((1.57, 0.095, 0.30), (0.45, 0.0, 3.05), "sign_green")

    b.add_box((0.08, 1.65, 0.38), (0.0, -0.45, 2.55), "white")
    b.add_box((0.095, 1.57, 0.30), (0.0, -0.45, 2.55), "sign_green")

    return b.build_mesh()


def aim_camera(cam, loc, target):
    cam.location = Vector(loc)
    direction = Vector(target) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def main():
    os.makedirs(RENDERS_DIR, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    palette = create_sim_palette()
    setup_scene_lighting_and_ground(scene, palette)

    meshes = load_templates()
    meshes["Foodcourt_Nusantara"] = build_foodcourt_mesh(palette)
    meshes["Parking_Lot_Eco"] = build_parking_lot_mesh(palette)
    meshes["Road_Parking_Bay"] = build_road_parking_bay_mesh(palette)
    meshes["Car_Mint"] = build_car_mesh(palette, "car_mint", "Car_Eco_Mint")
    meshes["Car_Amber"] = build_car_mesh(palette, "car_amber", "Car_Eco_Amber")
    meshes["Car_Sky"] = build_car_mesh(palette, "car_sky", "Car_Eco_Sky")
    meshes["Scooter_Eco"] = build_scooter_mesh(palette)
    meshes["Traffic_Light_Pole"] = build_traffic_light_pole_mesh(palette)
    meshes["Street_Sign_Post"] = build_street_sign_post_mesh(palette)

    col_plaza = make_collection("01_AlunAlun_Center")
    col_roads = make_collection("02_RingRoad_and_Boulevards")
    col_buildings = make_collection("03_Hero_Buildings_Facing_AlunAlun")
    col_sidewalks = make_collection("04_Forecourt_Sidewalks")
    col_parking = make_collection("05_Parking_Lots_and_Bays")
    col_props = make_collection("06_Trees_and_SolarLamps")
    col_corners = make_collection("07_Corner_Blocks_and_PocketParks")
    col_traffic = make_collection("08_Traffic_Lights_and_StreetSigns")

    # ------------------------------------------------------------------
    # 1. Alun-Alun Eco Center ([-10..10] x [-10..10])
    # ------------------------------------------------------------------
    for gx in (-8, -4, 0, 4, 8):
        for gy in (-8, -4, 0, 4, 8):
            spawn(col_plaza, meshes, "Plaza_Paving_Tile", f"Plaza_{gx}_{gy}", (gx, gy, 0.0))

    spawn(col_plaza, meshes, "Monumen_Eco", "Monumen_Eco", (0.0, 0.0, 0.0))
    spawn(col_plaza, meshes, "Gazebo_Eco", "Gazebo_SW", (-7.4, -7.4, 0.0), 0.0)
    spawn(col_plaza, meshes, "Gazebo_Eco", "Gazebo_NE", (7.4, 7.4, 0.0), math.pi / 2)

    benches = [
        (-4.2, 4.2, -3 * math.pi / 4),
        (4.2, 4.2, 3 * math.pi / 4),
        (-4.2, -4.2, -math.pi / 4),
        (4.2, -4.2, math.pi / 4),
    ]
    for idx, (bx, by, rot) in enumerate(benches):
        spawn(col_plaza, meshes, "Bench_Eco", f"Bench_{idx}", (bx, by, 0.0), rot)

    # ------------------------------------------------------------------
    # 2. Ring Road Mengelilingi Alun-Alun + Boulevard Terusan Grid
    # ------------------------------------------------------------------
    for ix, iy in ((-14, 14), (14, 14), (-14, -14), (14, -14)):
        spawn(col_roads, meshes, "Road_Intersection", f"Intersection_{ix}_{iy}", (ix, iy, 0.0))

    for ry in (14, -14):
        spawn(col_roads, meshes, "Road_Crosswalk", f"Ring_Cross_{ry}", (0.0, ry, 0.0), math.pi / 2)
        for rx in (-8, -4, 4, 8):
            spawn(col_roads, meshes, "Road_Straight", f"Ring_NS_{ry}_{rx}", (rx, ry, 0.0), math.pi / 2)

    for rx in (-14, 14):
        spawn(col_roads, meshes, "Road_Crosswalk", f"Ring_CrossX_{rx}", (rx, 0.0, 0.0), 0.0)
        for ry in (-8, -4, 4, 8):
            spawn(col_roads, meshes, "Road_Straight", f"Ring_EW_{rx}_{ry}", (rx, ry, 0.0), 0.0)

    ext_coords = (-48, -44, -40, -36, -32, -28, -24, -20, 20, 24, 28, 32, 36, 40, 44, 48)
    for rx in (-14, 14):
        for y in ext_coords:
            # Crosswalk boulevard diletakkan di y = +28 & y = -22 agar driveway parkir (y = -30) bebas zebra cross
            is_cw = (y == 28) or (y == -22)
            kind = "Road_Crosswalk" if is_cw else "Road_Straight"
            spawn(col_roads, meshes, kind, f"Blvd_NS_{rx}_{y}", (rx, y, 0.0), 0.0)

    for ry in (-14, 14):
        for x in ext_coords:
            kind = "Road_Crosswalk" if abs(x) == 28 else "Road_Straight"
            spawn(col_roads, meshes, kind, f"Blvd_EW_{ry}_{x}", (x, ry, 0.0), math.pi / 2)

    # ------------------------------------------------------------------
    # 3. 4 Bangunan Hero Menghadap Alun-Alun (Foodcourt Menggantikan Warung)
    # ------------------------------------------------------------------
    spawn(col_buildings, meshes, "Masjid_Nusantara", "Masjid_Nusantara", (0.0, 30.0, 0.0), 0.0)
    spawn(col_buildings, meshes, "Kos_Hijau", "Kos_Hijau", (0.0, -30.0, 0.0), math.pi)
    spawn(col_buildings, meshes, "Foodcourt_Nusantara", "Foodcourt_Nusantara", (-31.0, 0.0, 0.0), math.pi / 2)
    spawn(col_buildings, meshes, "Kantor_Eco", "Kantor_Eco", (30.0, 0.0, 0.0), -math.pi / 2)

    # ------------------------------------------------------------------
    # 4. Parkir Pinggir Jalan (Ring Road + Boulevard) & Trotoar Rapi Tanpa Overlap
    # ------------------------------------------------------------------
    bay_placements = [
        # West Ring (Depan Foodcourt, mengapit jalur crosswalk y = 0)
        (-19.25, -6.0, math.pi),
        (-19.25, 6.0, math.pi),
        # East Ring (Depan Kantor)
        (19.25, -6.0, 0.0),
        (19.25, 6.0, 0.0),
        # North Ring (Depan Masjid)
        (-6.0, 19.25, math.pi / 2),
        (6.0, 19.25, math.pi / 2),
        # South Ring (Depan Kos)
        (-6.0, -19.25, -math.pi / 2),
        (6.0, -19.25, -math.pi / 2),
        # Boulevard NE (Depan Kavling NE, mengapit crosswalk y = +28)
        (19.25, 22.0, 0.0),
        (19.25, 34.0, 0.0),
    ]
    for idx, (bx, by, brot) in enumerate(bay_placements):
        spawn(col_parking, meshes, "Road_Parking_Bay", f"OnStreet_ParkingBay_{idx}", (bx, by, 0.0), brot)

    # Trotoar akses bangunan (tengah di crosswalk mulai dari ±18; sayap di belakang bay mulai dari ±20.5)
    # Masjid (+Y)
    spawn(col_sidewalks, meshes, "Sidewalk_Eco_Tile", "Masjid_CenterWalk", (0.0, 20.5, 0.0), math.pi / 2, (1.25, 1.0, 1.0))
    for ox in (-8, -4, 4, 8):
        spawn(col_sidewalks, meshes, "Sidewalk_Eco_Tile", f"Masjid_Apron_{ox}", (ox, 21.75, 0.0), math.pi / 2, (0.625, 1.0, 1.0))

    # Kos (-Y)
    spawn(col_sidewalks, meshes, "Sidewalk_Eco_Tile", "Kos_CenterWalk", (0.0, -21.0, 0.0), -math.pi / 2, (1.5, 1.0, 1.0))
    for ox in (-8, -4, 4, 8):
        spawn(col_sidewalks, meshes, "Sidewalk_Eco_Tile", f"Kos_Apron_{ox}", (ox, -22.25, 0.0), -math.pi / 2, (0.875, 1.0, 1.0))

    # Foodcourt (-X, depan tangga di x = -24.0)
    spawn(col_sidewalks, meshes, "Sidewalk_Eco_Tile", "Foodcourt_CenterWalk", (-21.0, 0.0, 0.0), math.pi, (1.5, 1.0, 1.0))
    for oy in (-8, -4, 4, 8):
        spawn(col_sidewalks, meshes, "Sidewalk_Eco_Tile", f"Foodcourt_Apron_{oy}", (-22.25, oy, 0.0), math.pi, (0.875, 1.0, 1.0))

    # Kantor (+X, depan tangga di x = 23.2)
    spawn(col_sidewalks, meshes, "Sidewalk_Eco_Tile", "Kantor_CenterWalk", (20.6, 0.0, 0.0), 0.0, (1.3, 1.0, 1.0))
    for oy in (-8, -4, 4, 8):
        spawn(col_sidewalks, meshes, "Sidewalk_Eco_Tile", f"Kantor_Apron_{oy}", (21.85, oy, 0.0), 0.0, (0.675, 1.0, 1.0))

    # ------------------------------------------------------------------
    # 5. Lahan Parkir Khusus (`Parking_Lot_Eco` di Blok SW (-30, -30)) + Kendaraan Demo
    # ------------------------------------------------------------------
    spawn(col_parking, meshes, "Parking_Lot_Eco", "Parking_Lot_Eco_SW", (-30.0, -30.0, 0.0), 0.0)

    # Kendaraan terparkir di Lahan Parkir Khusus SW
    lot_cars = [
        ("Car_Mint", (-36.0, -36.1, 0.06), 0.0),
        ("Car_Amber", (-30.4, -36.1, 0.06), math.pi),
        ("Car_Sky", (-33.2, -23.9, 0.06), math.pi),
    ]
    for idx, (ckind, cloc, crot) in enumerate(lot_cars):
        spawn(col_parking, meshes, ckind, f"Lot_Car_{idx}", cloc, crot)

    for idx, mx in enumerate((-27.2, -26.0, -24.8, -23.6)):
        spawn(col_parking, meshes, "Scooter_Eco", f"Lot_Scooter_{idx}", (mx, -23.8, 0.06), math.pi)

    # Kendaraan terparkir di Parkir Pinggir Jalan (On-Street Ring Road)
    street_cars = [
        ("Car_Amber", (-19.25, 4.0, 0.045), math.pi),       # Depan Foodcourt (utara crosswalk)
        ("Car_Mint", (-19.25, -8.0, 0.045), 0.0),          # Depan Foodcourt (selatan crosswalk)
        ("Car_Sky", (19.25, 8.0, 0.045), math.pi),         # Depan Kantor
        ("Car_Mint", (4.0, 19.25, 0.045), math.pi / 2),    # Depan Masjid
        ("Car_Amber", (-8.0, -19.25, 0.045), -math.pi / 2),# Depan Kos
    ]
    for idx, (ckind, cloc, crot) in enumerate(street_cars):
        spawn(col_parking, meshes, ckind, f"Street_Car_{idx}", cloc, crot)

    # ------------------------------------------------------------------
    # 6. Pepohonan & Lampu Surya
    # ------------------------------------------------------------------
    lamp_spots = [
        (-10.2, 20.8, 0.0),
        (10.2, 20.8, 0.0),
        (-10.2, -20.8, math.pi),
        (10.2, -20.8, math.pi),
        (-20.8, -10.2, math.pi / 2),
        (-20.8, 10.2, math.pi / 2),
        (20.8, -10.2, -math.pi / 2),
        (20.8, 10.2, -math.pi / 2),
        (-18.4, 26.0, math.pi / 2),
        (18.4, 26.0, -math.pi / 2),
        (-18.4, -22.0, math.pi / 2),
        (18.4, -22.0, -math.pi / 2),
        (-26.0, 18.4, 0.0),
        (26.0, 18.4, 0.0),
        (-26.0, -18.4, math.pi),
        (26.0, -18.4, math.pi),
    ]
    for idx, (lx, ly, rot) in enumerate(lamp_spots):
        spawn(col_props, meshes, "Solar_Lamp", f"Solar_Lamp_{idx}", (lx, ly, 0.0), rot)

    # 8 Tiang Lampu Merah di 4 persimpangan sudut Ring Road + 5 Rambu Petunjuk Jalan
    traffic_spots = [
        # Grup A (Lalu lintas Utara-Selatan)
        (9.7, 9.7, 0.0),
        (-9.7, -9.7, math.pi),
        (18.4, -18.4, math.pi),
        (-18.4, 18.4, 0.0),
        # Grup B (Lalu lintas Timur-Barat)
        (-9.7, 9.7, math.pi / 2),
        (9.7, -9.7, -math.pi / 2),
        (18.4, 18.4, -math.pi / 2),
        (-18.4, -18.4, math.pi / 2),
    ]
    for idx, (tx, ty, trot) in enumerate(traffic_spots):
        spawn(col_traffic, meshes, "Traffic_Light_Pole", f"Traffic_Light_{idx}", (tx, ty, 0.0), trot)

    sign_spots = [
        (-3.2, 9.4, 0.0),
        (3.2, -9.4, math.pi),
        (-9.4, -3.2, math.pi / 2),
        (9.4, 3.2, -math.pi / 2),
        (-18.6, -25.4, math.pi / 2),
    ]
    for idx, (sx, sy, srot) in enumerate(sign_spots):
        spawn(col_traffic, meshes, "Street_Sign_Post", f"Street_Sign_{idx}", (sx, sy, 0.0), srot)

    tree_spots = [
        # 2 sudut Alun-Alun tanpa gazebo
        (-8.4, 8.4),
        (8.4, -8.4),
        # Bingkai blok bangunan hero
        (-9.4, 26.0),
        (9.4, 26.0),
        (-9.4, -26.0),
        (9.4, -26.0),
        (-26.0, 9.4),
        (-26.0, -9.4),
        (26.0, 9.4),
        (26.0, -9.4),
        # Pepohonan peneduh sekeliling Lahan Parkir Eco SW & blok sudut
        (-41.5, -21.5),
        (-41.5, -30.0),
        (-41.5, -38.5),
        (-30.0, -41.5),
        (-22.5, -41.5),
        (-24.0, 24.0),
        (-36.0, 24.0),
        (-24.0, 36.0),
        (-36.0, 36.0),
        (24.0, -24.0),
        (36.0, -24.0),
        (24.0, -36.0),
        (36.0, -36.0),
    ]
    for idx, (tx, ty) in enumerate(tree_spots):
        kind = "Tree_Tropical_A" if idx % 2 == 0 else "Tree_Tropical_B"
        sc = 0.88 + ((idx * 13) % 28) / 100.0
        yaw = (idx * 1.15) % (math.pi * 2)
        spawn(col_props, meshes, kind, f"Tree_{idx}", (tx, ty, 0.0), yaw, (sc, sc, sc))

    # ------------------------------------------------------------------
    # 7. Blok Sudut Lain: Pocket Parks NW & SE + Kavling Berhadapan NE
    # ------------------------------------------------------------------
    kb = SimMeshBuilder("Kavling_NE_Building", palette)
    kb.add_box((14.0, 16.0, 0.28), (0.0, 0.0, 0.14), "andesite")
    kb.add_box((11.2, 13.6, 6.2), (0.6, 0.0, 3.24), "kavling_mass")
    kb.add_box((11.8, 14.2, 0.45), (0.6, 0.0, 6.56), "kavling_roof")
    kb.add_box((1.4, 4.8, 2.8), (-6.0, 0.0, 1.54), "gold")
    kb_obj = bpy.data.objects.new("Kavling_NE", kb.build_mesh())
    kb_obj.location = Vector((30.5, 30.0, 0.0))
    col_corners.objects.link(kb_obj)

    # Trotoar akses Kavling NE belakang On-Street Bay
    spawn(col_sidewalks, meshes, "Sidewalk_Eco_Tile", "KavlingNE_CenterWalk", (21.75, 28.0, 0.0), 0.0, (1.125, 1.0, 1.0))
    for ky in (22.0, 34.0):
        spawn(col_sidewalks, meshes, "Sidewalk_Eco_Tile", f"KavlingNE_Apron_{int(ky)}", (22.25, ky, 0.0), 0.0, (0.875, 1.0, 1.0))

    for pname, (px, py) in (("PocketPark_NW", (-30.0, 30.0)), ("PocketPark_SE", (30.0, -30.0))):
        for gx in (-4.0, 0.0, 4.0):
            for gy in (-4.0, 0.0, 4.0):
                spawn(col_corners, meshes, "Plaza_Paving_Tile", f"{pname}_Pad_{int(gx)}_{int(gy)}", (px + gx, py + gy, 0.0))
        spawn(col_corners, meshes, "Gazebo_Eco", f"{pname}_Gazebo", (px, py, 0.0), math.pi / 4)
        spawn(col_corners, meshes, "Bench_Eco", f"{pname}_Bench_A", (px - 4.2, py + 4.2, 0.0), -3 * math.pi / 4)
        spawn(col_corners, meshes, "Bench_Eco", f"{pname}_Bench_B", (px + 4.2, py - 4.2, 0.0), math.pi / 4)

    # ------------------------------------------------------------------
    # 8. Simpan .blend & Render 4 Sudut Review
    # ------------------------------------------------------------------
    cam_data = bpy.data.cameras.new("Sim_Cam")
    cam_data.clip_end = 500
    cam = bpy.data.objects.new("Sim_Cam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)

    # Render 1: Top-Down Blueprint
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 114.0
    aim_camera(cam, (0.0, 0.0, 110.0), (0.0, 0.0, 0.0))
    scene.render.filepath = os.path.join(RENDERS_DIR, "08_Masterplan_TopDown.png")
    bpy.ops.render.render(write_still=True)

    # Render 2: Aerial 3/4 dari Barat Daya (memamerkan Foodcourt + Parkir + Alun-Alun)
    cam_data.type = "PERSP"
    cam_data.lens = 34.0
    aim_camera(cam, (-54.0, -56.0, 46.0), (0.0, 0.0, 2.0))
    scene.render.filepath = os.path.join(RENDERS_DIR, "09_Masterplan_Aerial_Perspective.png")
    bpy.ops.render.render(write_still=True)

    # Render 3: Close-Up Open-Air Foodcourt Nusantara & Parkir Pinggir Jalan
    cam_data.lens = 32.0
    aim_camera(cam, (-12.5, -13.5, 8.2), (-30.5, 0.0, 2.2))
    scene.render.filepath = os.path.join(RENDERS_DIR, "11_Foodcourt_OpenAir_CloseUp.png")
    bpy.ops.render.render(write_still=True)

    # Render 4: Close-Up Lahan Parkir Eco SW, Solar Carport & Parkir Pinggir Jalan
    cam_data.lens = 32.0
    aim_camera(cam, (-8.0, -48.0, 17.0), (-29.5, -27.5, 1.2))
    scene.render.filepath = os.path.join(RENDERS_DIR, "12_ParkingLot_and_OnStreet_CloseUp.png")
    bpy.ops.render.render(write_still=True)

    # Kembalikan kamera default ke perspektif SW & simpan final
    aim_camera(cam, (-54.0, -56.0, 46.0), (0.0, 0.0, 2.0))
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    print(f"SAVED {OUT_BLEND} & 4 review renders!")


if __name__ == "__main__":
    main()
