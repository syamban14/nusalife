import math
import os
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

BASE_DIR = "/Users/syamban/Documents/games/nusalife/assets-blender"
EXP_DIR = os.path.join(BASE_DIR, "exports")
REN_DIR = os.path.join(BASE_DIR, "renders")
BLEND_PATH = os.path.join(BASE_DIR, "NusaLife_Avatar_Modular.blend")

for d in (EXP_DIR, REN_DIR):
    os.makedirs(d, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, rgba, roughness=0.72, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
    return mat


def create_avatar_materials():
    return {
        "skin": make_mat("MAT_Avatar_Skin", (0.88, 0.67, 0.54, 1.0), roughness=0.75),
        "headwear": make_mat("MAT_Avatar_Headwear", (0.12, 0.16, 0.22, 1.0), roughness=0.80),
        "shirt": make_mat("MAT_Avatar_Shirt", (0.06, 0.62, 0.47, 1.0), roughness=0.68),
        "pants": make_mat("MAT_Avatar_Pants", (0.20, 0.25, 0.33, 1.0), roughness=0.78),
        "shoe": make_mat("MAT_Avatar_Shoe", (0.07, 0.09, 0.13, 1.0), roughness=0.75),
        "eye": make_mat("MAT_Avatar_Eye", (0.08, 0.09, 0.12, 1.0), roughness=0.35),
        "accent": make_mat("MAT_Avatar_Accent", (0.94, 0.96, 0.98, 1.0), roughness=0.60),
    }


class MultiMatMeshBuilder:
    def __init__(self, name, materials_list):
        self.name = name
        self.materials_list = materials_list
        self.bm = bmesh.new()

    def _append(self, src_bm, mat_index):
        src_bm.verts.ensure_lookup_table()
        vert_map = {}
        for v in src_bm.verts:
            vert_map[v.index] = self.bm.verts.new(v.co)
        for f in src_bm.faces:
            try:
                nf = self.bm.faces.new([vert_map[v.index] for v in f.verts])
                nf.material_index = mat_index
            except ValueError:
                pass
        src_bm.free()

    def add_bevel_box(self, size, center, mat_index, bevel_width=0.025, rot_euler=(0.0, 0.0, 0.0)):
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1.0)
        sx, sy, sz = size
        scale_m = Matrix.Diagonal((sx, sy, sz, 1.0))
        bmesh.ops.transform(tmp, matrix=scale_m, verts=tmp.verts)
        if bevel_width > 0.0:
            bmesh.ops.bevel(
                tmp,
                geom=list(tmp.edges),
                offset=bevel_width,
                segments=1,
                affect="EDGES",
            )
        rot_m = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
        trans_m = Matrix.Translation(center)
        bmesh.ops.transform(tmp, matrix=trans_m @ rot_m, verts=tmp.verts)
        self._append(tmp, mat_index)

    def add_cylinder(self, r_bottom, r_top, depth, segs, center, mat_index, rot_euler=(0.0, 0.0, 0.0)):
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
        self._append(tmp, mat_index)

    def add_sphere(self, radius, u_segs, v_segs, center, mat_index, scale=(1.0, 1.0, 1.0), rot_euler=(0.0, 0.0, 0.0)):
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=u_segs, v_segments=v_segs, radius=radius)
        scale_m = Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
        rot_m = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
        trans_m = Matrix.Translation(center)
        bmesh.ops.transform(tmp, matrix=trans_m @ rot_m @ scale_m, verts=tmp.verts)
        self._append(tmp, mat_index)

    def build_object(self, collection, location=(0.0, 0.0, 0.0)):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        me = bpy.data.meshes.new(self.name)
        me.materials.clear()
        for m in self.materials_list:
            me.materials.append(m)
        self.bm.to_mesh(me)
        self.bm.free()

        for p in me.polygons:
            p.use_smooth = False

        obj = bpy.data.objects.new(self.name, me)
        obj.location = location
        collection.objects.link(obj)
        return obj


