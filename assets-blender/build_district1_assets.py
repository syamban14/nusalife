import math
import os
import bpy
import bmesh
import numpy as np
from mathutils import Euler, Matrix, Vector

BASE_DIR = "/Users/syamban/Documents/games/nusalife/assets-blender"
TEX_DIR = os.path.join(BASE_DIR, "textures")
EXP_DIR = os.path.join(BASE_DIR, "exports")
REN_DIR = os.path.join(BASE_DIR, "renders")
BLEND_PATH = os.path.join(BASE_DIR, "NusaLife_District1_Assets.blend")

for d in (TEX_DIR, EXP_DIR, REN_DIR):
    os.makedirs(d, exist_ok=True)

# ==============================================================================
# 1. PALET WARNA & PBR TEXTURE ATLAS (256x256, 4x4 GRID = 16 SEL)
# Format tiap entry: (nama, RGB_sRGB_0_255, roughness_0_1, metallic_0_1)
# ==============================================================================
PALETTE = [
    ("cream_wall", (241, 232, 214), 0.78, 0.0),     # 0: Dinding krem tropis
    ("white_clean", (245, 247, 250), 0.65, 0.0),    # 1: Putih bersih modern
    ("andesite", (95, 103, 112), 0.88, 0.0),        # 2: Batu andesit
    ("terracotta_brick", (176, 94, 62), 0.85, 0.0), # 3: Bata terakota
    ("emerald_roof", (17, 138, 102), 0.55, 0.05),   # 4: Atap zamrud masjid
    ("teal_dome", (20, 184, 166), 0.38, 0.15),      # 5: Kubah teal geometris
    ("clay_roof", (184, 78, 48), 0.68, 0.0),        # 6: Genteng terakota warung
    ("slate_dark", (48, 58, 74), 0.72, 0.05),       # 7: Slate atap & jalan
    ("teak_wood", (134, 82, 43), 0.70, 0.0),        # 8: Kayu jati tropis
    ("bamboo_light", (196, 152, 92), 0.74, 0.0),    # 9: Bambu / dek muda
    ("foliage_dark", (28, 112, 62), 0.85, 0.0),     # 10: Daun hijau tua
    ("foliage_bright", (58, 166, 86), 0.82, 0.0),   # 11: Daun hijau segar
    ("eco_glass", (112, 196, 238), 0.16, 0.20),     # 12: Kaca eco biru
    ("solar_blue", (26, 56, 128), 0.24, 0.45),      # 13: Panel surya biru tua
    ("charcoal_metal", (36, 42, 52), 0.42, 0.65),   # 14: Logam arang / tiang
    ("gold_accent", (234, 179, 54), 0.28, 0.75),    # 15: Aksen emas / kuningan
]

CELL_IDX = {name: i for i, (name, _, _, _) in enumerate(PALETTE)}


