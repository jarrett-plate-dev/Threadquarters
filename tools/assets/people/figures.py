"""The six simple people that come with the project. Every point of them is worked out here, so they belong to nobody else.

In metres, for somebody of HEIGHT: x to their left, y backwards, z up, arms out to the sides. The bones have the names
that moves.py and poses.py move, and the hands are turned the way packages/web/src/view/people/handful.ts expects.
"""
from dataclasses import dataclass
from math import cos, pi, radians, sin

import bpy
from mathutils import Quaternion, Vector

HEIGHT = 1.77
SHIRT = "Shirt"  # the material the office dyes, see packages/web/src/view/people/wardrobe.ts
UP, DOWN, AHEAD = Vector((0, 0, 1)), Vector((0, 0, -1)), Vector((0, -1, 0))
FINGERS = {  # name -> how far from the middle of the hand, and how long
    "Index": (-0.030, 0.072), "Middle": (-0.010, 0.080), "Ring": (0.010, 0.074), "Pinky": (0.029, 0.058),
}
SHOULDER, ELBOW, WRIST, KNUCKLES = 0.165, 0.435, 0.670, 0.762  # how far to the side
ARM = 1.41  # how high
RELAXED, FIST = (14, 18), (78, 98)  # degrees that the two joints of a finger bend
THUMB_RELAXED, THUMB_FIST = (4, 8), (30, 48)


@dataclass
class Look:
    height: float
    skin: str
    hair: str
    trousers: str
    shoes: str
    build: float = 1.0  # how wide
    shoulders: float = 1.0
    hips: float = 1.0
    has_long_sleeves: bool = True
    hair_from: tuple = (0.80, 0.70, 0.46, 0.16)  # where hair begins at the forehead, temple, ear and neck: 0 is the chin, 1 the crown
    hair_volume: float = 0.016
    extras: tuple = ()

    @property
    def arms_out(self):
        """How much further out the arms begin than on somebody of ordinary build."""
        return SHOULDER * (self.build * self.shoulders - 1)


PEOPLE = {
    "you": Look(1.80, "#c98f6b", "#33221a", "#2b3240", "#e4e0d6", hair_volume=0.022),
    "marcus": Look(1.80, "#6b4430", "#17120f", "#3d4149", "#26221f", build=1.06, hair_from=(0.84, 0.76, 0.52, 0.26), hair_volume=0.007, extras=("beard",)),
    "anna": Look(1.70, "#e2b08f", "#7b3b1f", "#38465c", "#8a4b35", build=0.90, shoulders=0.90, hips=1.05, hair_volume=0.020, extras=("long hair",)),
    "daniel": Look(1.77, "#dba57f", "#a9783f", "#3f4d66", "#54402f", has_long_sleeves=False, hair_volume=0.024, extras=("glasses",)),
    "grace": Look(1.68, "#b97f58", "#15110f", "#23252b", "#d8d2c4", build=0.90, shoulders=0.90, hips=1.05, hair_volume=0.012, extras=("bun",)),
    "victor": Look(1.82, "#d9a488", "#a3a3a0", "#26282e", "#1b1a1a", build=1.08, hair_from=(0.90, 0.80, 0.52, 0.16), hair_volume=0.010, extras=("tie", "moustache")),
}


def load_person(name):
    """A person in a T-pose, life size, as (armature, body)."""
    look = PEOPLE[name]
    armature = build_skeleton(look.arms_out)
    body = Tailor(look).finish(armature)
    armature.scale = body.scale = (look.height / HEIGHT,) * 3
    for thing in (armature, body):
        bpy.ops.object.select_all(action="DESELECT")
        thing.select_set(True)
        bpy.context.view_layer.objects.active = thing
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    armature.name, body.name = "Person", "Body"
    body.parent = armature
    body.modifiers.new("Armature", "ARMATURE").object = armature
    return armature, body


def hands(armature):
    """An open hand and a fist, as finger bone -> its turn."""
    def bent(fingers, thumb):
        return {b.name: Quaternion((1, 0, 0), radians((thumb if "Thumb" in b.name else fingers)[int(b.name[-1]) - 1]))
                for b in armature.data.bones if "Hand" in b.name and b.name[-1].isdigit()}

    return bent(RELAXED, THUMB_RELAXED), bent(FIST, THUMB_FIST)


