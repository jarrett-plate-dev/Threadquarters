"""The pose language of moves.py, for people on a Mixamo skeleton.

A pose says where hands and feet are and how the trunk is bent; elbows and knees follow by themselves.
In cm and degrees, seen from the person: x forward, y to the right, z up.
  hips         the pelvis, measured from the floor under them
  body         how the pelvis is turned (bent forward, turned right, leaning right); everything above follows
  spine, head  the same for the back and the neck, on top
  hl hr fl fr  where the hands and feet are
  toe_l toe_r  how far a foot points down
  fist         0 an open hand, 1 a fist
And where it matters what a hand does:
  palm_l palm_r        how it is turned, like body: (0, 0, 0) lies flat with the fingers ahead. Without it a hand just ends the arm
  fingers_l fingers_r  a fist per finger, the thumb first
"""
from math import atan2, cos, pi, radians, sqrt  # noqa: F401

from mathutils import Matrix, Quaternion, Vector

BASE = dict(hips=(0, 0, 90), body=(0, 0, 0), spine=(2, 0, 0), head=(0, 0, 0), hl=(14, -24, 92), hr=(14, 24, 92),
            fl=(4, -13, 8), fr=(-4, 13, 8), toe_l=0, toe_r=0, fist=0.35)
UPRIGHT = 95.0  # pelvis height in cm of the mannequin these poses were written for
SPINE, NECK = ("Spine", "Spine1", "Spine2"), ("Neck", "Head")
SIDES = {"Left": ("l", -1.0), "Right": ("r", 1.0)}
FINGERS = ("Thumb", "Index", "Middle", "Ring", "Pinky")


def P(base, **new):
    return {**base, **new}


def mirror(p):
    """The same pose the other way round."""
    def flip(v):
        return (v[0], -v[1], v[2])

    out = dict(p, hips=flip(p["hips"]), toe_l=p["toe_r"], toe_r=p["toe_l"])
    out.update(hl=flip(p["hr"]), hr=flip(p["hl"]), fl=flip(p["fr"]), fr=flip(p["fl"]))
    out.update({k: (p[k][0], -p[k][1], -p[k][2]) for k in ("body", "spine", "head")})
    return out


def aloft(base, **new):
    """P() for somebody who is off their feet: hands and feet are said as if they stood upright, and turn along with the body."""
    p = P(base, **new)
    body = turn(p["body"]).to_3x3()
    for limb in ("hl", "hr", "fl", "fr"):
        x, y, z = p[limb]
        there = in_blender(p["hips"]) + body @ in_blender((x, y, z - BASE["hips"][2]))
        p[limb] = (-there.y, -there.x, there.z)
    return p


def curve(keys, t):
    """Smooth through every key, no overshoot (monotone cubic)."""
    if t <= keys[0][0]:
        return keys[0][1]
    if t >= keys[-1][0]:
        return keys[-1][1]
    i = max(k for k in range(len(keys) - 1) if keys[k][0] <= t)

    def slope(k):
        if k <= 0 or k >= len(keys) - 1:
            return 0.0
        h0, h1 = keys[k][0] - keys[k - 1][0], keys[k + 1][0] - keys[k][0]
        d0, d1 = (keys[k][1] - keys[k - 1][1]) / h0, (keys[k + 1][1] - keys[k][1]) / h1
        return 0.0 if d0 * d1 <= 0 else 3 * (h0 + h1) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1)

    (t0, a), (t1, b) = keys[i], keys[i + 1]
    h = t1 - t0
    s = (t - t0) / h
    return ((2 * s ** 3 - 3 * s ** 2 + 1) * a + (s ** 3 - 2 * s ** 2 + s) * slope(i) * h
            + (-2 * s ** 3 + 3 * s ** 2) * b + (s ** 3 - s ** 2) * slope(i + 1) * h)


def at(keys, t):
    """The pose at a moment between the keys [(seconds, pose), ...]."""
    out = {}
    for name, first in keys[0][1].items():
        if isinstance(first, tuple):
            out[name] = tuple(curve([(k, p[name][n]) for k, p in keys], t) for n in range(len(first)))
        else:
            out[name] = curve([(k, p[name]) for k, p in keys], t)
    return out


def in_blender(p):
    """Mixamo people look along -y, with x to their left."""
    return Vector((-p[1], -p[0], p[2]))


def turn(pyr):
    """Bent forward, turned right, leaning right."""
    p, y, r = (radians(v) for v in pyr)
    return Matrix.Rotation(-y, 4, (0, 0, 1)) @ Matrix.Rotation(p, 4, (1, 0, 0)) @ Matrix.Rotation(r, 4, (0, -1, 0))