def generate_atlas_textures():
    size = 256
    cell = size // 4
    color_arr = np.zeros((size, size, 4), dtype=np.float32)
    orm_arr = np.zeros((size, size, 4), dtype=np.float32)

    for idx, (_, rgb, rough, metal) in enumerate(PALETTE):
        col = idx % 4
        row = idx // 4
        y0, y1 = row * cell, (row + 1) * cell
        x0, x1 = col * cell, (col + 1) * cell
        color_arr[y0:y1, x0:x1, 0] = rgb[0] / 255.0
        color_arr[y0:y1, x0:x1, 1] = rgb[1] / 255.0
        color_arr[y0:y1, x0:x1, 2] = rgb[2] / 255.0
        color_arr[y0:y1, x0:x1, 3] = 1.0

        # R=AO(1.0), G=Roughness, B=Metallic
        orm_arr[y0:y1, x0:x1, 0] = 1.0
        orm_arr[y0:y1, x0:x1, 1] = rough
        orm_arr[y0:y1, x0:x1, 2] = metal
        orm_arr[y0:y1, x0:x1, 3] = 1.0

    color_path = os.path.join(TEX_DIR, "nusalife_atlas_color.png")
    orm_path = os.path.join(TEX_DIR, "nusalife_atlas_orm.png")

    img_col = bpy.data.images.new("NusaLife_Atlas_Color", width=size, height=size, alpha=False)
    img_col.colorspace_settings.name = "sRGB"
    img_col.pixels.foreach_set(color_arr.ravel())
    img_col.filepath_raw = color_path
    img_col.file_format = "PNG"
    img_col.save()

    img_orm = bpy.data.images.new("NusaLife_Atlas_ORM", width=size, height=size, alpha=False)
    img_orm.colorspace_settings.name = "Non-Color"
    img_orm.pixels.foreach_set(orm_arr.ravel())
    img_orm.filepath_raw = orm_path
    img_orm.file_format = "PNG"
    img_orm.save()

    return img_col, img_orm


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def create_materials(img_col, img_orm):
    mat_atlas = bpy.data.materials.new("MAT_NusaLife_Atlas")
    mat_atlas.use_nodes = True
    nt = mat_atlas.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tex_col = nt.nodes.new("ShaderNodeTexImage")
    tex_col.image = img_col
    tex_col.interpolation = "Closest"
    tex_col.extension = "EXTEND"

    tex_orm = nt.nodes.new("ShaderNodeTexImage")
    tex_orm.image = img_orm
    tex_orm.interpolation = "Closest"
    tex_orm.extension = "EXTEND"

    sep = nt.nodes.new("ShaderNodeSeparateColor")

    nt.links.new(tex_col.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex_orm.outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    mat_glow = bpy.data.materials.new("MAT_NusaLife_Glow")
    mat_glow.use_nodes = True
    nt_g = mat_glow.node_tree
    nt_g.nodes.clear()
    out_g = nt_g.nodes.new("ShaderNodeOutputMaterial")
    bsdf_g = nt_g.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf_g.inputs["Base Color"].default_value = (1.0, 0.92, 0.65, 1.0)
    bsdf_g.inputs["Roughness"].default_value = 0.25
    bsdf_g.inputs["Emission Color"].default_value = (1.0, 0.88, 0.52, 1.0)
    bsdf_g.inputs["Emission Strength"].default_value = 1.6
    nt_g.links.new(bsdf_g.outputs["BSDF"], out_g.inputs["Surface"])

    return mat_atlas, mat_glow


# ==============================================================================
# 2. BMESH HELPERS (ISOLATED SUB-PARTS -> UV ATLAS + MATERIAL INDEX AMAN)
# ==============================================================================
class AtlasMeshBuilder:
    def __init__(self, name, mat_atlas, mat_glow):
        self.name = name
        self.mat_atlas = mat_atlas
        self.mat_glow = mat_glow
        self.bm = bmesh.new()
        self.uv_layer = self.bm.loops.layers.uv.new("UVMap")

    def _append_part(self, src_bm, color_name, is_glow=False):
        idx = CELL_IDX[color_name] if not is_glow else 15
        col = idx % 4
        row = idx // 4
        pad = 0.03
        u0 = col * 0.25 + pad
        u1 = (col + 1) * 0.25 - pad
        v0 = row * 0.25 + pad
        v1 = (row + 1) * 0.25 - pad
        uv_coords = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]

        src_bm.verts.ensure_lookup_table()
        src_bm.faces.ensure_lookup_table()

        vert_map = {}
        for v in src_bm.verts:
            vert_map[v.index] = self.bm.verts.new(v.co)

        mat_index = 1 if is_glow else 0
        for f in src_bm.faces:
            try:
                nf = self.bm.faces.new([vert_map[v.index] for v in f.verts])
                nf.material_index = mat_index
                n_loops = len(nf.loops)
                for li, loop in enumerate(nf.loops):
                    uv = uv_coords[li % 4] if n_loops <= 4 else uv_coords[0]
                    loop[self.uv_layer].uv = uv
            except ValueError:
                pass
        src_bm.free()

    def add_box(self, size, center, color_name, rot_euler=(0.0, 0.0, 0.0), is_glow=False):
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1.0)
        sx, sy, sz = size
        scale_m = Matrix.Diagonal((sx, sy, sz, 1.0))
        rot_m = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
        trans_m = Matrix.Translation(center)
        bmesh.ops.transform(tmp, matrix=trans_m @ rot_m @ scale_m, verts=tmp.verts)
        self._append_part(tmp, color_name, is_glow=is_glow)

    def add_cylinder(self, r_bottom, r_top, depth, segs, center, color_name, rot_euler=(0.0, 0.0, 0.0), is_glow=False):
        tmp = bmesh.new()
        bmesh.ops.create_cone(
            tmp,
            cap_ends=True,
            cap_tris=False,
            segments=segs,
            radius1=r_bottom,
            radius2=r_top,
            depth=depth,
        )
        rot_m = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
        trans_m = Matrix.Translation(center)
        bmesh.ops.transform(tmp, matrix=trans_m @ rot_m, verts=tmp.verts)
        self._append_part(tmp, color_name, is_glow=is_glow)

    def add_pyramid_roof(self, width_bottom, depth_bottom, width_top, depth_top, height, center, color_name, rot_z=0.0):
        tmp = bmesh.new()
        hb_w, hb_d = width_bottom * 0.5, depth_bottom * 0.5
        ht_w, ht_d = width_top * 0.5, depth_top * 0.5
        z0, z1 = -height * 0.5, height * 0.5
        b = [
            tmp.verts.new((-hb_w, -hb_d, z0)),
            tmp.verts.new((hb_w, -hb_d, z0)),
            tmp.verts.new((hb_w, hb_d, z0)),
            tmp.verts.new((-hb_w, hb_d, z0)),
        ]
        if ht_w < 0.01 and ht_d < 0.01:
            apex = tmp.verts.new((0.0, 0.0, z1))
            tmp.faces.new([b[0], b[3], b[2], b[1]])
            for i in range(4):
                tmp.faces.new([b[i], b[(i + 1) % 4], apex])
        else:
            t = [
                tmp.verts.new((-ht_w, -ht_d, z1)),
                tmp.verts.new((ht_w, -ht_d, z1)),
                tmp.verts.new((ht_w, ht_d, z1)),
                tmp.verts.new((-ht_w, ht_d, z1)),
            ]
            tmp.faces.new([b[0], b[3], b[2], b[1]])
            tmp.faces.new([t[0], t[1], t[2], t[3]])
            for i in range(4):
                ni = (i + 1) % 4
                tmp.faces.new([b[i], b[ni], t[ni], t[i]])

        rot_m = Matrix.Rotation(rot_z, 4, "Z")
        trans_m = Matrix.Translation(center)
        bmesh.ops.transform(tmp, matrix=trans_m @ rot_m, verts=tmp.verts)
        self._append_part(tmp, color_name)

    def add_dome(self, radius, rings, segs, center, color_name):
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=segs, v_segments=rings * 2, radius=radius)
        # Hapus bagian bawah z < -0.02 lalu tutup dasar
        del_verts = [v for v in tmp.verts if v.co.z < -0.02]
        if del_verts:
            bmesh.ops.delete(tmp, geom=del_verts, context="VERTS")
        open_edges = [e for e in tmp.edges if e.is_boundary]
        if open_edges:
            bmesh.ops.contextual_create(tmp, geom=open_edges)
        bmesh.ops.transform(tmp, matrix=Matrix.Translation(center), verts=tmp.verts)
        self._append_part(tmp, color_name)

    def add_icosphere(self, radius, subdivisions, center, color_name, scale=(1.0, 1.0, 1.0)):
        tmp = bmesh.new()
        bmesh.ops.create_icosphere(tmp, subdivisions=subdivisions, radius=radius)
        scale_m = Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
        bmesh.ops.transform(tmp, matrix=Matrix.Translation(center) @ scale_m, verts=tmp.verts)
        self._append_part(tmp, color_name)

    def build_object(self, collection):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        me = bpy.data.meshes.new(self.name)
        # WAJIB: append material SEBELUM bm.to_mesh(me)
        me.materials.clear()
        me.materials.append(self.mat_atlas)
        me.materials.append(self.mat_glow)
        self.bm.to_mesh(me)
        self.bm.free()

        for p in me.polygons:
            p.use_smooth = False

        obj = bpy.data.objects.new(self.name, me)
        collection.objects.link(obj)
        return obj