# ---------------------------------------------------------------------------------------- bones

def skeleton(arms_out=0.0):
    """name -> (parent, begins, ends, which way its z axis looks). Only the left side; the right one is its mirror image."""
    bones = {
        "Hips": (None, (0, 0, 0.950), (0, 0, 1.050), AHEAD),
        "Spine": ("Hips", (0, 0, 1.050), (0, 0, 1.180), AHEAD),
        "Spine1": ("Spine", (0, 0, 1.180), (0, 0, 1.320), AHEAD),
        "Spine2": ("Spine1", (0, 0, 1.320), (0, 0, 1.470), AHEAD),
        "Neck": ("Spine2", (0, 0, 1.470), (0, -0.005, 1.550), AHEAD),
        "Head": ("Neck", (0, -0.005, 1.550), (0, -0.005, HEIGHT), AHEAD),
        "LeftShoulder": ("Spine2", (0.050, 0, 1.430), (SHOULDER, 0, ARM), DOWN),
        "LeftArm": ("LeftShoulder", (SHOULDER, 0, ARM), (ELBOW, 0, ARM), DOWN),
        "LeftForeArm": ("LeftArm", (ELBOW, 0, ARM), (WRIST, 0, ARM), DOWN),
        "LeftHand": ("LeftForeArm", (WRIST, 0, ARM), (KNUCKLES, 0, ARM), DOWN),
        "LeftUpLeg": ("Hips", (0.090, 0, 0.920), (0.098, 0, 0.500), AHEAD),
        "LeftLeg": ("LeftUpLeg", (0.098, 0, 0.500), (0.104, 0.012, 0.090), AHEAD),
        "LeftFoot": ("LeftLeg", (0.104, 0.012, 0.090), (0.110, -0.115, 0.030), UP),
        "LeftToeBase": ("LeftFoot", (0.110, -0.115, 0.030), (0.112, -0.190, 0.028), UP),
        "LeftHandThumb1": ("LeftHand", (0.692, -0.030, ARM - 0.006), (0.724, -0.058, ARM - 0.016), Vector((0.4, 0.5, -0.8))),
        "LeftHandThumb2": ("LeftHandThumb1", (0.724, -0.058, ARM - 0.016), (0.756, -0.074, ARM - 0.022), Vector((0.4, 0.5, -0.8))),
    }
    for finger, (aside, length) in FINGERS.items():
        middle, tip = KNUCKLES + length * 0.5, KNUCKLES + length
        bones[f"LeftHand{finger}1"] = ("LeftHand", (KNUCKLES, aside, ARM), (middle, aside, ARM), DOWN)
        bones[f"LeftHand{finger}2"] = (f"LeftHand{finger}1", (middle, aside, ARM), (tip, aside, ARM), DOWN)

    def out(point):
        return (point[0] + arms_out, *point[1:]) if point[0] >= SHOULDER else point

    return {name: (parent, out(begins), out(ends), looks) for name, (parent, begins, ends, looks) in bones.items()}


def mirrored(point):
    return Vector((-point[0], point[1], point[2]))


def build_skeleton(arms_out):
    armature = bpy.data.objects.new("Person", bpy.data.armatures.new("Person"))
    bpy.context.scene.collection.objects.link(armature)
    bpy.context.view_layer.objects.active = armature
    bpy.ops.object.mode_set(mode="EDIT")

    def add(name, parent, begins, ends, looks):
        bone = armature.data.edit_bones.new(name)
        bone.head, bone.tail = begins, ends
        bone.align_roll(looks)
        bone.parent = armature.data.edit_bones[parent] if parent else None

    bones = skeleton(arms_out)
    for name, (parent, begins, ends, looks) in bones.items():
        add(name, parent, begins, ends, looks)
    for name, (parent, begins, ends, looks) in bones.items():
        if name.startswith("Left"):
            add(name.replace("Left", "Right"), parent.replace("Left", "Right"), mirrored(begins), mirrored(ends), mirrored(looks))
    bpy.ops.object.mode_set(mode="OBJECT")
    return armature


# ---------------------------------------------------------------------------------------- bodies

def smooth(low, high, x):
    s = max(0.0, min(1.0, (x - low) / (high - low)))
    return s * s * (3 - 2 * s)