def build_modular_avatar(mats):
    col = bpy.data.collections.new("01_Avatar_Modular")
    bpy.context.scene.collection.children.link(col)

    mat_list = [
        mats["skin"],     # 0
        mats["headwear"], # 1
        mats["shirt"],    # 2
        mats["pants"],    # 3
        mats["shoe"],     # 4
        mats["eye"],      # 5
        mats["accent"],   # 6
    ]

    objs = {}

    # 1. Avatar_Torso (pivot 0,0,0): pinggul + torso baju mulus + kerah + leher + kepala + wajah minimal
    t = MultiMatMeshBuilder("Avatar_Torso", mat_list)
    # Pinggul celana
    t.add_bevel_box((0.40, 0.22, 0.14), (0.0, 0.0, 0.74), 3, bevel_width=0.025)
    # Torso baju utuh rapi
    t.add_bevel_box((0.46, 0.24, 0.54), (0.0, 0.0, 1.05), 2, bevel_width=0.04)
    # Kerah putih rapi
    t.add_cylinder(0.11, 0.10, 0.055, 10, (0.0, 0.0, 1.325), 6)
    # Leher
    t.add_cylinder(0.08, 0.075, 0.12, 8, (0.0, 0.0, 1.38), 0)
    # Kepala membulat stylized (span Z = 1.36 .. 1.76, front face -Y = -0.182)
    t.add_sphere(0.195, 10, 8, (0.0, 0.0, 1.56), 0, scale=(1.0, 0.94, 1.04))
    # Telinga kiri & kanan
    t.add_sphere(0.04, 6, 4, (-0.195, 0.01, 1.55), 0, scale=(0.65, 0.85, 1.25))
    t.add_sphere(0.04, 6, 4, (0.195, 0.01, 1.55), 0, scale=(0.65, 0.85, 1.25))
    # Hidung minimal & mata + alis menghadap -Y
    t.add_sphere(0.022, 6, 4, (0.0, -0.188, 1.535), 0, scale=(1.0, 0.85, 0.9))
    for sx in (-1.0, 1.0):
        t.add_sphere(0.024, 6, 4, (sx * 0.068, -0.172, 1.568), 5, scale=(0.95, 0.65, 1.2))
        t.add_bevel_box((0.054, 0.018, 0.015), (sx * 0.068, -0.172, 1.612), 5, bevel_width=0.002)
    objs["Avatar_Torso"] = t.build_object(col, (0.0, 0.0, 0.0))

    # 2 & 3. Avatar_Arm_L & Avatar_Arm_R (pivot di bahu +-0.265, 0, 1.27)
    for side_name, px in [("Avatar_Arm_L", -0.265), ("Avatar_Arm_R", 0.265)]:
        a = MultiMatMeshBuilder(side_name, mat_list)
        a.add_sphere(0.082, 8, 5, (0.0, 0.0, -0.02), 2)
        a.add_cylinder(0.070, 0.080, 0.22, 8, (0.0, 0.0, -0.12), 2)
        a.add_cylinder(0.054, 0.066, 0.23, 8, (0.0, 0.0, -0.325), 0)
        a.add_sphere(0.062, 8, 5, (0.0, 0.0, -0.46), 0, scale=(0.95, 0.9, 1.1))
        objs[side_name] = a.build_object(col, (px, 0.0, 1.27))

    # 4 & 5. Avatar_Leg_L & Avatar_Leg_R (pivot di pinggul +-0.105, 0, 0.72; sol sepatu tepat di Z=0)
    for side_name, px in [("Avatar_Leg_L", -0.105), ("Avatar_Leg_R", 0.105)]:
        l = MultiMatMeshBuilder(side_name, mat_list)
        l.add_cylinder(0.078, 0.102, 0.58, 8, (0.0, 0.0, -0.29), 3)
        l.add_bevel_box((0.16, 0.235, 0.095), (0.0, -0.03, -0.64), 4, bevel_width=0.02)
        l.add_bevel_box((0.168, 0.245, 0.032), (0.0, -0.03, -0.704), 6, bevel_width=0.005)
        objs[side_name] = l.build_object(col, (px, 0.0, 0.72))

    # 6. Headwear_Hair (Rambut modern stylized mengikuti kontur kepala)
    hr = MultiMatMeshBuilder("Headwear_Hair", mat_list)
    hr.add_sphere(0.212, 10, 8, (0.0, 0.018, 1.635), 1, scale=(1.02, 0.98, 0.84))
    # Poni lembut di atas dahi (z=1.705, y=-0.105 agar menyatu mulus ke kening)
    hr.add_bevel_box((0.26, 0.10, 0.075), (0.0, -0.105, 1.705), 1, bevel_width=0.025, rot_euler=(0.24, 0.0, 0.0))
    hr.add_bevel_box((0.36, 0.12, 0.16), (0.0, 0.105, 1.56), 1, bevel_width=0.03)
    for sx in (-1.0, 1.0):
        hr.add_bevel_box((0.055, 0.11, 0.14), (sx * 0.175, -0.005, 1.61), 1, bevel_width=0.015)
    objs["Headwear_Hair"] = hr.build_object(col, (0.0, 0.0, 0.0))

    # 7. Headwear_Hijab (Hijab Nusantara rapi membingkai wajah + drape bahu)
    hj = MultiMatMeshBuilder("Headwear_Hijab", mat_list)
    hj.add_sphere(0.220, 10, 8, (0.0, 0.042, 1.592), 1, scale=(1.01, 0.94, 1.01))
    hj.add_bevel_box((0.27, 0.085, 0.055), (0.0, -0.102, 1.712), 1, bevel_width=0.02, rot_euler=(0.25, 0.0, 0.0))
    for sx in (-1.0, 1.0):
        hj.add_bevel_box((0.06, 0.105, 0.22), (sx * 0.172, -0.035, 1.565), 1, bevel_width=0.02)
    hj.add_cylinder(0.21, 0.15, 0.15, 10, (0.0, 0.01, 1.365), 1)
    hj.add_bevel_box((0.35, 0.25, 0.10), (0.0, 0.0, 1.31), 1, bevel_width=0.03)
    objs["Headwear_Hijab"] = hj.build_object(col, (0.0, 0.0, 0.0))

    # 8. Headwear_Peci (Potongan rambut samping rapi + Peci/Songkok oval Nusantara)
    pc = MultiMatMeshBuilder("Headwear_Peci", mat_list)
    pc.add_sphere(0.204, 10, 6, (0.0, 0.018, 1.615), 5, scale=(1.0, 0.94, 0.72))
    pc.add_cylinder(0.176, 0.165, 0.125, 12, (0.0, 0.004, 1.735), 1, rot_euler=(-0.05, 0.0, 0.0))
    objs["Headwear_Peci"] = pc.build_object(col, (0.0, 0.0, 0.0))

    return col, objs