def get_or_create_collection(name):
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


# ==============================================================================
# 3. BUILDER 5 ZONA DISTRIK 1 (SEMUA MENGHADAP BLENDER -Y)
# ==============================================================================
def build_masjid(mat_a, mat_g):
    col = get_or_create_collection("01_Masjid_Nusantara")
    b = AtlasMeshBuilder("Masjid_Nusantara", mat_a, mat_g)

    # Plinth batu & tangga depan (-Y)
    b.add_box((15.2, 13.0, 0.45), (0.0, 0.2, 0.225), "andesite")
    b.add_box((5.2, 1.1, 0.30), (0.0, -6.5, 0.15), "andesite")
    b.add_box((5.8, 0.6, 0.15), (0.0, -7.0, 0.075), "slate_dark")

    # Ruang sholat utama (11.2 x 9.6)
    b.add_box((10.8, 9.2, 4.6), (-0.4, 0.5, 2.75), "white_clean")
    b.add_box((11.1, 9.5, 0.35), (-0.4, 0.5, 0.62), "andesite")

    # Serambi depan berkolom & lengkungan modern (-Y = -4.8..-6.2)
    b.add_box((11.2, 2.0, 0.28), (-0.4, -5.0, 4.55), "cream_wall")
    for x in (-5.4, -2.8, 2.0, 4.6):
        b.add_box((0.46, 0.46, 4.1), (x, -5.75, 2.50), "cream_wall")
        b.add_box((0.56, 0.56, 0.28), (x, -5.75, 0.58), "andesite")
        b.add_box((0.56, 0.56, 0.24), (x, -5.75, 4.45), "gold_accent")

    # Portal pintu utama menghadap -Y + aksen kayu kisi
    b.add_box((3.2, 0.4, 3.6), (-0.4, -4.15, 2.25), "teak_wood")
    b.add_box((2.4, 0.46, 3.1), (-0.4, -4.18, 2.0), "charcoal_metal")
    b.add_box((2.0, 0.5, 2.7), (-0.4, -4.2, 1.85), "gold_accent")
    b.add_box((3.6, 0.22, 0.5), (-0.4, -5.85, 4.78), "emerald_roof")

    # Kisi kayu & jendela tinggi bercahaya kiri/kanan & depan
    for x in (-4.1, 3.3):
        b.add_box((1.3, 0.22, 2.5), (x, -4.14, 2.55), "eco_glass", is_glow=True)
        for kx in (-0.4, 0.0, 0.4):
            b.add_box((0.09, 0.28, 2.5), (x + kx, -4.18, 2.55), "teak_wood")

    for y in (-2.0, 0.5, 3.0):
        b.add_box((0.22, 1.3, 2.5), (-5.84, y, 2.55), "eco_glass", is_glow=True)
        b.add_box((0.22, 1.3, 2.5), (5.04, y, 2.55), "eco_glass", is_glow=True)

    # Atap Tajug Nusantara 3 tingkat + kubah geometris teal
    b.add_pyramid_roof(12.6, 11.2, 8.8, 7.8, 1.5, (-0.4, 0.5, 5.75), "emerald_roof")
    b.add_box((8.4, 7.4, 0.65), (-0.4, 0.5, 6.75), "cream_wall")
    for sx in (-3.2, -1.6, 0.0, 1.6, 3.2):
        b.add_box((0.25, 7.55, 0.42), (-0.4 + sx, 0.5, 6.75), "eco_glass", is_glow=True)
    b.add_pyramid_roof(9.6, 8.5, 5.4, 4.8, 1.35, (-0.4, 0.5, 7.72), "emerald_roof")
    b.add_box((5.1, 4.5, 0.45), (-0.4, 0.5, 8.58), "white_clean")

    # Kubah utama + ujung puncak emas
    b.add_dome(2.3, 5, 12, (-0.4, 0.5, 8.8), "teal_dome")
    b.add_cylinder(0.10, 0.05, 1.2, 8, (-0.4, 0.5, 11.45), "gold_accent")
    b.add_icosphere(0.22, 1, (-0.4, 0.5, 12.1), "gold_accent")

    # Menara ramping di sisi kanan depan (X=+6.2, Y=-4.3)
    b.add_box((1.95, 1.95, 9.2), (6.2, -4.3, 4.85), "white_clean")
    b.add_box((2.15, 2.15, 0.4), (6.2, -4.3, 3.6), "andesite")
    b.add_box((2.45, 2.45, 0.35), (6.2, -4.3, 9.55), "emerald_roof")
    b.add_box((1.55, 1.55, 1.4), (6.2, -4.3, 10.4), "teak_wood")
    b.add_box((1.25, 1.25, 1.1), (6.2, -4.3, 10.4), "eco_glass", is_glow=True)
    b.add_dome(0.95, 4, 10, (6.2, -4.3, 11.1), "teal_dome")
    b.add_cylinder(0.06, 0.03, 0.75, 6, (6.2, -4.3, 12.25), "gold_accent")

    # Kanopi tempat wudhu samping kiri (-X)
    b.add_box((2.0, 5.4, 0.2), (-6.8, 1.0, 2.8), "teak_wood")
    for wy in (-1.3, 3.3):
        b.add_box((0.22, 0.22, 2.4), (-7.55, wy, 1.65), "charcoal_metal")

    obj = b.build_object(col)
    return col, obj