def between(points, x):
    """A smooth line through [(x, y), ...], where y is a number or a tuple of them."""
    if x <= points[0][0]:
        return points[0][1]
    for (a, before), (b, after) in zip(points, points[1:]):
        if x <= b:
            s = smooth(a, b, x) * 0.5 + (x - a) / (b - a) * 0.5
            return tuple(p + (q - p) * s for p, q in zip(before, after)) if isinstance(before, tuple) else before + (after - before) * s
    return points[-1][1]


def blend(*joints):
    """Who moves a point at x: [(bone, None), (next bone, (from, until)), ...], where one takes over from the other."""
    def weights(x):
        out = {}
        for bone, taking_over in joints:
            share = smooth(*taking_over, x) if taking_over else 1.0
            out = {name: w * (1 - share) for name, w in out.items()}
            out[bone] = share
        return {name: w for name, w in out.items() if w > 0.001}
    return weights


@dataclass
class Ring:
    """An oval round `at`: `wide` and `deep` are its half axes. Above 2, `square` makes it a rounded rectangle."""
    at: Vector
    wide: Vector
    deep: Vector
    weights: dict
    square: float = 2.0

    def points(self, corners):
        for i in range(corners):
            a = 2 * pi * i / corners
            c, s = cos(a), sin(a)
            yield self.at + self.wide * (abs(c) ** (2 / self.square) * (1 if c >= 0 else -1)) + self.deep * (abs(s) ** (2 / self.square) * (1 if s >= 0 else -1))


def domed(rings, first=0.6, last=0.6):
    """The same tube with round ends. How round: 0 is cut off flat, 1 is half a ball."""
    def dome(ring, out, how):
        size = min(ring.wide.length, ring.deep.length) * how
        for angle in (35, 65, 85):
            c, s = cos(radians(angle)), sin(radians(angle))
            yield Ring(ring.at + out * (size * s), ring.wide * c, ring.deep * c, ring.weights, ring.square)

    before = dome(rings[0], (rings[0].at - rings[1].at).normalized(), first) if first else ()
    after = dome(rings[-1], (rings[-1].at - rings[-2].at).normalized(), last) if last else ()
    return [*reversed(list(before)), *rings, *after]