def select_only(objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    if objs:
        bpy.context.view_layer.objects.active = objs[0]


def export_avatar_glb(objs):
    out_path = os.path.join(EXP_DIR, "avatar_modular.glb")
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
    print(f"EXPORTED avatar_modular.glb: {size_kb:.1f} KB | ~{tris} tris (poly*2)")
    return size_kb


def spawn_variant_showcase(src_objs, offset_x, headwear_name, palette_override):
    col = bpy.data.collections.new(f"Preview_{headwear_name}")
    bpy.context.scene.collection.children.link(col)

    m_skin = make_mat(f"Mat_{headwear_name}_Skin", palette_override["skin"], 0.75)
    m_hw = make_mat(f"Mat_{headwear_name}_HW", palette_override["headwear"], 0.80)
    m_shirt = make_mat(f"Mat_{headwear_name}_Shirt", palette_override["shirt"], 0.68)
    m_pants = make_mat(f"Mat_{headwear_name}_Pants", palette_override["pants"], 0.78)
    m_shoe = make_mat(f"Mat_{headwear_name}_Shoe", palette_override["shoe"], 0.75)
    m_eye = make_mat(f"Mat_{headwear_name}_Eye", (0.08, 0.09, 0.12, 1.0), 0.35)
    m_acc = make_mat(f"Mat_{headwear_name}_Acc", (0.94, 0.96, 0.98, 1.0), 0.60)
    override_mats = [m_skin, m_hw, m_shirt, m_pants, m_shoe, m_eye, m_acc]

    part_names = [
        "Avatar_Torso",
        "Avatar_Arm_L",
        "Avatar_Arm_R",
        "Avatar_Leg_L",
        "Avatar_Leg_R",
        headwear_name,
    ]
    for pname in part_names:
        src = src_objs[pname]
        me_copy = src.data.copy()
        # PENTING: ganti slot material in-place agar poly.material_index tidak ter-reset ke 0
        for idx, mat in enumerate(override_mats):
            if idx < len(me_copy.materials):
                me_copy.materials[idx] = mat
        obj = bpy.data.objects.new(f"{pname}_{headwear_name}", me_copy)
        obj.location = (src.location.x + offset_x, src.location.y, src.location.z)
        col.objects.link(obj)


def render_3_variants(src_objs):
    scene = bpy.context.scene
    for o in src_objs.values():
        o.hide_render = True

    spawn_variant_showcase(src_objs, -1.25, "Headwear_Hair", {
        "skin": (0.88, 0.67, 0.54, 1.0),
        "headwear": (0.12, 0.13, 0.16, 1.0),
        "shirt": (0.06, 0.62, 0.47, 1.0),
        "pants": (0.20, 0.25, 0.33, 1.0),
        "shoe": (0.07, 0.09, 0.13, 1.0),
    })
    spawn_variant_showcase(src_objs, 0.0, "Headwear_Hijab", {
        "skin": (0.91, 0.72, 0.60, 1.0),
        "headwear": (0.95, 0.93, 0.88, 1.0),
        "shirt": (0.88, 0.16, 0.32, 1.0),
        "pants": (0.15, 0.20, 0.28, 1.0),
        "shoe": (0.24, 0.14, 0.08, 1.0),
    })
    spawn_variant_showcase(src_objs, 1.25, "Headwear_Peci", {
        "skin": (0.78, 0.54, 0.39, 1.0),
        "headwear": (0.08, 0.09, 0.11, 1.0),
        "shirt": (0.92, 0.94, 0.97, 1.0),
        "pants": (0.16, 0.20, 0.27, 1.0),
        "shoe": (0.07, 0.09, 0.13, 1.0),
    })

    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = 32
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"

    world = bpy.data.worlds.new("Avatar_Studio_World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.72, 0.82, 0.90, 1.0)
        bg.inputs["Strength"].default_value = 0.9

    sun_d = bpy.data.lights.new("Avatar_Sun", type="SUN")
    sun_d.energy = 2.8
    sun_d.color = (1.0, 0.96, 0.90)
    sun = bpy.data.objects.new("Avatar_Sun", sun_d)
    sun.rotation_euler = (math.radians(42), math.radians(15), math.radians(-28))
    scene.collection.objects.link(sun)

    fill_d = bpy.data.lights.new("Avatar_Fill", type="SUN")
    fill_d.energy = 1.0
    fill_d.color = (0.80, 0.90, 1.0)
    fill = bpy.data.objects.new("Avatar_Fill", fill_d)
    fill.rotation_euler = (math.radians(65), 0, math.radians(145))
    scene.collection.objects.link(fill)

    bpy.ops.mesh.primitive_plane_add(size=18, location=(0, 0, -0.002))
    ground = bpy.context.active_object
    g_mat = make_mat("MAT_Avatar_Studio_Ground", (0.45, 0.56, 0.48, 1.0), roughness=0.92)
    ground.data.materials.append(g_mat)

    cam_d = bpy.data.cameras.new("Avatar_Cam")
    cam_d.lens = 45
    cam = bpy.data.objects.new("Avatar_Cam", cam_d)
    scene.collection.objects.link(cam)
    scene.camera = cam

    cam.location = Vector((0.35, -4.9, 1.25))
    direction = Vector((0.0, 0.0, 0.92)) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    scene.render.filepath = os.path.join(REN_DIR, "07_Avatar_Modular_3Variants.png")
    bpy.ops.render.render(write_still=True)


def main():
    reset_scene()
    mats = create_avatar_materials()
    _, objs = build_modular_avatar(mats)

    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    export_avatar_glb(list(objs.values()))
    render_3_variants(objs)
    print("AVATAR_DONE")


if __name__ == "__main__":
    main()