def build_kantor(mat_a, mat_g):
    # Footprint 17.6 (X) x 13.6 (Y) -> pas untuk collider 14x18 setelah diputar -90 deg di Three.js
    col = get_or_create_collection("02_Kantor_Eco")
    b = AtlasMeshBuilder("Kantor_Eco", mat_a, mat_g)

    # Plinth & plaza masuk depan (-Y)
    b.add_box((17.6, 13.6, 0.35), (0.0, 0.0, 0.175), "andesite")

    # Lobi Lantai 1 + Kanopi kantilever kayu (-Y)
    b.add_box((16.2, 11.6, 3.2), (0.0, 0.4, 1.95), "white_clean")
    b.add_box((15.2, 11.8, 2.3), (0.0, 0.35, 1.75), "eco_glass")
    b.add_box((6.2, 2.8, 0.24), (0.0, -6.2, 3.45), "teak_wood")
    b.add_box((6.4, 2.9, 0.12), (0.0, -6.2, 3.60), "charcoal_metal")
    for cx in (-2.7, 2.7):
        b.add_cylinder(0.14, 0.14, 3.1, 8, (cx, -7.2, 1.8), "charcoal_metal")

    # Lantai 2 & 3 (blok utama)
    b.add_box((16.6, 12.0, 6.2), (0.0, 0.2, 6.65), "white_clean")
    for z_floor in (5.05, 8.15):
        b.add_box((16.75, 12.15, 1.85), (0.0, 0.2, z_floor), "eco_glass")
        # Slab garis lantai
        b.add_box((16.9, 12.3, 0.32), (0.0, 0.2, z_floor - 1.1), "slate_dark")

    # Kisi kayu jati vertikal (*brise-soleil* eco) di fasad depan & belakang
    for x in (-7.2, -5.6, -4.0, 4.0, 5.6, 7.2):
        b.add_box((0.24, 0.45, 6.3), (x, -5.95, 6.65), "teak_wood")
        b.add_box((0.24, 0.45, 6.3), (x, 6.35, 6.65), "teak_wood")
    for y in (-4.0, -2.0, 0.0, 2.0, 4.0):
        b.add_box((0.45, 0.24, 6.3), (-8.45, y, 6.65), "teak_wood")
        b.add_box((0.45, 0.24, 6.3), (8.45, y, 6.65), "teak_wood")

    # Lantai 4 (Penthouse Coworking lebih mundur -> menyisakan teras roof garden depan)
    b.add_box((13.0, 8.6, 2.5), (0.0, 1.8, 10.95), "cream_wall")
    b.add_box((13.15, 8.75, 1.4), (0.0, 1.8, 11.0), "eco_glass")
    b.add_box((13.5, 9.0, 0.28), (0.0, 1.8, 12.34), "slate_dark")

    # Planter Roof Garden di teras depan lantai 4 (Y=-3.8..-5.2)
    b.add_box((14.6, 1.1, 0.5), (0.0, -4.7, 10.0), "andesite")
    b.add_box((14.2, 0.85, 0.45), (0.0, -4.7, 10.42), "foliage_bright")
    for px in (-5.8, -2.9, 0.0, 2.9, 5.8):
        b.add_icosphere(0.55, 1, (px, -4.7, 10.75), "foliage_dark")

    # Deretan Panel Surya miring di atap Penthouse
    for sx in (-4.4, 0.0, 4.4):
        b.add_box((3.6, 2.8, 0.14), (sx, 0.6, 12.9), "solar_blue", rot_euler=(0.28, 0.0, 0.0))
        b.add_box((3.6, 2.8, 0.14), (sx, 3.6, 12.9), "solar_blue", rot_euler=(0.28, 0.0, 0.0))
        b.add_box((0.2, 0.2, 0.7), (sx - 1.2, 1.2, 12.6), "charcoal_metal")
        b.add_box((0.2, 0.2, 0.7), (sx + 1.2, 4.2, 12.6), "charcoal_metal")

    obj = b.build_object(col)
    return col, obj


def build_warung(mat_a, mat_g):
    # Footprint 11.8 (X) x 13.8 (Y) -> pas untuk collider 14x12 setelah diputar +90 deg di Three.js
    col = get_or_create_collection("03_Warung_Kafe")
    b = AtlasMeshBuilder("Warung_Kafe", mat_a, mat_g)

    # Dek kayu teras depan (-Y) + fondasi batu
    b.add_box((11.6, 13.2, 0.28), (0.0, 0.0, 0.14), "andesite")
    b.add_box((10.8, 4.2, 0.14), (0.0, -4.4, 0.34), "bamboo_light")

    # Bangunan utama warung di sisi belakang (+Y)
    b.add_box((10.6, 7.6, 3.3), (0.0, 1.8, 1.93), "cream_wall")
    b.add_box((10.8, 7.8, 1.0), (0.0, 1.8, 0.78), "terracotta_brick")

    # Jendela etalase hangat bercahaya menghadap teras (-Y)
    b.add_box((4.4, 0.25, 1.65), (-1.4, -2.02, 2.1), "eco_glass", is_glow=True)
    b.add_box((4.6, 0.45, 0.18), (-1.4, -2.18, 1.28), "teak_wood")
    # Pintu kayu masuk di sisi kanan
    b.add_box((1.7, 0.26, 2.45), (2.7, -2.02, 1.5), "teak_wood")

    # Atap Limasan Tropis + lisplang kayu
    b.add_pyramid_roof(11.8, 8.8, 4.4, 0.2, 1.85, (0.0, 1.8, 4.5), "clay_roof")
    b.add_box((11.8, 8.8, 0.16), (0.0, 1.8, 3.60), "teak_wood")

    # Kanopi Pergola Teras Depan (-Y) + papan nama
    b.add_box((10.6, 3.4, 0.14), (0.0, -3.7, 3.1), "clay_roof", rot_euler=(0.14, 0.0, 0.0))
    for px in (-4.8, 0.0, 4.8):
        b.add_box((0.24, 0.24, 2.75), (px, -5.2, 1.75), "teak_wood")
    b.add_box((4.6, 0.22, 0.72), (0.0, -5.3, 3.35), "teak_wood")
    b.add_box((4.2, 0.26, 0.48), (0.0, -5.32, 3.35), "gold_accent", is_glow=True)

    # 3 Set Meja & Bangku Kafe Kayu + Pot Tanaman Tropis di Teras
    for tx in (-3.6, 0.0, 3.6):
        b.add_box((1.5, 1.1, 0.12), (tx, -4.2, 1.05), "teak_wood")
        b.add_box((0.18, 0.9, 0.65), (tx - 0.55, -4.2, 0.72), "charcoal_metal")
        b.add_box((0.18, 0.9, 0.65), (tx + 0.55, -4.2, 0.72), "charcoal_metal")
        b.add_box((1.4, 0.4, 0.1), (tx, -5.0, 0.72), "bamboo_light")
        b.add_box((1.4, 0.4, 0.1), (tx, -3.4, 0.72), "bamboo_light")

    for px in (-5.1, 5.1):
        b.add_box((0.7, 0.7, 0.55), (px, -5.9, 0.55), "terracotta_brick")
        b.add_icosphere(0.55, 1, (px, -5.9, 1.05), "foliage_bright")

    obj = b.build_object(col)
    return col, obj


