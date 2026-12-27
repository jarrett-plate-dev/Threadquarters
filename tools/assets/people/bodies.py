"""Mixamo characters -> small bodies with a shirt that can be dyed."""
import re

import bpy
import numpy as np
from mathutils import Matrix

from .clips import download, import_fbx

PEOPLE = {  # name -> file, height in metres, the object that is their shirt
    "you": ("Remy", 1.80, "Tops"),
    "marcus": ("Ch12_nonPBR", 1.78, None),  # one piece: see one_piece_shirt
    "anna": ("Ch22_nonPBR", 1.72, "Ch22_Shirt"),
    "victor": ("Ch23_nonPBR", 1.80, "Ch23_Suit"),
    "daniel": ("Ch31_nonPBR", 1.77, "Ch31_Sweater"),
    "grace": ("Ch41_nonPBR", 1.70, "Ch41_Coat"),
}
TRIANGLES = 9000
TEXTURE_SIZE = 512
SKIP_MESH = re.compile(r"eyelash", re.I)
SHIRT = "Shirt"  # the material the office dyes, see packages/web/src/view/people/wardrobe.ts
SHIRT_BRIGHTNESS = 0.8


def load_person(name):
    """A person in a T-pose, life size, as (armature, body)."""
    file, height, shirt = PEOPLE[name]
    armature, meshes = import_fbx(download(f"Characters/{file}"))
    armature.animation_data_clear()
    for pose_bone in armature.pose.bones:
        pose_bone.matrix_basis = Matrix.Identity(4)
    for mesh in [m for m in meshes if SKIP_MESH.search(m.name)]:
        meshes.remove(mesh)
        bpy.data.objects.remove(mesh)
    bpy.context.view_layer.update()
    top = max((m.matrix_world @ v.co).z for m in meshes for v in m.data.vertices)
    armature.scale *= height / top
    bpy.context.view_layer.update()

    for mesh in meshes:
        dress(mesh, one_piece_shirt(mesh) if shirt is None else np.full(len(mesh.data.polygons), mesh.name.startswith(shirt)))
    select_only(*meshes)
    if len(meshes) > 1:
        bpy.ops.object.join()
    body = bpy.context.view_layer.objects.active
    if body.data.shape_keys:
        body.shape_key_clear()
    select_only(armature, body)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    simplify(body)
    armature.name, body.name = "Person", "Body"
    return armature, body


def select_only(*objects):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def simplify(body):
    triangles = sum(len(p.vertices) - 2 for p in body.data.polygons)
    select_only(body)
    decimate = body.modifiers.new("decimate", "DECIMATE")
    decimate.ratio = min(1.0, TRIANGLES / triangles)
    while body.modifiers[0] != decimate:
        bpy.ops.object.modifier_move_up(modifier="decimate")
    bpy.ops.object.modifier_apply(modifier="decimate")


# ---------------------------------------------------------------------------------------- clothes

def dress(mesh, is_shirt):
    """Plain materials: only the colour picture, because the rest is invisible from the office camera."""
    images = [base_colour_image(slot.material) for slot in mesh.material_slots]
    for slot, image in zip(mesh.material_slots, images):
        slot.material = plain_material(slot.material.name + "_office", image)
    if not is_shirt.any():
        return
    worn = mesh.data.polygons[int(np.argmax(is_shirt))].material_index
    mesh.data.materials.append(plain_material(SHIRT, undyed(images[worn], mesh, is_shirt)))
    for polygon in mesh.data.polygons:
        if is_shirt[polygon.index]:
            polygon.material_index = len(mesh.data.materials) - 1


def base_colour_image(material):
    for node in material.node_tree.nodes:
        if node.type == "BSDF_PRINCIPLED" and node.inputs["Base Color"].is_linked:
            source = node.inputs["Base Color"].links[0].from_node
            if source.type == "TEX_IMAGE":
                return source.image
    return next((n.image for n in material.node_tree.nodes if n.type == "TEX_IMAGE" and n.image), None)


