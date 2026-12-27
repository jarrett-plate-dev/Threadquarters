"""Quaternius' "Ultimate House Interior Pack" and "Ultimate Gun Pack" (both CC0) -> one furniture.glb, a named node per piece.

  blender -b --factory-startup --python tools/assets/build_furniture.py -- <out dir>
"""
import os
import sys

import bpy
from mathutils import Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sources import source  # noqa: E402

HOUSE, GUNS = "quaternius-house", "quaternius-guns"
# name in the office -> (file, scale to metres), or a scale for each of across, deep and high. The pack is drawn about twice life size.
PIECES = {
    "couch": ("Couch_Medium1", 0.44),
    "coffee-table": ("Table_RoundSmall", 0.42),
    "rug": ("Carpet_1", 1.1),
    "bookshelf": ("Bookshelf", 0.47),
    "plant-tall": ("Houseplant_6", 1.25),
    "plant-leafy": ("Houseplant_1", 1.1),
    "floor-lamp": ("Light_Floor1", 1.0),
    "desk-lamp": ("Light_Desk", 0.9),
    "fridge": ("Kitchen_Fridge", 0.55),
    "counter": ("Kitchen_2Drawers", 0.56),
    "sideboard": ("Drawer_3", 0.5),
    "bin": ("Trashcan_Small1", 0.55),
    # Mattresses 0.50 high, and 0.44 and 1.46: simulation/pieces.ts puts people on them.
    "bed": ("Bed_Single", (0.505, 0.508, 0.625)),
    "bunk-bed": ("Bed_Bunk", (0.48, 0.5, 0.53)),
}
# The ladder sticks out on one side, so this is the middle of the mattress, in the file's own measures.
BUNK_MIDDLE = (0.06, 0.0, -0.03)
# For whoever has everything already.
TOILET = ("Bathroom_Toilet", (0.376, 0.402, 0.44))
GOLD = (0.95, 0.5, 0.06)
# Your revolver. A bit too big, as in a cartoon.
REVOLVER = ("Revolver_2", 0.23)
# Where your hand holds it, in the file's own measures.
GRIP = (0.01, 0.0, 0.03)
# The pack's metals are nearly black, and this has to show from above at night.
REVOLVER_COLORS = {"Metal": (0.33, 0.35, 0.38), "LightMetal": (0.55, 0.57, 0.6), "Grey": (0.16, 0.17, 0.19), "DarkWood": (0.3, 0.13, 0.06)}


def main():
    out = sys.argv[sys.argv.index("--") + 1]
    os.makedirs(out, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for name, (file, scale) in PIECES.items():
        bring_in(name, source(HOUSE, f"{file}.fbx"), scale, (lambda _: BUNK_MIDDLE) if name == "bunk-bed" else on_the_floor)
    file, scale = TOILET
    for material in bring_in("golden-toilet", source(HOUSE, f"{file}.fbx"), scale, on_the_floor):
        paint(material, GOLD, metallic=0.3, roughness=0.25, glow=0.15)
    file, scale = REVOLVER
    for material in bring_in("revolver", source(GUNS, f"{file}.fbx"), scale, lambda _: GRIP):
        paint(material, REVOLVER_COLORS[material.name.split(".")[0]])
    make_solid()
    path = f"{out}/furniture.glb"
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True, export_animations=False)
    print("BUILT furniture", round(os.path.getsize(path) / 1024), "KB")


def bring_in(name, path, scale, origin_of):
    """Returns the materials that came along."""
    scale = scale if isinstance(scale, tuple) else (scale,) * 3
    before, materials_before = set(bpy.data.objects), set(bpy.data.materials)
    bpy.ops.import_scene.fbx(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == "MESH"]
    empties = [o for o in new if o.type != "MESH"]
    bpy.context.view_layer.update()
    points = [m.matrix_world @ v.co for m in meshes for v in m.data.vertices]
    to_origin = Matrix.Diagonal((*scale, 1)) @ Matrix.Translation([-c for c in origin_of(points)])
    for mesh in meshes:
        mesh.data.transform(to_origin @ mesh.matrix_world)
        mesh.parent = None
        mesh.matrix_world = Matrix.Identity(4)
    bpy.ops.object.select_all(action="DESELECT")
    for mesh in meshes:
        mesh.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    meshes[0].name = name
    for empty in empties:
        bpy.data.objects.remove(empty)
    low, high = bounds(points)
    print("PIECE", name, [round((high[i] - low[i]) * scale[i], 2) for i in range(3)])
    return set(bpy.data.materials) - materials_before


def bounds(points):
    return [min(p[i] for p in points) for i in range(3)], [max(p[i] for p in points) for i in range(3)]


def on_the_floor(points):
    """The middle of the footprint, on the floor."""
    low, high = bounds(points)
    return ((low[0] + high[0]) / 2, (low[1] + high[1]) / 2, low[2])


def paint(material, color, metallic=0.0, roughness=0.4, glow=0.0):
    """Glow is how much of its own colour it gives off. There is nothing around for a metal to mirror."""
    for node in material.node_tree.nodes:
        if node.type == "BSDF_PRINCIPLED":
            node.inputs["Base Color"].default_value = (*color, 1.0)
            node.inputs["Metallic"].default_value = metallic
            node.inputs["Roughness"].default_value = roughness
            node.inputs["Emission Color"].default_value = (*color, 1.0)
            node.inputs["Emission Strength"].default_value = glow


def make_solid():
    """The FBX files say every material is fully transparent."""
    for material in bpy.data.materials:
        if material.node_tree is None:
            continue
        for node in material.node_tree.nodes:
            if node.type == "BSDF_PRINCIPLED":
                node.inputs["Alpha"].default_value = 1.0


main()