def build_kos(mat_a, mat_g):
    # Footprint 17.6 (X) x 11.6 (Y) -> collider 18x12
    col = get_or_create_collection("04_Kos_Hijau")
    b = AtlasMeshBuilder("Kos_Hijau", mat_a, mat_g)

    # Plinth & teras masuk depan (-Y)
    b.add_box((17.6, 11.6, 0.35), (0.0, 0.0, 0.175), "andesite")

    # Massa bangunan utama 3 lantai (16.8 x 9.6)
    b.add_box((16.8, 9.4, 8.7), (0.0, 0.6, 4.7), "cream_wall")
    b.add_box((17.0, 9.6, 0.9), (0.0, 0.6, 0.8), "terracotta_brick")

    # 3 Balkon unit per lantai (lantai 2 & 3 menghadap -Y) + Pot Tanaman Hijau
    for z_floor in (3.35, 6.25):
        b.add_box((16.8, 1.5, 0.22), (0.0, -4.65, z_floor), "andesite")
        # Railing logam gelap
        b.add_box((16.6, 0.1, 0.1), (0.0, -5.32, z_floor + 0.95), "charcoal_metal")
        for rx in (-8.1, -5.4, -2.7, 0.0, 2.7, 5.4, 8.1):
            b.add_box((0.08, 0.08, 0.9), (rx, -5.32, z_floor + 0.5), "charcoal_metal")
        # 3 Jendela kamar + 3 planter hijau
        for bx in (-5.4, 0.0, 5.4):
            b.add_box((2.4, 0.22, 1.75), (bx, -4.12, z_floor + 1.2), "eco_glass", is_glow=True)
            b.add_box((2.6, 0.42, 0.35), (bx, -5.18, z_floor + 0.28), "terracotta_brick")
            b.add_box((2.4, 0.34, 0.32), (bx, -5.18, z_floor + 0.55), "foliage_bright")

    # Sirip kayu pemisah unit vertikal (tinggi penuh lantai 2-3)
    for fx in (-2.75, 2.75):
        b.add_box((0.28, 1.75, 5.8), (fx, -4.65, 6.1), "teak_wood")

    # Pintu lobi lantai dasar + kanopi parkir sepeda listrik
    b.add_box((2.6, 0.25, 2.4), (0.0, -4.12, 1.55), "teak_wood")
    b.add_box((5.2, 2.2, 0.16), (-5.0, -4.9, 2.75), "slate_dark")
    for px in (-7.2, -2.8):
        b.add_cylinder(0.1, 0.1, 2.4, 6, (px, -5.7, 1.55), "charcoal_metal")

    # Atap eco + skylight clerestory
    b.add_box((17.4, 10.6, 0.45), (0.0, 0.3, 9.25), "slate_dark")
    b.add_box((9.0, 4.2, 0.85), (0.0, 0.6, 9.85), "white_clean")
    b.add_box((8.6, 4.35, 0.45), (0.0, 0.6, 9.9), "eco_glass", is_glow=True)
    b.add_pyramid_roof(9.8, 4.8, 6.0, 1.2, 0.65, (0.0, 0.6, 10.55), "emerald_roof")

    obj = b.build_object(col)
    return col, obj