class Tailor:
    """Puts one body together, piece by piece."""

    def __init__(self, look):
        self.look = look
        self.points, self.faces, self.paints, self.weights, self.colors = [], [], [], [], {}
        self._torso()
        self._head()
        for side in ("Left", "Right"):
            self._arm(side)
            self._hand(side)
            self._leg(side)
            self._shoe(side)
        for extra in look.extras:
            getattr(self, "_" + extra.replace(" ", "_"))()

    # ------------------------------------------------------------------ how a piece gets in

    def tube(self, rings, color, material=None, corners=14, side="Left", out=0.0):
        """Skin over the rings, moved `out` to the side. The right side gets the mirror image, with its own bones."""
        rings = [Ring(r.at + Vector((out, 0, 0)), r.wide, r.deep, r.weights, r.square) for r in rings]
        if side == "Right":
            rings = [Ring(mirrored(r.at), mirrored(r.wide), mirrored(r.deep), {n.replace("Left", "Right"): w for n, w in r.weights.items()}, r.square) for r in rings]
        self.skin([(list(ring.points(corners)), ring.weights) for ring in rings], color, material)

    def skin(self, rows, color, material=None):
        """rows: [(points round, who moves them), ...], every row with as many points."""
        first, corners = len(self.points), len(rows[0][0])
        paint = self._paint(material or color, color)
        for points, weights in rows:
            self.points += points
            self.weights += [weights] * corners
        middles = []
        for points, weights in (rows[0], rows[-1]):
            middles.append(len(self.points))
            self.points.append(sum(points, Vector()) / corners)
            self.weights.append(weights)
        for row in range(len(rows) - 1):
            for i in range(corners):
                j = (i + 1) % corners
                self._face([first + row * corners + i, first + row * corners + j, first + (row + 1) * corners + j, first + (row + 1) * corners + i], paint)
        last = first + (len(rows) - 1) * corners
        for i in range(corners):
            j = (i + 1) % corners
            self._face([middles[0], first + j, first + i], paint)
            self._face([middles[1], last + i, last + j], paint)

    def ball(self, at, size, color, weights, corners=10):
        x, y, z = size
        rings = [Ring(Vector(at) + Vector((0, 0, z * sin(radians(a)))), Vector((x * cos(radians(a)), 0, 0)), Vector((0, y * cos(radians(a)), 0)), weights) for a in range(-80, 81, 20)]
        self.tube(rings, color, corners=corners)

    def _face(self, corners, paint):
        self.faces.append(corners)
        self.paints.append(paint)

    def _paint(self, name, color):
        self.colors.setdefault(name, color)
        return list(self.colors).index(name)

    # ------------------------------------------------------------------ the pieces

    def _torso(self):
        look = self.look
        trunk = blend(("Hips", None), ("Spine", (1.00, 1.10)), ("Spine1", (1.13, 1.23)), ("Spine2", (1.27, 1.37)), ("Neck", (1.462, 1.49)))
        shirt = [(0.875, (0.170, 0.118)), (0.95, (0.163, 0.115)), (1.07, (0.150, 0.108)), (1.20, (0.162, 0.116)), (1.31, (0.178, 0.120)),
                 (1.385, (0.184, 0.112)), (1.425, (0.176, 0.098)), (1.455, (0.140, 0.084)), (1.480, (0.074, 0.067)), (1.500, (0.064, 0.062))]
        rings = []
        for i in range(24):
            z = 0.875 + (1.500 - 0.875) * i / 23
            wide, deep = between(shirt, z)
            broad = look.build * (look.hips + (look.shoulders - look.hips) * smooth(1.0, 1.25, z))
            if z > 1.44:
                broad = 1.0 + (broad - 1.0) * (1 - smooth(1.44, 1.48, z))
            rings.append(Ring(Vector((0, 0, z)), Vector((wide * broad, 0, 0)), Vector((0, deep * look.build, 0)), trunk(z), 2.5 if z < 1.42 else 2.0))
        self.tube(domed(rings, first=0, last=0), look.skin, SHIRT, corners=24)

        seat = [(0.845, (0.120, 0.098)), (0.90, (0.158, 0.112)), (0.98, (0.152, 0.106))]
        rings = [Ring(Vector((0, 0, z)), Vector((between(seat, z)[0] * look.build * look.hips, 0, 0)), Vector((0, between(seat, z)[1] * look.build, 0)), {"Hips": 1.0}, 2.4)
                 for z in (0.845, 0.87, 0.90, 0.94, 0.98)]
        self.tube(domed(rings, first=0.4, last=0), look.trousers, corners=20)
        neck = [Ring(Vector((0, 0.004, z)), Vector((0.052, 0, 0)), Vector((0, 0.054, 0)), blend(("Spine2", None), ("Neck", (1.45, 1.50)), ("Head", (1.53, 1.58)))(z))
                for z in (1.44, 1.47, 1.50, 1.53, 1.56, 1.60)]
        self.tube(neck, look.skin, corners=14)

    def _limb(self, along, weights, lay, corners=14, **ends):
        """along: [(how far, radius), ...]. lay(far, radius) puts a ring there."""
        begin, end = along[0][0], along[-1][0]
        steps = max(8, round(abs(end - begin) / 0.026))
        rings = []
        for i in range(steps + 1):
            far = begin + (end - begin) * i / steps
            radius = between(along, far) if begin < end else between([(-a, r) for a, r in along], -far)
            rings.append(lay(far, radius, weights(far)))
        return domed(rings, **ends)

    def _arm(self, side):
        build, place = self.look.build, dict(side=side, out=self.look.arms_out)
        weights = blend(("LeftArm", None), ("LeftForeArm", (ELBOW - 0.04, ELBOW + 0.04)), ("LeftHand", (WRIST - 0.015, WRIST + 0.01)))
        size = [(SHOULDER - 0.004, 0.056), (0.22, 0.057), (0.34, 0.051), (ELBOW, 0.045), (0.51, 0.045), (0.62, 0.036), (0.68, 0.029)]
        lay = lambda x, r, w: Ring(Vector((x, 0, ARM)), Vector((0, r * build, 0)), Vector((0, 0, r * build)), w)
        ends = 0.648 if self.look.has_long_sleeves else 0.355
        cloth = [(x, r + 0.006 + 0.008 * smooth(0.2, ends, x)) for x, r in size if x < ends - 0.02]
        cloth.append((ends, between(size, ends) + 0.013))
        self.tube(self._limb(cloth, weights, lay, first=0.8, last=0.15), self.look.skin, SHIRT, **place)
        bare = [(x, r) for x, r in size if x > ends - 0.06]
        self.tube(self._limb(bare, weights, lay, first=0, last=0), self.look.skin, **place)

    def _hand(self, side):
        palm = [(0.660, (0.026, 0.021)), (0.690, (0.036, 0.019)), (0.735, (0.043, 0.017)), (0.768, (0.040, 0.014))]
        weights, place = {"LeftHand": 1.0}, dict(side=side, out=self.look.arms_out)
        rings = [Ring(Vector((x, 0, ARM)), Vector((0, between(palm, x)[0], 0)), Vector((0, 0, between(palm, x)[1])), weights, 2.8) for x in (0.660, 0.680, 0.700, 0.720, 0.740, 0.760, 0.768)]
        self.tube(domed(rings, 0.4, 0.4), self.look.skin, corners=12, **place)
        for finger, (aside, length) in FINGERS.items():
            one, two = f"LeftHand{finger}1", f"LeftHand{finger}2"
            middle = KNUCKLES + length * 0.5
            bends = blend(("LeftHand", None), (one, (KNUCKLES - 0.008, KNUCKLES + 0.006)), (two, (middle - 0.007, middle + 0.007)))
            rings = [Ring(Vector((x, aside, ARM)), Vector((0, 0.0094, 0)), Vector((0, 0, 0.0092)), bends(x))
                     for x in (KNUCKLES - 0.012, KNUCKLES, KNUCKLES + 0.012, middle - 0.007, middle, middle + 0.007, KNUCKLES + length - 0.009)]
            self.tube(domed(rings, 0.5, 0.9), self.look.skin, corners=8, **place)
        bones = skeleton()
        a, b, c = (Vector(p) for p in (bones["LeftHandThumb1"][1], bones["LeftHandThumb1"][2], bones["LeftHandThumb2"][2]))
        across = Vector((0.5, 0.8, 0.0)).normalized()
        flat = (b - a).cross(across).normalized()
        path = [(a - (b - a) * 0.4, {"LeftHand": 1.0}, 0.013), (a, {"LeftHand": 0.5, "LeftHandThumb1": 0.5}, 0.0135), (a.lerp(b, 0.7), {"LeftHandThumb1": 1.0}, 0.012),
                (b, {"LeftHandThumb1": 0.5, "LeftHandThumb2": 0.5}, 0.0115), (b.lerp(c, 0.7), {"LeftHandThumb2": 1.0}, 0.0105)]
        self.tube(domed([Ring(at, across * r, flat * r, w) for at, w, r in path], 0.5, 0.9), self.look.skin, corners=8, **place)

    def _leg(self, side):
        look = self.look
        weights = blend(("LeftUpLeg", None), ("LeftLeg", (-0.555, -0.445)), ("LeftFoot", (-0.105, -0.070)))
        size = [(-0.905, 0.088), (-0.78, 0.082), (-0.62, 0.068), (-0.50, 0.060), (-0.38, 0.059), (-0.20, 0.051), (-0.085, 0.050)]
        lay = lambda x, r, w: Ring(Vector((0.090 * look.hips + 0.014 * smooth(-0.9, -0.09, x), 0.012 * smooth(-0.5, -0.09, x), -x)), Vector((r * look.build, 0, 0)), Vector((0, r * look.build, 0)), w)
        self.tube(self._limb(size, weights, lay, first=0.9, last=0), look.trousers, side=side)

    def _shoe(self, side):
        sole = [(0.062, (0.026, 0.030)), (0.045, (0.036, 0.044)), (0.0, (0.039, 0.050)), (-0.06, (0.044, 0.040)), (-0.115, (0.049, 0.031)), (-0.165, (0.044, 0.026)), (-0.192, (0.030, 0.020))]
        bends = blend(("LeftFoot", None), ("LeftToeBase", (0.095, 0.135)))
        rings = []
        for i in range(15):
            y = 0.062 - (0.062 + 0.192) * i / 14
            wide, high = between([(-a, size) for a, size in sole], -y)
            rings.append(Ring(Vector((0.108 + 0.004 * smooth(0, 0.15, -y), y, high)), Vector((wide, 0, 0)), Vector((0, 0, high)), bends(-y), 3.0))
        self.tube(domed(rings, 0.4, 0.5), self.look.shoes, corners=14, side=side)

    # ------------------------------------------------------------------ the head

    CHIN, TALL = 1.548, HEIGHT - 1.548
    HEAD = [  # how high -> half as wide, as far ahead, as far back
        (0.00, (0.030, 0.084, 0.020)), (0.07, (0.047, 0.094, 0.044)), (0.18, (0.062, 0.098, 0.068)), (0.34, (0.071, 0.099, 0.086)), (0.50, (0.076, 0.098, 0.098)),
        (0.66, (0.078, 0.097, 0.102)), (0.80, (0.073, 0.087, 0.094)), (0.90, (0.059, 0.068, 0.075)), (0.97, (0.036, 0.040, 0.046)), (1.00, (0.012, 0.014, 0.016)),
    ]

    def _around(self, high, thick, corners=28):
        """Points round the head at that height. thick(angle) puts some outside it, or hides them inside. 0 degrees is the face."""
        wide, ahead, back = between(self.HEAD, high)
        out = []
        for i in range(corners):
            a = 360 * i / corners
            x, y = sin(radians(a)), -cos(radians(a))
            more = thick(min(a, 360 - a))
            out.append(Vector((x * (wide + more), y * ((ahead if y < 0 else back) + more), self.CHIN + self.TALL * high)))
        return out

    def _over_the_head(self, is_there, thickness, color, low=0.0, rows=22, lift=0.0):
        """Something that lies on the head like a cap, wherever is_there(angle, height) says so."""
        weights = {"Head": 1.0}
        skin = []
        for row in range(rows):
            high = low + (1.0 - low) * row / (rows - 1)
            points = self._around(high, lambda a: -0.012 + (thickness + 0.012) * is_there(a, high))
            for point in points:
                point.z += lift * smooth(0.6, 1.0, high)
            skin.append((points, weights))
        self.skin(skin, color)

    def _head(self):
        look = self.look
        weights = {"Head": 1.0}
        self.skin([(self._around(row / 17, lambda a: 0.0), weights) for row in range(18)], look.skin)
        line = [(0, look.hair_from[0]), (55, look.hair_from[1]), (95, look.hair_from[2]), (135, look.hair_from[3]), (180, look.hair_from[3])]
        self._over_the_head(lambda a, high: smooth(-0.015, 0.035, high - between(line, a)), look.hair_volume, look.hair, low=0.05, lift=look.hair_volume * 0.9)
        self.ball((0, -0.104, self.CHIN + self.TALL * 0.40), (0.013, 0.017, 0.019), look.skin, weights, corners=8)
        for out in (-1, 1):
            self.ball((0.076 * out, 0.006, self.CHIN + self.TALL * 0.45), (0.010, 0.017, 0.026), look.skin, weights, corners=8)
            self.ball((0.030 * out, -0.089, self.CHIN + self.TALL * 0.535), (0.0088, 0.0060, 0.0110), "#1d1815", weights, corners=8)
            self._bar((0.016 * out, -0.0945, 0.652), (0.046 * out, -0.0835, 0.640), 0.0038, look.hair)
            self._bar((0, -0.0955, 0.205), (0.021 * out, -0.0935, 0.226), 0.0032, "#8d4a3f")

    def _bar(self, begin, end, thick, color, weights=None):
        """A small rod on the face. Heights are those of the head, 0 to 1."""
        a, b = (Vector((x, y, self.CHIN + self.TALL * high)) for x, y, high in (begin, end))
        flat = (b - a).cross(UP).normalized()
        self.tube(domed([Ring(a.lerp(b, s), UP * thick, flat * thick, weights or {"Head": 1.0}) for s in (0, 0.5, 1)], 0.8, 0.8), color, corners=6)

    # ------------------------------------------------------------------ what makes them themselves

    def _beard(self):
        def is_there(a, high):
            return smooth(112, 96, a) * smooth(0.40 if a > 45 else 0.27, 0.34 if a > 45 else 0.225, high)
        rows = [(self._around(0.52 * row / 12, lambda a: -0.010 + 0.018 * is_there(a, 0.52 * row / 12)), {"Head": 1.0}) for row in range(13)]
        self.skin(rows, self.look.hair)
        self._moustache()

    def _moustache(self):
        for out in (-1, 1):
            self._bar((0.003 * out, -0.1005, 0.283), (0.026 * out, -0.0935, 0.250), 0.0062, self.look.hair)

    def _long_hair(self):
        weights = blend(("Spine2", None), ("Neck", (1.40, 1.48)), ("Head", (1.50, 1.58)))
        shape = [(1.375, (0.050, 0.016, 0.100)), (1.45, (0.074, 0.028, 0.092)), (1.54, (0.086, 0.044, 0.072)), (1.62, (0.088, 0.060, 0.050)), (1.68, (0.080, 0.060, 0.040))]
        rings = [Ring(Vector((0, between(shape, z)[2], z)), Vector((between(shape, z)[0], 0, 0)), Vector((0, between(shape, z)[1], 0)), weights(z)) for z in (1.375 + 0.0277 * i for i in range(12))]
        self.tube(domed(rings, 0.8, 0.5), self.look.hair, corners=18)

    def _bun(self):
        self.ball((0, 0.098, self.CHIN + self.TALL * 0.86), (0.043, 0.040, 0.041), self.look.hair, {"Head": 1.0}, corners=12)

    def _glasses(self):
        frame, high, ahead = "#22201f", self.CHIN + self.TALL * 0.535, -0.106
        for out in (-1, 1):
            rim = [Vector((0.031 * out + 0.020 * cos(a), ahead + 0.0035 * abs(cos(a)), high + 0.018 * sin(a))) for a in (2 * pi * i / 12 for i in range(12))]
            for a, b in zip(rim, rim[1:] + rim[:1]):
                self._rod(a, b, 0.0024, frame)
            self._rod(Vector((0.051 * out, ahead + 0.004, high)), Vector((0.081 * out, 0.0, high + 0.004)), 0.0024, frame)
        self._rod(Vector((-0.011, ahead, high)), Vector((0.011, ahead, high)), 0.0024, frame)

    def _rod(self, a, b, thick, color):
        along = (b - a).normalized()
        wide = along.cross(UP if abs(along.z) < 0.9 else AHEAD).normalized()
        self.tube([Ring(a, wide * thick, along.cross(wide) * thick, {"Head": 1.0}), Ring(b, wide * thick, along.cross(wide) * thick, {"Head": 1.0})], color, corners=5)

    def _tie(self):
        weights = blend(("Hips", None), ("Spine", (1.00, 1.10)), ("Spine1", (1.13, 1.23)), ("Spine2", (1.27, 1.37)))
        front = [(1.02, 0.121), (1.07, 0.118), (1.20, 0.127), (1.31, 0.131), (1.385, 0.122), (1.430, 0.104), (1.465, 0.080)]
        wide = [(1.02, 0.006), (1.06, 0.030), (1.25, 0.026), (1.42, 0.014), (1.445, 0.020), (1.465, 0.018)]
        rings = [Ring(Vector((0, -between(front, z) * self.look.build, z)), Vector((between(wide, z), 0, 0)), Vector((0, 0.006, 0)), weights(z), 3.0) for z in (1.02 + 0.0278 * i for i in range(17))]
        self.tube(domed(rings, 0.3, 0.3), "#5c1f27", corners=10)

    # ------------------------------------------------------------------ into Blender

    def finish(self, armature):
        mesh = bpy.data.meshes.new("Body")
        mesh.from_pydata([tuple(p) for p in self.points], [], self.faces)
        for name, color in self.colors.items():
            mesh.materials.append(paint(name, color))
        for polygon, which in zip(mesh.polygons, self.paints):
            polygon.material_index, polygon.use_smooth = which, True
        body = bpy.data.objects.new("Body", mesh)
        bpy.context.scene.collection.objects.link(body)
        groups = {bone.name: body.vertex_groups.new(name=bone.name) for bone in armature.data.bones}
        for index, weights in enumerate(self.weights):
            for bone, weight in weights.items():
                groups[bone].add([index], weight, "REPLACE")
        bpy.context.view_layer.objects.active = body
        body.select_set(True)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode="OBJECT")
        body.select_set(False)
        return body


def paint(name, color):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    shader = next(n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Roughness"].default_value = 0.85
    rgb = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    linear = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    # The office puts its own colour on a shirt.
    shader.inputs["Base Color"].default_value = (*(linear if name != SHIRT else (0.6, 0.6, 0.6)), 1)
    material.diffuse_color = shader.inputs["Base Color"].default_value
    return material

