"""People as small .glb files, with every clip the office plays. There are two sets, and either will do:

  blender -b --factory-startup --python tools/assets/build_people.py -- simple packages/web/public/people [picture dir] [name ...]
  blender -b --factory-startup --python tools/assets/build_people.py -- mixamo threadquarters-people [picture dir] [name ...]

The simple ones are made here from start to finish, and come with the project. The others are Mixamo characters. Adobe's
terms allow those in a project but not as loose files, so their folder is git-ignored.
With a picture dir it also draws every clip as a strip of moments, <picture dir>/<name>/<clip>.png, to look them over.
Those in docs/moves are Daniel's, one of the simple ones. Names build only those people.
"""
import math
import os
import sys
import tempfile

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from people import bodies, figures  # noqa: E402
from people.bodies import select_only  # noqa: E402
from people.clips import CLIPS, FPS, add_clips  # noqa: E402

MOMENTS = 8
MARGIN = 6  # pixels around a moment
PAPER = (0.957, 0.949, 0.925)  # light, so dark trousers show on a dark page too


def export(armature, body, path):
    select_only(armature, body)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True, export_yup=True,
        export_animation_mode="NLA_TRACKS", export_force_sampling=True, export_frame_step=2,
        export_optimize_animation_size=True, export_image_format="JPEG", export_jpeg_quality=82,
        export_morph=False,
    )


def draw_clips(armature, folder):
    scene = bpy.context.scene
    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    scene.collection.objects.link(camera)
    camera.location, camera.rotation_euler = (2.6, -2.9, 1.9), (math.radians(73), 0, math.radians(41))
    camera.data.lens = 34  # wide enough for a jump
    scene.camera = camera
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.color_type = "TEXTURE" if bpy.data.images else "MATERIAL"
    scene.render.film_transparent = True
    scene.render.resolution_x, scene.render.resolution_y = 240, 440
    tracks = armature.animation_data.nla_tracks
    for name, (seconds, _) in CLIPS.items():
        for track in tracks:
            track.mute = track.name != name
        moments = [draw(scene, round(seconds * FPS * moment / MOMENTS)) for moment in range(MOMENTS)]
        save(side_by_side(moments), f"{folder}/{name}.png")
    for track in tracks:
        track.mute = False
    bpy.data.objects.remove(camera)


def draw(scene, frame):
    """The person at that frame, as rows of (red, green, blue, alpha), the lowest first."""
    scene.frame_set(frame)
    with tempfile.TemporaryDirectory() as folder:
        scene.render.filepath = f"{folder}/moment.png"
        bpy.ops.render.render(write_still=True)
        image = bpy.data.images.load(scene.render.filepath)
        pixels = np.array(image.pixels[:]).reshape(image.size[1], image.size[0], 4)
        bpy.data.images.remove(image)
    return pixels


def side_by_side(moments):
    """On paper, without the empty space around them, and without moving anybody relative to the others."""
    rows, columns = np.nonzero(np.max([moment[..., 3] for moment in moments], axis=0))
    low, left = max(0, rows.min() - MARGIN), max(0, columns.min() - MARGIN)
    strip = np.concatenate([moment[low:rows.max() + MARGIN, left:columns.max() + MARGIN] for moment in moments], axis=1)
    strip[..., :3] = strip[..., :3] * strip[..., 3:] + np.array(PAPER) * (1 - strip[..., 3:])
    strip[..., 3] = 1
    return strip


def save(pixels, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    image = bpy.data.images.new("strip", pixels.shape[1], pixels.shape[0], alpha=True)
    image.pixels = pixels.ravel()
    image.filepath_raw, image.file_format = path, "PNG"
    image.save()
    bpy.data.images.remove(image)


def main():
    kind, out, *rest = sys.argv[sys.argv.index("--") + 1:]
    people = {"simple": figures, "mixamo": bodies}[kind]
    pictures, names = os.path.abspath(rest[0]) if rest and rest[0] else None, rest[1:] or list(people.PEOPLE)  # Blender has its own idea of "here"
    os.makedirs(out, exist_ok=True)
    for name in names:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.scene.render.fps = FPS
        armature, body = people.load_person(name)
        add_clips(armature, people.hands(armature) if people is figures else None)
        if pictures:
            draw_clips(armature, f"{pictures}/{name}")
        path = f"{out}/{name}.glb"
        export(armature, body, path)
        print("BUILT", name, round(os.path.getsize(path) / 1024), "KB")


if __name__ == "__main__":
    main()