def build_alun_alun_props(mat_a, mat_g):
    col = get_or_create_collection("05_AlunAlun_Props")
    objs = []

    # 1. Monumen_Eco
    m = AtlasMeshBuilder("Monumen_Eco", mat_a, mat_g)
    m.add_cylinder(2.6, 2.4, 0.35, 8, (0, 0, 0.175), "andesite")
    m.add_cylinder(1.9, 1.7, 0.35, 8, (0, 0, 0.525), "slate_dark")
    m.add_cylinder(1.1, 0.85, 1.2, 8, (0, 0, 1.3), "white_clean")
    for i in range(4):
        ang = i * (math.pi / 2)
        rx = math.cos(ang) * 0.65
        ry = math.sin(ang) * 0.65
        m.add_box((0.28, 0.28, 3.6), (rx, ry, 3.5), "teak_wood", rot_euler=(0, 0, ang))
        m.add_box((0.18, 0.18, 3.8), (rx * 0.72, ry * 0.72, 3.7), "emerald_roof", rot_euler=(0, 0, ang))
    m.add_icosphere(0.55, 1, (0, 0, 4.25), "gold_accent", scale=(0.8, 0.8, 1.35))
    # Lentera kristal glow di atas monumen
    m_tmp = bmesh.new()
    bmesh.ops.create_icosphere(m_tmp, subdivisions=1, radius=0.48)
    bmesh.ops.transform(
        m_tmp,
        matrix=Matrix.Translation((0, 0, 5.45)) @ Matrix.Diagonal((0.75, 0.75, 1.3, 1.0)),
        verts=m_tmp.verts,
    )
    m._append_part(m_tmp, "gold_accent", is_glow=True)
    objs.append(m.build_object(col))

    # 2. Gazebo_Eco
    g = AtlasMeshBuilder("Gazebo_Eco", mat_a, mat_g)
    g.add_box((3.8, 3.8, 0.28), (0, 0, 0.14), "andesite")
    g.add_box((3.4, 3.4, 0.12), (0, 0, 0.34), "bamboo_light")
    for gx in (-1.45, 1.45):
        for gy in (-1.45, 1.45):
            g.add_box((0.22, 0.22, 2.5), (gx, gy, 1.62), "teak_wood")
    g.add_box((2.4, 0.45, 0.12), (0, 1.25, 0.75), "teak_wood")
    g.add_box((2.4, 0.45, 0.12), (0, -1.25, 0.75), "teak_wood")
    g.add_pyramid_roof(4.3, 4.3, 0.1, 0.1, 1.35, (0, 0, 3.55), "clay_roof")
    objs.append(g.build_object(col))

    # 3. Bench_Eco
    bn = AtlasMeshBuilder("Bench_Eco", mat_a, mat_g)
    bn.add_box((1.9, 0.56, 0.1), (0, 0, 0.46), "teak_wood")
    bn.add_box((1.9, 0.1, 0.45), (0, 0.24, 0.78), "teak_wood", rot_euler=(-0.18, 0, 0))
    for lx in (-0.75, 0.75):
        bn.add_box((0.1, 0.5, 0.44), (lx, 0, 0.22), "charcoal_metal")
        bn.add_box((0.08, 0.46, 0.28), (lx, 0.02, 0.58), "charcoal_metal")
    objs.append(bn.build_object(col))

    # 4. Tree_Tropical_A
    ta = AtlasMeshBuilder("Tree_Tropical_A", mat_a, mat_g)
    ta.add_cylinder(0.32, 0.18, 2.3, 6, (0, 0, 1.15), "teak_wood")
    ta.add_cylinder(0.14, 0.08, 1.1, 5, (0.4, 0.1, 2.35), "teak_wood", rot_euler=(0, 0.55, 0))
    ta.add_icosphere(1.35, 1, (0, 0, 3.2), "foliage_dark", scale=(1.1, 1.1, 0.85))
    ta.add_icosphere(1.05, 1, (0.55, 0.2, 3.85), "foliage_bright", scale=(1.0, 1.0, 0.85))
    ta.add_icosphere(0.85, 1, (-0.5, -0.35, 3.55), "foliage_bright", scale=(1.0, 1.0, 0.8))
    objs.append(ta.build_object(col))

    # 5. Tree_Tropical_B (lebih ramping & tinggi, palem/ketapang kencana stylized)
    tb = AtlasMeshBuilder("Tree_Tropical_B", mat_a, mat_g)
    tb.add_cylinder(0.24, 0.13, 3.1, 6, (0, 0, 1.55), "teak_wood")
    tb.add_icosphere(1.25, 1, (0, 0, 3.15), "foliage_dark", scale=(1.35, 1.35, 0.42))
    tb.add_icosphere(0.95, 1, (0, 0, 3.95), "foliage_bright", scale=(1.25, 1.25, 0.42))
    tb.add_icosphere(0.65, 1, (0, 0, 4.55), "foliage_bright", scale=(1.1, 1.1, 0.45))
    objs.append(tb.build_object(col))

    # 6. Solar_Lamp
    sl = AtlasMeshBuilder("Solar_Lamp", mat_a, mat_g)
    sl.add_cylinder(0.18, 0.15, 0.4, 6, (0, 0, 0.2), "andesite")
    sl.add_cylinder(0.09, 0.06, 4.1, 6, (0, 0, 2.25), "charcoal_metal")
    sl.add_box((0.12, 0.9, 0.12), (0, -0.35, 4.25), "charcoal_metal")
    sl.add_box((0.68, 0.52, 0.08), (0, 0.05, 4.46), "solar_blue", rot_euler=(0.35, 0, 0))
    sl.add_box((0.46, 0.42, 0.14), (0, -0.68, 4.16), "gold_accent", is_glow=True)
    objs.append(sl.build_object(col))

    return col, objs


def _add_road_base_profile(builder, length_y):
    # Aspal tengah (5.2m) + marka tepi + jalur sepeda hijau + kanstin + trotoar = total 8m x length_y
    builder.add_box((5.2, length_y, 0.04), (0.0, 0.0, 0.02), "slate_dark")
    for sx in (-1.0, 1.0):
        # Garis tepi putih
        builder.add_box((0.12, length_y, 0.01), (sx * 2.45, 0.0, 0.045), "white_clean")
        # Jalur sepeda hijau eco
        builder.add_box((0.72, length_y, 0.045), (sx * 2.94, 0.0, 0.0225), "emerald_roof")
        # Kanstin andesit
        builder.add_box((0.22, length_y, 0.12), (sx * 3.41, 0.0, 0.06), "andesite")
        # Trotoar pejalan kaki
        builder.add_box((0.48, length_y, 0.10), (sx * 3.76, 0.0, 0.05), "cream_wall")


