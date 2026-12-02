"""Builder & Draco .glb exporter untuk aset tambahan Kota Distrik 1 NusaLife:
1. warung_kafe.glb -> Foodcourt_Nusantara (Pendopo terbuka & 3 tenant kuliner)
2. parking_and_vehicles.glb -> Parking_Lot_Eco, Road_Parking_Bay, Car_Eco_*, Scooter_Eco
3. traffic_and_signs.glb -> Traffic_Light_Pole (3 material lensa animasi), Street_Sign_Post

Jalankan headless:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python build_city_additions.py
"""

import math
import os
import sys
import bpy
from mathutils import Vector

BASE_DIR = "/Users/syamban/Documents/games/nusalife/assets-blender"
EXP_DIR = os.path.join(BASE_DIR, "exports")
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from simulate_district1_masterplan import (
    build_car_mesh,
    build_foodcourt_mesh,
    build_parking_lot_mesh,
    build_road_parking_bay_mesh,
    build_scooter_mesh,
    build_street_sign_post_mesh,
    build_traffic_light_pole_mesh,
    create_sim_palette,
    make_mat,
)


def create_export_palette():
    pal = create_sim_palette()
    # Pastikan material glow memakai prefiks MAT_NusaLife_Glow agar otomatis ikut siklus siang-malam
    pal["glow_warm"] = make_mat(
        "MAT_NusaLife_Glow",
        (1.0, 0.86, 0.52, 1.0),
        0.25,
        emission=(1.0, 0.80, 0.38, 1.0),
        emission_strength=1.5,
    )
    pal["glow_food"] = make_mat(
        "MAT_NusaLife_Glow_Warm",
        (0.98, 0.78, 0.32, 1.0),
        0.30,
        emission=(0.98, 0.72, 0.22, 1.0),
        emission_strength=1.4,
    )
    return pal


def export_glb(objs, filename):
    os.makedirs(EXP_DIR, exist_ok=True)
    out_path = os.path.join(EXP_DIR, filename)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    if objs:
        bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    size_kb = os.path.getsize(out_path) / 1024.0
    tris = sum(len(o.data.polygons) * 2 for o in objs if o.type == "MESH")
    print(f"EXPORTED {filename}: {size_kb:.1f} KB | ~{tris} tris")
    return size_kb


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    col = bpy.data.collections.new("City_Additions")
    scene.collection.children.link(col)

    palette = create_export_palette()

    def make_obj(name, mesh, loc=(0.0, 0.0, 0.0)):
        obj = bpy.data.objects.new(name, mesh)
        obj.location = Vector(loc)
        col.objects.link(obj)
        return obj

    # 1. warung_kafe.glb -> Foodcourt_Nusantara (origin 0,0,0 menghadap -Y)
    foodcourt = make_obj("Foodcourt_Nusantara", build_foodcourt_mesh(palette))
    export_glb([foodcourt], "warung_kafe.glb")

    # 2. parking_and_vehicles.glb -> 6 named modular objects
    parking_objs = [
        make_obj("Parking_Lot_Eco", build_parking_lot_mesh(palette), (0.0, 0.0, 0.0)),
        make_obj("Road_Parking_Bay", build_road_parking_bay_mesh(palette), (18.0, 0.0, 0.0)),
        make_obj("Car_Eco_Mint", build_car_mesh(palette, "car_mint", "Car_Eco_Mint"), (24.0, 0.0, 0.0)),
        make_obj("Car_Eco_Amber", build_car_mesh(palette, "car_amber", "Car_Eco_Amber"), (28.0, 0.0, 0.0)),
        make_obj("Car_Eco_Sky", build_car_mesh(palette, "car_sky", "Car_Eco_Sky"), (32.0, 0.0, 0.0)),
        make_obj("Scooter_Eco", build_scooter_mesh(palette), (36.0, 0.0, 0.0)),
    ]
    export_glb(parking_objs, "parking_and_vehicles.glb")

    # 3. traffic_and_signs.glb -> 2 named modular objects
    traffic_objs = [
        make_obj("Traffic_Light_Pole", build_traffic_light_pole_mesh(palette), (0.0, 0.0, 0.0)),
        make_obj("Street_Sign_Post", build_street_sign_post_mesh(palette), (4.0, 0.0, 0.0)),
    ]
    export_glb(traffic_objs, "traffic_and_signs.glb")


if __name__ == "__main__":
    main()
