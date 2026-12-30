"""Everything a person can do, and how each clip is made.

The names and the seconds are the contract with packages/web/src/simulation/pose.ts.
"""
import math
import re
from dataclasses import dataclass
from typing import Callable

import bpy
from mathutils import Matrix, Vector

from sources import source

from . import moves, poses
from .reach import Reacher, at
from .stand_ins import STAND_INS

FPS = 30
FEET = ("LeftFoot", "RightFoot", "LeftToeBase", "RightToeBase")
FINGER = re.compile(r"Hand(Thumb|Index|Middle|Ring|Pinky)")
JOIN = 10  # frames over which a recording is led across a cut


@dataclass
class Formula:
    """A function of t from poses.py."""
    pose_at: Callable


@dataclass
class Keyed:
    """Moments from moves.py, with smooth movement between them."""
    keys: list
    seated: bool = False
    at_bench: bool = False  # the hands are on something that is as high for short people as for tall ones, so theirs are real cm


@dataclass
class OnTheDesk:
    """A function of t from moves.py, with the hands on something on the desk, so in real cm."""
    pose_at: Callable


@dataclass
class Recording:
    """A Mixamo download. `first` and `last` cut it, `skip` leaves out what is between two frames."""
    file: str
    first: float
    last: float
    skip: tuple | None = None
    speed: float = 1
    seated: bool = False
    aloft: bool = False  # the feet may leave the floor, as they did in the recording
    turned: bool = False  # recorded facing the other way
    there_and_back: int = 0  # so many frames, slowly there and slowly back, for something that goes on and on

    def frame_at(self, index):
        if self.there_and_back:
            return self.first + (self.last - self.first) * (1 - math.cos(math.tau * index / self.there_and_back)) / 2
        out, back = self.skip or (self.last, self.last)
        frame = self.first + index * self.speed
        return min(frame if frame < out else frame + back - out, self.last)

    def length(self):
        if self.there_and_back:
            return self.there_and_back
        out, back = self.skip or (0, 0)
        return (self.last - self.first - (back - out)) / self.speed


CLIPS = {  # name -> (seconds, how)
    "stand": (6.0, Keyed(moves.WAIT)),
    "walk": (1.0, Formula(poses.walk)),
    "carry": (1.0, Formula(poses.carry)),
    "run": (0.62, Keyed(moves.RUN)),
    "hold": (3.0, Formula(poses.hold)),
    "haul": (1.0, Formula(poses.haul)),
    "tumble": (0.6, Keyed(moves.TUMBLE)),
    "splat": (1.2, Keyed(moves.SPLAT)),
    "sit": (5.0, Formula(poses.sit)),
    "type": (2.0, OnTheDesk(moves.typing)),
    "raise-hand": (2.4, Formula(poses.raise_hand)),
    "lean-back": (4.0, Formula(poses.lean_back)),
    "post": (2.8, Recording("Pointing", 1, 84)),
    "file": (6.0, Recording("Looking Through Files Low", 5, 433, skip=(105, 354))),
    "talk": (2.8, Keyed(moves.TALK)),
    "yell": (3.2, Recording("Yelling Out", 6, 101, seated=True)),
    "drink": (3.4, Keyed(moves.DRINK, seated=True)),
    "stretch": (2.5, Keyed(moves.STRETCH)),
    "stretch-seated": (2.5, Keyed(moves.STRETCH_SEATED, seated=True)),
    "dropkick": (1.5, Keyed(moves.DROPKICK)),
    "kick": (1.0, Keyed(moves.KICK)),
    "hammer": (2.2, Keyed(moves.HAMMER)),
    "dizzy": (2.4, Keyed(moves.DIZZY, seated=True)),
    "report": (3.2, Keyed(moves.REPORT, seated=True)),
    "sleep": (4.0, Keyed(moves.SLEEP, seated=True)),
    "aim": (3.0, Keyed(moves.AIM)),
    "prowl": (1.0, Keyed(moves.PROWL)),
    "shoot": (0.7, Keyed(moves.SHOOT)),
    "glitch": (0.5, Keyed(moves.GLITCH)),
    "glitch-seated": (0.5, Keyed(moves.GLITCH, seated=True)),
    "reboot": (2.6, Keyed(moves.REBOOT, seated=True)),
    # The fights, cut to the blow and sped up. When they land is in simulation/fightMoves.ts.
    "guard": (1.0, Recording("Boxing", 1, 9, there_and_back=30)),
    "one-two": (0.55, Recording("Punch Combo", 19.4, 41, speed=1.3)),
    "body-hook": (0.7, Recording("Hook", 25, 58, speed=1.6)),
    "uppercut": (0.57, Recording("Punch To Elbow Combo", 81, 103, speed=1.3)),
    "elbow": (0.74, Recording("Punch To Elbow Combo", 99.4, 127, speed=1.25)),
    "side-kick": (0.9, Recording("Side Kick", 11.2, 46, speed=1.3)),
    "high-kick": (1.0, Recording("Mma Kick", 10.1, 49, speed=1.3)),
    "roundhouse": (1.15, Recording("Roundhouse Kick", 14.8, 58, speed=1.25)),
    "flip-kick": (1.4, Recording("Flip Kick", 11.8, 58, speed=1.1, aloft=True)),
    "spin-kick": (1.2, Recording("Kicking 2", 35.8, 79, speed=1.2, aloft=True)),
    "rising-uppercut": (1.3, Recording("Surprise Uppercut", 22.6, 64, speed=1.05)),
    "struck": (0.85, Recording("Head Hit", 3.6, 34, speed=1.2)),
    "winded": (1.1, Keyed(moves.WINDED)),
    "reeling": (1.1, Recording("Receiving An Uppercut", 4, 44.5, speed=1.2)),
    "slip": (0.67, Recording("Right Block", 10, 37, speed=1.35)),
    "duck": (0.73, Recording("Dodging", 4.6, 31, speed=1.2)),
    "knocked-out": (1.35, Recording("Knocked Out", 29.5, 77.5, speed=1.2, aloft=True)),
    "flung": (1.45, Recording("Getting Hit Backwards", 11.5, 55, aloft=True)),
    "launched": (1.7, Recording("Surprise Uppercut (1)", 31.6, 85, speed=1.05, aloft=True, turned=True)),
    "victory": (1.35, Keyed(moves.VICTORY)),
    "cheer": (1.6, Keyed(moves.CHEER)),
    "panic": (0.62, Keyed(moves.PANIC)),
    "heave": (1.1, Keyed(moves.HEAVE)),
    "extinguish": (1.6, Keyed(moves.EXTINGUISH)),
    "browse": (4.6, Keyed(moves.BROWSE, at_bench=True)),
    "study": (5.0, OnTheDesk(moves.studying)),
    "forge": (1.2, Keyed(moves.FORGE, at_bench=True)),
    "saw": (1.2, Keyed(moves.SAW, at_bench=True)),
    "weld": (3.0, Keyed(moves.WELD, at_bench=True)),
    "operate": (2.6, Keyed(moves.OPERATE, at_bench=True)),
    "mix": (3.2, Keyed(moves.MIX, at_bench=True)),
    "peer": (4.0, Keyed(moves.PEER, at_bench=True)),
    "sip": (3.6, Keyed(moves.SIP)),
    "lie": (5.0, Formula(moves.lying)),
    "dance": (2.0, Keyed(moves.DANCE)),
    "shuffle": (2.4, Formula(moves.robot)),
    "push-ups": (1.8, Keyed(moves.PUSH_UPS)),
    "salute": (3.0, Keyed(moves.SALUTE)),
    "stroke": (2.0, Keyed(moves.STROKE)),
}