def build_road_kit(mat_a, mat_g):
    col = get_or_create_collection("06_Road_Kit")
    objs = []

    # 1. Road_Straight (8m x 4m)
    rs = AtlasMeshBuilder("Road_Straight", mat_a, mat_g)
    _add_road_base_profile(rs, 4.0)
    for dy in (-1.0, 1.0):
        rs.add_box((0.16, 1.15, 0.01), (0.0, dy, 0.045), "white_clean")
    objs.append(rs.build_object(col))

    # 2. Road_Crosswalk (8m x 4m)
    rc = AtlasMeshBuilder("Road_Crosswalk", mat_a, mat_g)
    _add_road_base_profile(rc, 4.0)
    for dx in (-1.8, -0.9, 0.0, 0.9, 1.8):
        rc.add_box((0.46, 2.7, 0.012), (dx, 0.0, 0.046), "white_clean")
    objs.append(rc.build_object(col))

    # 3. Road_Intersection (8m x 8m)
    ri = AtlasMeshBuilder("Road_Intersection", mat_a, mat_g)
    ri.add_box((8.0, 8.0, 0.04), (0.0, 0.0, 0.02), "slate_dark")
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            ri.add_box((0.8, 0.8, 0.11), (sx * 3.6, sy * 3.6, 0.055), "andesite")
            ri.add_box((0.55, 0.55, 0.02), (sx * 3.68, sy * 3.68, 0.115), "cream_wall")
            ri.add_cylinder(0.08, 0.07, 0.45, 6, (sx * 3.38, sy * 3.38, 0.34), "charcoal_metal")
    objs.append(ri.build_object(col))

    # 4. Sidewalk_Eco_Tile (4m x 4m)
    sw = AtlasMeshBuilder("Sidewalk_Eco_Tile", mat_a, mat_g)
    sw.add_box((4.0, 4.0, 0.08), (0.0, 0.0, 0.04), "andesite")
    sw.add_box((3.65, 3.65, 0.02), (0.12, 0.0, 0.085), "cream_wall")
    sw.add_box((0.9, 4.0, 0.025), (-1.45, 0.0, 0.088), "foliage_bright")
    objs.append(sw.build_object(col))

    # 5. Plaza_Paving_Tile (4m x 4m)
    pz = AtlasMeshBuilder("Plaza_Paving_Tile", mat_a, mat_g)
    pz.add_box((4.0, 4.0, 0.08), (0.0, 0.0, 0.04), "andesite")
    pz.add_box((3.55, 3.55, 0.02), (0.0, 0.0, 0.085), "cream_wall")
    pz.add_box((1.75, 1.75, 0.015), (0.0, 0.0, 0.095), "bamboo_light")
    objs.append(pz.build_object(col))

    return col, objs


# ==============================================================================
# 4. EKSPOR DRACO .GLB & RENDER STUDIO PREVIEW
# ==============================================================================
def select_only(objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    if objs:
        bpy.context.view_layer.objects.active = objs[0]


def export_glb(objs, filename):
    out_path = os.path.join(EXP_DIR, filename)
    select_only(objs)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    tris = sum(len(o.data.polygons) * 2 for o in objs if o.type == "MESH")
    size_kb = os.path.getsize(out_path) / 1024.0
    print(f"EXPORTED {filename}: {size_kb:.1f} KB | ~{tris} tris (poly*2)")
    return size_kb


def setup_studio_render(scene):
    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = 32
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"

    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"

    world = bpy.data.worlds.new("NusaLife_Studio_World")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.58, 0.78, 0.92, 1.0)
        bg.inputs["Strength"].default_value = 0.9

    # Sun + Fill light
    sun_data = bpy.data.lights.new("Sun_Tropical", type="SUN")
    sun_data.energy = 3.2
    sun_data.color = (1.0, 0.95, 0.86)
    sun = bpy.data.objects.new("Sun_Tropical", sun_data)
    sun.rotation_euler = (math.radians(48), math.radians(15), math.radians(-38))
    scene.collection.objects.link(sun)

    fill_data = bpy.data.lights.new("Fill_Sky", type="SUN")
    fill_data.energy = 0.85
    fill_data.color = (0.76, 0.88, 1.0)
    fill = bpy.data.objects.new("Fill_Sky", fill_data)
    fill.rotation_euler = (math.radians(65), 0, math.radians(135))
    scene.collection.objects.link(fill)

    cam_data = bpy.data.cameras.new("Studio_Cam")
    cam_data.lens = 38
    cam_data.clip_end = 500
    cam = bpy.data.objects.new("Studio_Cam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    # Ground studio plane
    bpy.ops.mesh.primitive_plane_add(size=150, location=(0, 0, -0.01))
    ground = bpy.context.active_object
    ground.name = "Studio_Ground"
    g_mat = bpy.data.materials.new("MAT_Studio_Ground")
    g_mat.use_nodes = True
    g_mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.34, 0.50, 0.36, 1.0)
    g_mat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.95
    ground.data.materials.append(g_mat)
    return cam, ground


def aim_camera(cam, cam_pos, target_pos):
    cam.location = Vector(cam_pos)
    direction = Vector(target_pos) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def render_isolated(scene, cam, all_asset_objs, target_objs, cam_pos, look_at, out_name):
    target_set = {o.name for o in target_objs}
    for o in all_asset_objs:
        o.hide_render = o.name not in target_set
    aim_camera(cam, cam_pos, look_at)
    scene.render.filepath = os.path.join(REN_DIR, out_name)
    bpy.ops.render.render(write_still=True)