class Reacher:
    """Works out what every bone of one person does for a pose."""

    def __init__(self, armature, relaxed, fists):
        """relaxed, fists: finger bone -> its turn, from a recording."""
        bones = armature.data.bones
        self.armature, self.relaxed, self.fists = armature, relaxed, fists
        self.order = sorted((b.name for b in bones), key=lambda name: len(bones[name].parent_recursive))
        self.rest = {b.name: b.matrix_local.copy() for b in bones}
        self.up = {b.name: b.parent.name if b.parent else None for b in bones}
        self.step = {b: self.rest[self.up[b]].inverted() @ self.rest[b] if self.up[b] else self.rest[b] for b in self.order}
        self.scale = self.rest["Hips"].translation.z / UPRIGHT  # metres per cm of the pose

    def strike(self, pose, life_size=False):
        """life_size: the cm are real ones, for hands on something that is as far away from short people as from tall ones."""
        for bone, matrix in self._solve(pose, 0.01 if life_size else self.scale).items():
            self.armature.pose.bones[bone].matrix_basis = matrix

    def _solve(self, pose, scale):
        world = {}
        body, back = turn(pose["body"]), turn(pose["body"]).inverted()

        def default(bone):
            return world[self.up[bone]] @ self.step[bone] if self.up[bone] else self.step[bone].copy()

        def rotate(m, r):
            """Round its own joint, seen from the body."""
            h = m.to_translation()
            return Matrix.Translation(h) @ body @ r @ back @ Matrix.Translation(-h) @ m

        def limb(upper, lower, end, target, hint):
            """Two bones that end at the target, bent towards the hint."""
            world[upper] = default(upper)
            world[lower] = default(lower)
            root, joint, tip = (world[upper].to_translation(), world[lower].to_translation(), default(end).to_translation())
            a, b = (joint - root).length, (tip - joint).length
            to = target - root
            reach = min(max(to.length, 0.06), (a + b) * 0.998)
            ahead = to.normalized()
            bend = max(-1.0, min(1.0, (a * a + reach * reach - b * b) / (2 * a * reach)))
            side = (hint - root) - ahead * (hint - root).dot(ahead)
            bent = root + ahead * (a * bend) + side.normalized() * (a * sqrt(1 - bend * bend))

            def aim(m, now, want):
                h = m.to_translation()
                q = (now - h).rotation_difference(want - h).to_matrix().to_4x4()
                return Matrix.Translation(h) @ q @ Matrix.Translation(-h) @ m

            world[upper] = aim(world[upper], joint, bent)
            m = default(lower)
            world[lower] = aim(m, (m @ self.step[end]).to_translation(), root + ahead * reach)
            world[end] = default(end)

        def turn_palm(lower, hand, pyr, out):
            """In the T-pose a palm lies flat with the fingers outwards. Half of the twist is in the forearm, as in a real one."""
            flat = Matrix.Rotation(radians(90 * out), 3, "Z") @ self.rest[hand].to_3x3()
            wanted = turn(pyr).to_3x3() @ flat
            elbow, wrist = world[lower].to_translation(), world[hand].to_translation()
            along = (wrist - elbow).normalized()
            q = (wanted @ world[hand].to_3x3().inverted()).to_quaternion()
            twist = 2 * atan2(Vector((q.x, q.y, q.z)).dot(along), q.w)
            twist = (twist + pi) % (2 * pi) - pi
            world[lower] = Matrix.Translation(elbow) @ Matrix.Rotation(twist / 2, 4, along) @ Matrix.Translation(-elbow) @ world[lower]
            world[hand] = Matrix.Translation(wrist) @ wanted.to_4x4()

        for bone in self.order:
            if bone in world:
                continue
            side = next((s for s in SIDES if bone.startswith(s)), None)
            letter, out = SIDES.get(side, ("", 0.0))
            part = bone[len(side):] if side else bone
            if bone == "Hips":
                m = default(bone)
                world[bone] = Matrix.Translation(in_blender(pose["hips"]) * scale) @ body @ Matrix.Translation(-m.to_translation()) @ m
            elif bone in SPINE:
                world[bone] = rotate(default(bone), turn([v / len(SPINE) for v in pose["spine"]]))
            elif bone in NECK:
                world[bone] = rotate(default(bone), turn([v / len(NECK) for v in pose["head"]]))
            elif part == "Arm":
                hint = default(bone).to_translation() + body.to_3x3() @ in_blender((-0.45, 0.34 * out, -0.48))
                limb(bone, side + "ForeArm", side + "Hand", in_blender(pose["h" + letter]) * scale, hint)
                if "palm_" + letter in pose:
                    turn_palm(side + "ForeArm", side + "Hand", pose["palm_" + letter], out)
            elif part == "UpLeg":
                hint = default(bone).to_translation() + body.to_3x3() @ in_blender((0.8, 0.14 * out, -0.1))
                foot = side + "Foot"
                limb(bone, side + "Leg", foot, in_blender(pose["f" + letter]) * scale, hint)
                toes = turn((pose["toe_" + letter], pose["body"][1] * 0.6, 0))
                world[foot] = Matrix.Translation(world[foot].to_translation()) @ toes @ self.rest[foot].to_3x3().to_4x4()
            elif bone in self.relaxed:
                each = pose.get("fingers_" + letter, (pose["fist"],) * len(FINGERS))
                bent = next((amount for finger, amount in zip(FINGERS, each) if finger in part), pose["fist"])
                q = self.relaxed[bone].slerp(self.fists.get(bone, Quaternion()), max(0.0, bent))
                world[bone] = default(bone) @ q.to_matrix().to_4x4()
            else:
                world[bone] = default(bone)
        return {bone: default(bone).inverted() @ world[bone] for bone in self.order}