def download(file):
    return source("mixamo", f"{file}.fbx")


def import_fbx(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    armature = next(o for o in new if o.type == "ARMATURE")
    for bone in armature.data.bones:  # "mixamorig4:Hips" -> "Hips"; the number differs per character
        bone.name = re.sub(r"^mixamorig\d*:", "", bone.name)
    return armature, [o for o in new if o.type == "MESH"]


def add_clips(armature, hands=None):
    """Puts every clip on the person, as a track of its own.

    hands: an open one and a fist. Whoever brings their own gets nothing from Mixamo: stand_ins.py takes the place of the recordings.
    """
    writer = ClipWriter(armature, hands or hands_from_mixamo(armature))
    for name, (seconds, how) in CLIPS.items():
        if hands and isinstance(how, Recording):
            how = Keyed(*STAND_INS[name])
        animation = armature.animation_data_create()
        animation.action = bpy.data.actions.new(name)
        writer.write(seconds, how)
        track = animation.nla_tracks.new()
        track.name = name
        track.strips.new(name, 0, animation.action).name = name
        animation.action = None
        track.mute = True
    for track in armature.animation_data.nla_tracks:
        track.mute = False


def hands_from_mixamo(armature):
    return tuple(_fingers_in(file, frame, armature.data.bones) for file, frame in (("Idle", 1), ("Punch Combo", 5)))


def _fingers_in(file, frame, bones):
    source, meshes = import_fbx(download(file))
    bpy.context.scene.frame_set(frame)
    turns = {b.name: b.matrix_basis.to_quaternion() for b in source.pose.bones if FINGER.search(b.name) and b.name in bones}
    for o in [source, *meshes]:
        bpy.data.objects.remove(o)
    return turns


class ClipWriter:
    def __init__(self, armature, hands):
        self.armature = armature
        self.bones = armature.pose.bones
        self.rest = {b.name: b.matrix_local.copy() for b in armature.data.bones}
        for bone in self.bones:
            bone.rotation_mode = "QUATERNION"
        self.reacher = Reacher(armature, *hands)

    def write(self, seconds, how):
        frames = round(seconds * FPS)
        if isinstance(how, Recording):
            return self._write_recording(frames, how)
        for frame in range(0, frames + 1, 2):
            if isinstance(how, Formula):
                self._strike(how.pose_at((frame / frames) % 1.0))
            elif isinstance(how, OnTheDesk):
                self.reacher.strike(how.pose_at((frame / frames) % 1.0), life_size=True)
                self._seat()
            else:
                pose = at(how.keys, frame / FPS)
                if how.at_bench:
                    pose.update({hand: tuple(cm * 0.01 / self.reacher.scale for cm in pose[hand]) for hand in ("hl", "hr")})
                self.reacher.strike(pose)
                if how.seated:
                    self._seat()
            self._key(frame)

    def _write_recording(self, frames, how):
        """Only turns are copied, so body sizes don't matter. Whoever moves people along is the simulation."""
        source, meshes = import_fbx(download(how.file))
        begins = int(source.animation_data.action.frame_range[0]) - 1
        hips_at_rest = (source.matrix_world @ source.data.bones["Hips"].matrix_local).translation.z

        def turns_at(frame):
            bpy.context.scene.frame_set(begins + int(frame), subframe=frame % 1)
            return {b.name: b.matrix_basis.to_quaternion() for b in source.pose.bones if b.name in self.rest}

        assert abs(how.length() - frames) <= 2, f"{how.file}: {how.length():.1f} frames chosen, {frames} asked for"
        for index in range(0, frames + 1, 2 if how.speed > 1 or how.aloft else 3):
            frame = how.frame_at(index)
            turns = turns_at(frame)
            hips_height = (source.matrix_world @ source.pose.bones["Hips"].matrix).translation.z / hips_at_rest
            if how.skip and 0 <= how.skip[0] - frame <= JOIN:
                left = how.skip[0] - frame
                after = turns_at(how.skip[1] - left)
                turns = {name: q.slerp(after[name], 1 - left / JOIN) for name, q in turns.items()}
            self._reset()
            for name, turn in turns.items():
                self.bones[name].rotation_quaternion = turn
            if how.turned:
                self._turn_around()
            if how.seated:
                self._seat()
            elif how.aloft:
                self._lift_hips(hips_height)
            else:
                self._plant_feet()
            self._key(index)
        for o in [source, *meshes]:
            bpy.data.objects.remove(o)

    def _reset(self):
        for bone in self.bones:
            bone.matrix_basis = Matrix.Identity(4)

    def _strike(self, pose):
        self._reset()
        bpy.context.view_layer.update()
        hips = self.bones["Hips"]
        height = pose.hip_height if pose.hip_height is not None else hips.head.z + pose.hip_lift
        hips.matrix = Matrix.Translation((0, 0, height - hips.head.z)) @ hips.matrix
        bpy.context.view_layer.update()
        for bone in self.bones:  # parents come before children
            if bone.name in self.reacher.relaxed:
                bone.rotation_quaternion = self.reacher.relaxed[bone.name]
            for axis, degrees in pose.turns.get(bone.name, ()):
                head = bone.head.copy()
                turn = Matrix.Rotation(math.radians(degrees), 4, Vector(axis))
                bone.matrix = Matrix.Translation(head) @ turn @ Matrix.Translation(-head) @ bone.matrix
                bpy.context.view_layer.update()

    def _seat(self):
        """Keeps the upper body as it is and puts the rest on an office chair."""
        hips, spine = self.bones["Hips"], self.bones["Spine"]
        lean = (self.rest["Hips"] @ hips.matrix_basis).to_quaternion()
        step = (self.rest["Hips"].inverted() @ self.rest["Spine"]).to_quaternion()
        straight = self.rest["Hips"].to_quaternion()
        above = {b.name: b.matrix_basis.to_quaternion() for b in self.bones}
        above["Spine"] = step.inverted() @ straight.inverted() @ lean @ step @ spine.matrix_basis.to_quaternion()
        self._strike(poses.Pose(poses.legs_seated(), poses.SEAT_HIP_HEIGHT))
        for bone in self.bones:
            if bone.name != "Hips" and not re.search(r"Leg|Foot|Toe", bone.name):
                bone.rotation_quaternion = above[bone.name]

    def _plant_feet(self):
        """Downloads without a body don't say how high the hips are, but one foot is always on the floor."""
        bpy.context.view_layer.update()
        gap = min(self.bones[name].head.z - self.rest[name].translation.z for name in FEET)
        hips = self.bones["Hips"]
        hips.matrix = Matrix.Translation((0, 0, -gap)) @ hips.matrix

    def _turn_around(self):
        bpy.context.view_layer.update()
        hips = self.bones["Hips"]
        hips.matrix = Matrix.Translation(hips.head) @ Matrix.Rotation(math.pi, 4, "Z") @ Matrix.Translation(-hips.head) @ hips.matrix

    def _lift_hips(self, height):
        """1 is as high as standing upright."""
        bpy.context.view_layer.update()
        hips = self.bones["Hips"]
        hips.matrix = Matrix.Translation((0, 0, self.rest["Hips"].translation.z * height - hips.head.z)) @ hips.matrix

    def _key(self, frame):
        for bone in self.bones:
            bone.keyframe_insert("rotation_quaternion", frame=frame)
        self.bones["Hips"].keyframe_insert("location", frame=frame)