def render_overview(scene, cam, all_objs_dict):
    # Matikan semua objek utama dulu, lalu letakkan linked duplicates sesuai posisi Distrik 1
    for o in all_objs_dict.values():
        o.hide_render = True

    ov_col = bpy.data.collections.new("99_Temp_Overview")
    scene.collection.children.link(ov_col)

    def spawn_copy(src_obj, loc, rot_z=0.0):
        c = bpy.data.objects.new(src_obj.name + "_ov", src_obj.data)
        c.location = loc
        c.rotation_euler = (0, 0, rot_z)
        ov_col.objects.link(c)

    # Konversi koordinat Three.js (x, z) -> Blender (x, -z) agar cocok orientasi -Y
    spawn_copy(all_objs_dict["Masjid_Nusantara"], (0, 30, 0), 0.0)
    spawn_copy(all_objs_dict["Kantor_Eco"], (30, 2, 0), math.radians(-90))
    spawn_copy(all_objs_dict["Warung_Kafe"], (-28, 2, 0), math.radians(90))
    spawn_copy(all_objs_dict["Kos_Hijau"], (0, -30, 0), math.radians(180))

    spawn_copy(all_objs_dict["Monumen_Eco"], (0, 0, 0), 0.0)
    spawn_copy(all_objs_dict["Gazebo_Eco"], (-7.5, -7.5, 0), 0.0)
    spawn_copy(all_objs_dict["Gazebo_Eco"], (7.5, 7.5, 0), math.radians(90))
    spawn_copy(all_objs_dict["Bench_Eco"], (-5.5, 6.5, 0), 0.0)
    spawn_copy(all_objs_dict["Bench_Eco"], (5.5, -6.5, 0), math.radians(180))

    for i, (tx, ty) in enumerate([
        (-15, 15), (15, 15), (-15, -15), (15, -15),
        (-19, 24), (19, 24), (-19, -22), (19, -22),
        (-36, 15), (-36, -12), (38, 16), (38, -14),
    ]):
        src = all_objs_dict["Tree_Tropical_A"] if i % 2 == 0 else all_objs_dict["Tree_Tropical_B"]
        spawn_copy(src, (tx, ty, 0), i * 0.8)

    for lx, ly, rz in [
        (-5.5, 18, math.radians(-90)), (5.5, 18, math.radians(90)),
        (-5.5, -18, math.radians(-90)), (5.5, -18, math.radians(90)),
        (-18, 5.5, math.radians(180)), (18, -5.5, 0.0),
    ]:
        spawn_copy(all_objs_dict["Solar_Lamp"], (lx, ly, 0), rz)

    # Pakai Road Kit modular asli (Alun-Alun Plaza 5x5 tile + 4 jalan bermarka & zebra cross)
    for gx in range(-8, 9, 4):
        for gy in range(-8, 9, 4):
            spawn_copy(all_objs_dict["Plaza_Paving_Tile"], (gx, gy, 0.0), 0.0)

    # Jalan Utara (menuju Masjid) & Selatan (menuju Kos)
    for ry, kind in [(12, "Road_Crosswalk"), (16, "Road_Straight"), (20, "Road_Straight"),
                     (-12, "Road_Crosswalk"), (-16, "Road_Straight"), (-20, "Road_Straight")]:
        spawn_copy(all_objs_dict[kind], (0, ry, 0.0), 0.0)

    # Jalan Timur (menuju Kantor) & Barat (menuju Warung)
    for rx, kind in [(12, "Road_Crosswalk"), (16, "Road_Straight"), (20, "Road_Straight"),
                     (-12, "Road_Crosswalk"), (-16, "Road_Straight"), (-20, "Road_Straight")]:
        spawn_copy(all_objs_dict[kind], (rx, 0, 0.0), math.radians(90))

    aim_camera(cam, (58, -62, 42), (0, 0, 2.5))
    scene.render.filepath = os.path.join(REN_DIR, "00_District1_Overview.png")
    bpy.ops.render.render(write_still=True)


def main():
    reset_scene()
    img_col, img_orm = generate_atlas_textures()
    mat_a, mat_g = create_materials(img_col, img_orm)

    _, masjid_obj = build_masjid(mat_a, mat_g)
    _, kantor_obj = build_kantor(mat_a, mat_g)
    _, warung_obj = build_warung(mat_a, mat_g)
    _, kos_obj = build_kos(mat_a, mat_g)
    _, prop_objs = build_alun_alun_props(mat_a, mat_g)
    _, road_objs = build_road_kit(mat_a, mat_g)

    all_objs = [masjid_obj, kantor_obj, warung_obj, kos_obj] + prop_objs + road_objs
    objs_dict = {o.name: o for o in all_objs}

    # 1. Simpan .blend & ekspor 6 Draco .glb dengan origin murni (0, 0, 0)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    total_kb = 0.0
    total_kb += export_glb([masjid_obj], "masjid_nusantara.glb")
    total_kb += export_glb([kantor_obj], "kantor_eco.glb")
    total_kb += export_glb([warung_obj], "warung_kafe.glb")
    total_kb += export_glb([kos_obj], "kos_hijau.glb")
    total_kb += export_glb(prop_objs, "alun_alun_props.glb")
    total_kb += export_glb(road_objs, "road_kit.glb")
    print(f"TOTAL_GLB_SIZE: {total_kb:.1f} KB")

    # 2. Setup studio & render 7 gambar PNG preview (tanpa menimpa .blend)
    scene = bpy.context.scene
    cam, _ = setup_studio_render(scene)

    render_isolated(scene, cam, all_objs, [masjid_obj], (20.5, -25.5, 13.8), (0.2, -0.5, 5.2), "01_Masjid_Nusantara.png")
    render_isolated(scene, cam, all_objs, [kantor_obj], (22.5, -26.5, 14.2), (0.0, 0.0, 5.8), "02_Kantor_Eco.png")
    render_isolated(scene, cam, all_objs, [warung_obj], (12.0, -16.5, 6.2), (0.0, -1.0, 2.2), "03_Warung_Kafe.png")
    render_isolated(scene, cam, all_objs, [kos_obj], (17.0, -21.5, 10.2), (0.0, -0.5, 4.6), "04_Kos_Hijau.png")

    # Susun props berjajar sementara untuk 05_AlunAlun_Props.png
    layout_x = {
        "Monumen_Eco": -7.5,
        "Gazebo_Eco": -2.8,
        "Bench_Eco": 1.0,
        "Tree_Tropical_A": 4.0,
        "Tree_Tropical_B": 7.2,
        "Solar_Lamp": 9.8,
    }
    for o in prop_objs:
        o.location = (layout_x[o.name], 0.0, 0.0)
    render_isolated(scene, cam, all_objs, prop_objs, (1.2, -27.5, 8.2), (1.2, 0.0, 2.5), "05_AlunAlun_Props.png")

    # Susun 5 keping Road Kit berjajar sementara untuk 06_Road_Kit.png
    road_layout_x = {
        "Road_Straight": -14.0,
        "Road_Crosswalk": -4.5,
        "Road_Intersection": 5.0,
        "Sidewalk_Eco_Tile": 12.5,
        "Plaza_Paving_Tile": 17.5,
    }
    for o in road_objs:
        o.location = (road_layout_x[o.name], 0.0, 0.0)
    render_isolated(scene, cam, all_objs, road_objs, (1.8, -36.0, 21.0), (1.8, 0.0, 0.0), "06_Road_Kit.png")

    render_overview(scene, cam, objs_dict)
    print("ALL_RENDERS_DONE")


if __name__ == "__main__":
    main()
