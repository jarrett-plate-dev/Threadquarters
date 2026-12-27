"""Clips worked out by formula, on the Mixamo skeleton.

Every clip is a function of t in [0, 1) that returns a Pose. Rotations are given in the
character's own space (x = their left, -y = the way they face, z = up), so a pose reads the
same whatever each bone's local axes are. clips.py says which clip uses which.
"""
from dataclasses import dataclass, field
from math import cos, pi, sin

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
SEAT_HIP_HEIGHT = 0.56  # metres: hip joint of someone sitting on the 0.47 m office chair


@dataclass
class Pose:
    turns: dict = field(default_factory=dict)  # bone -> [(axis, degrees), ...], applied parents first
    hip_height: float | None = None  # metres; None keeps the standing height
    hip_lift: float = 0.0


def wave(t, cycles=1, phase=0.0):
    return sin(2 * pi * (t * cycles + phase))


def arms_down(forward=0.0, spread=74.0, elbow=-12.0):
    """Both arms from the T-pose to the sides."""
    return {
        "LeftArm": [(Y, spread), (X, -forward)],
        "RightArm": [(Y, -spread), (X, -forward)],
        "LeftForeArm": [(X, elbow)],
        "RightForeArm": [(X, elbow)],
    }


def legs_seated(spread=6.0):
    return {
        "LeftUpLeg": [(X, -86), (Z, spread)],
        "RightUpLeg": [(X, -86), (Z, -spread)],
        "LeftLeg": [(X, 84)],
        "RightLeg": [(X, 84)],
    }


def walk(t):
    swing = wave(t)
    # The knee bends while its leg travels forward, a quarter cycle ahead of the swing.
    knee_left = 6 + 52 * max(0.0, wave(t, phase=0.25)) ** 1.5
    knee_right = 6 + 52 * max(0.0, -wave(t, phase=0.25)) ** 1.5
    return Pose(
        {
            "Spine": [(X, 4), (Z, 4 * swing)],
            "Spine2": [(Z, -8 * swing)],
            "LeftUpLeg": [(X, -26 * swing - 4)],
            "RightUpLeg": [(X, 26 * swing - 4)],
            "LeftLeg": [(X, knee_left)],
            "RightLeg": [(X, knee_right)],
            "LeftFoot": [(X, -8 * swing)],
            "RightFoot": [(X, 8 * swing)],
            "LeftArm": [(Y, 76), (X, 24 * swing)],
            "RightArm": [(Y, -76), (X, -24 * swing)],
            "LeftForeArm": [(X, -24 + 8 * swing)],
            "RightForeArm": [(X, -24 - 8 * swing)],
        },
        hip_lift=0.018 * cos(4 * pi * t) - 0.02,
    )


def carry(t):
    """Walking with something held up in front, the way a note or a sheet of paper is carried."""
    stride = walk(t)
    stride.turns.update({
        "Spine2": [(Z, -3 * wave(t))],
        "LeftArm": [(Y, 74), (X, 16 * wave(t))],
        "RightArm": [(Y, -70), (X, -34)],
        "RightForeArm": [(X, -78), (Z, 16)],
    })
    return stride


def _both_hands(sway):
    """Around something as wide as you are."""
    return {
        "LeftArm": [(Y, 66), (X, -44 + sway)],
        "RightArm": [(Y, -66), (X, -44 - sway)],
        "LeftForeArm": [(X, -38)],
        "RightForeArm": [(X, -38)],
    }


def haul(t):
    """Walking with a piece of furniture."""
    stride = walk(t)
    stride.turns.update({"Spine": [(X, -5)], "Spine2": [(Z, -3 * wave(t))], **_both_hands(2 * wave(t))})
    return stride


def hold(t):
    breath = wave(t)
    return Pose(
        {
            "Spine": [(X, -5 + breath)],
            "LeftUpLeg": [(X, -9), (Z, 6)],
            "RightUpLeg": [(X, -9), (Z, -6)],
            "LeftLeg": [(X, 16)],
            "RightLeg": [(X, 16)],
            "LeftFoot": [(X, -7)],
            "RightFoot": [(X, -7)],
            **_both_hands(breath),
        },
        hip_lift=-0.02,
    )


def sit(t):
    breath = wave(t)
    return Pose(
        {
            **legs_seated(),
            "Spine": [(X, 3 + 0.8 * breath)],
            "Head": [(X, 6 + 1.5 * wave(t, phase=0.2)), (Z, 7 * wave(t, phase=0.6))],
            **arms_down(forward=20, spread=70, elbow=-62),
        },
        SEAT_HIP_HEIGHT,
    )


def raise_hand(t):
    return Pose(
        {
            **legs_seated(),
            "Spine": [(X, -2), (Y, 3)],
            "Head": [(X, -6), (Z, 6 * wave(t))],
            "LeftArm": [(Y, 70), (X, -20)],
            "LeftForeArm": [(X, -62)],
            "RightArm": [(Y, 78), (X, -6)],
            "RightForeArm": [(Y, 9 * wave(t, 2))],
        },
        SEAT_HIP_HEIGHT,
    )


def lean_back(t):
    breath = wave(t)
    return Pose(
        {
            "LeftUpLeg": [(X, -78), (Z, 8)],
            "RightUpLeg": [(X, -78), (Z, -8)],
            "LeftLeg": [(X, 52)],
            "RightLeg": [(X, 56)],
            "Spine": [(X, -13 + breath)],
            "Spine1": [(X, -4)],
            "Head": [(X, 8)],
            "LeftArm": [(Y, -38), (Z, 16)],
            "RightArm": [(Y, 38), (Z, -16)],
            "LeftForeArm": [(Y, -128)],
            "RightForeArm": [(Y, 128)],
        },
        SEAT_HIP_HEIGHT,
    )