def plain_material(name, image):
    new = bpy.data.materials.new(name)
    new.use_nodes = True
    shader = next(n for n in new.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Roughness"].default_value = 0.85
    if image:
        image.scale(min(TEXTURE_SIZE, image.size[0]), min(TEXTURE_SIZE, image.size[1]))
        node = new.node_tree.nodes.new("ShaderNodeTexImage")
        node.image = image
        new.node_tree.links.new(shader.inputs["Base Color"], node.outputs["Color"])
    return new


def undyed(image, mesh, is_shirt):
    """The shirt in light grey with its folds, so any colour can go over it."""
    width, height = image.size
    pixels = np.empty(width * height * 4, np.float32)
    image.pixels.foreach_get(pixels)
    pixels = pixels.reshape(height, width, 4)
    brightness = pixels[..., :3] @ np.array([0.2126, 0.7152, 0.0722], np.float32)

    cloth = cloth_in_picture(mesh, is_shirt, width, height)
    usual = max(1 / 255, float(np.median(brightness[cloth])))
    grey = np.clip(SHIRT_BRIGHTNESS * (0.45 + 0.55 * brightness / usual), 0.0, 1.0)
    # Simplifying the body leaves a few faces that reach outside the shirt. There they find plain cloth.
    grey[~cloth] = SHIRT_BRIGHTNESS

    new = bpy.data.images.new(SHIRT, width, height)
    pixels[..., :3] = grey[..., None]
    pixels[..., 3] = 1.0
    new.pixels.foreach_set(pixels.ravel())
    new.pack()
    return new


def cloth_in_picture(mesh, is_shirt, width, height):
    """Which pixels the shirt uses."""
    uv = mesh.data.uv_layers.active.uv
    used = np.zeros((height, width), bool)
    for polygon in mesh.data.polygons:
        if not is_shirt[polygon.index]:
            continue
        corners = np.array([uv[i].vector for i in polygon.loop_indices]) % 1.0 * (width, height)
        for a, b, c in ((corners[0], corners[i], corners[i + 1]) for i in range(1, len(corners) - 1)):
            low, high = np.floor(np.minimum(np.minimum(a, b), c)).astype(int), np.ceil(np.maximum(np.maximum(a, b), c)).astype(int)
            x, y = np.meshgrid(np.arange(low[0], min(high[0] + 1, width)), np.arange(low[1], min(high[1] + 1, height)))

            def side(p, q):
                return (q[0] - p[0]) * (y + 0.5 - p[1]) - (q[1] - p[1]) * (x + 0.5 - p[0])

            sides = np.stack([side(a, b), side(b, c), side(c, a)])
            used[y, x] |= (sides >= 0).all(0) | (sides <= 0).all(0)
    return used


def one_piece_shirt(mesh):
    """Marcus comes as one mesh. His shirt is the big loose piece round the chest."""
    points = np.array([mesh.matrix_world @ v.co for v in mesh.data.vertices])
    piece = loose_pieces(mesh.data)
    shirts = [k for k in np.unique(piece)
              if (piece == k).sum() > 3000 and points[piece == k, 2].min() > 0.95 and points[piece == k, 2].max() < 1.55]
    return np.array([piece[p.vertices[0]] in shirts for p in mesh.data.polygons])


def loose_pieces(data):
    """Per vertex: the lowest vertex index of the piece it belongs to."""
    piece = np.arange(len(data.vertices))
    edges = np.empty(len(data.edges) * 2, np.int64)
    data.edges.foreach_get("vertices", edges)
    edges = edges.reshape(-1, 2)
    while True:
        lower = piece.copy()
        np.minimum.at(lower, edges[:, 0], piece[edges[:, 1]])
        np.minimum.at(lower, edges[:, 1], piece[edges[:, 0]])
        lower = lower[lower]
        if (lower == piece).all():
            return piece
        piece = lower
