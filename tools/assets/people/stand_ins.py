"""What the Mixamo recordings show, made by hand, for the simple people that come with the project.

Written like moves.py. Each takes as long as the recording it stands in for, see CLIPS in clips.py, and a blow lands at the
moment and the distance that packages/web/src/simulation/fightMoves.ts gives for it.
"""
from math import cos, degrees, radians, sin

from .moves import LAP, READY, STAND
from .reach import BASE, P, aloft

GUARD = P(READY, hl=(40, -10, 143), hr=(25, 13, 141), head=(4, -24, 0))


def spun(pose, right):
    """The whole pose turned to the right, in degrees. More than a full turn is a spin."""
    c, s = cos(radians(right)), sin(radians(right))
    out = {**pose, "body": (pose["body"][0], pose["body"][1] + right, pose["body"][2])}
    for part in ("hips", "hl", "hr", "fl", "fr"):
        x, y, z = pose[part]
        out[part] = (x * c - y * s, x * s + y * c, z)
    return out


def aimed(keys, turned):
    """The simulation turns whoever strikes this far to the left, in radians. So the blow is meant for somebody that far to the right."""
    return [(when, spun(pose, degrees(turned))) for when, pose in keys]


# ---------------------------------------------------------------------------------------- at work

_HOLDS_NOTE = P(STAND, hr=(26, 18, 120), fist=0.3)
_AT_BOARD = P(STAND, hips=(3, 0, 94), body=(3, -8, 0), spine=(-2, -6, 0), head=(-10, 6, 0), hr=(50, 10, 158), fist=0.15)
POST = [
    (0.0, _HOLDS_NOTE), (0.6, _AT_BOARD), (0.8, P(_AT_BOARD, hr=(54, 10, 158))), (1.0, P(_AT_BOARD, hr=(49, 11, 156))), (1.2, P(_AT_BOARD, hr=(54, 12, 150))),
    (1.6, P(_AT_BOARD, hr=(48, 14, 146), head=(-6, -8, 0))), (2.2, P(STAND, hr=(22, 24, 108), head=(-4, 8, 0))), (2.8, STAND),
]

_CROUCHES = P(BASE, hips=(-6, 0, 46), body=(26, 0, 0), spine=(30, 0, 0), head=(-4, 0, 0), hl=(44, -12, 52), hr=(44, 12, 54), fl=(16, -14, 9), fr=(-24, 13, 12), toe_r=48, fist=0.3)
FILE = [
    (0.0, STAND), (0.9, _CROUCHES),
    (1.4, P(_CROUCHES, hr=(50, 6, 50), head=(2, -10, 0))), (1.8, P(_CROUCHES, hr=(42, 9, 55), hl=(48, -8, 50))), (2.2, P(_CROUCHES, hr=(52, 4, 50), head=(4, 8, 0))),
    (2.7, P(_CROUCHES, hr=(40, 10, 60), hl=(42, -10, 58), head=(12, 0, 0))), (3.4, P(_CROUCHES, hr=(38, 9, 62), hl=(38, -9, 61), head=(16, 4, 0))),
    (4.0, P(_CROUCHES, hr=(52, 6, 48), hl=(44, -12, 52))), (4.5, P(_CROUCHES, hr=(56, 8, 50), hl=(56, -8, 50), spine=(36, 0, 0))), (4.9, _CROUCHES), (6.0, STAND),
]

_FUMES = P(LAP, spine=(14, 0, 0), head=(-14, 0, 0), hl=(34, -26, 128), hr=(34, 26, 128), fist=0.9)
_SHOUTS = P(_FUMES, spine=(24, 0, 0), head=(-26, 0, 0), hl=(44, -28, 118), hr=(44, 28, 118))
YELL = [
    (0.0, LAP), (0.35, P(_FUMES, spine=(-6, 0, 0), hl=(20, -34, 152), hr=(20, 34, 152))), (0.6, _SHOUTS), (0.85, P(_SHOUTS, hl=(38, -30, 134), head=(-22, 10, 0))),
    (1.1, _SHOUTS), (1.35, P(_SHOUTS, hr=(38, 30, 134), head=(-22, -10, 0))), (1.6, _SHOUTS), (2.0, P(_FUMES, spine=(-4, 0, 0), hl=(14, -30, 160), hr=(14, 30, 160), head=(-6, 0, 0))),
    (2.5, P(LAP, spine=(26, 0, 0), head=(20, 0, 0), hl=(24, -10, 146), hr=(24, 10, 146), fist=0.3)), (3.2, LAP),
]

# ---------------------------------------------------------------------------------------- blows

GUARDS = [(0.0, GUARD), (0.25, P(GUARD, hips=(1.5, 1, 81.5), hl=(41, -10, 141))), (0.5, P(GUARD, hips=(2.5, 0, 83.5), hr=(27, 13, 143))),
          (0.75, P(GUARD, hips=(1, -1, 81.5), hl=(39, -10, 145))), (1.0, GUARD)]

ONE_TWO = aimed([
    (0.0, GUARD),
    (0.08, P(GUARD, hl=(30, -14, 144))),
    (0.2, P(GUARD, hips=(7, 0, 84), body=(6, 36, 0), spine=(8, 14, 0), head=(0, -40, 0), hl=(64, -1, 152), hr=(20, 16, 142))),
    (0.29, P(GUARD, hips=(8, 0, 83), body=(6, 14, 0), hl=(38, -12, 146), hr=(26, 14, 144))),
    (0.4, P(GUARD, hips=(12, 0, 84), body=(10, -26, 0), spine=(10, -16, 0), head=(-2, 34, 0), hl=(26, -16, 144), hr=(66, 1, 152), toe_r=34)),
    (0.55, GUARD),
], -0.08)

BODY_HOOK = aimed([
    (0.0, GUARD),
    (0.13, P(GUARD, hips=(2, 4, 74), body=(14, 40, 6), spine=(12, 12, 0), head=(-6, -40, 0), hr=(10, 36, 104))),
    (0.27, P(GUARD, hips=(15, 0, 75), body=(16, -26, 0), spine=(14, -14, 0), head=(-10, 32, 0), hl=(28, -18, 136), hr=(60, 1, 106), toe_r=36)),
    (0.4, P(GUARD, hips=(9, 0, 77), body=(12, -34, 0), spine=(12, -14, 0), hr=(46, -18, 112), hl=(26, -18, 138), toe_r=36)),
    (0.7, GUARD),
], 0.1)

UPPERCUT = aimed([
    (0.0, GUARD),
    (0.13, P(GUARD, hips=(2, 4, 68), body=(18, 34, 8), spine=(14, 8, 0), head=(-10, -30, 0), hr=(14, 26, 88))),
    (0.27, P(GUARD, hips=(17, 0, 90), body=(-2, -24, 0), spine=(-4, -14, 0), head=(-8, 26, 0), hl=(24, -20, 134), hr=(56, 4, 146), toe_r=42)),
    (0.38, P(GUARD, hips=(11, 0, 90), body=(-4, -28, 0), spine=(-6, -12, 0), hr=(38, -4, 166), hl=(24, -20, 134), toe_r=40)),
    (0.57, GUARD),
], 0.24)

ELBOW = aimed([
    (0.0, GUARD),
    (0.12, P(GUARD, hips=(4, 3, 80), body=(4, 44, 0), spine=(8, 14, 0), head=(0, -44, 0), hr=(16, 30, 142))),
    (0.27, P(GUARD, hips=(19, 3, 83), body=(10, -40, 0), spine=(10, -20, 0), head=(-4, 48, 0), hl=(30, -26, 132), hr=(47, 0, 145), fr=(-10, 14, 12), toe_r=38)),
    (0.42, P(GUARD, hips=(15, 0, 82), body=(10, -56, 0), spine=(8, -18, 0), head=(0, 52, 0), hl=(26, -30, 130), hr=(30, -24, 142), fr=(-10, 14, 12), toe_r=38)),
    (0.74, GUARD),
], 0.3)

_CHAMBER = P(GUARD, hips=(8, -5, 88), body=(-8, 30, 0), spine=(14, 0, 0), head=(6, -24, 0), hl=(30, -26, 134), hr=(14, 24, 130), fl=(10, -10, 9), fr=(36, 6, 88), toe_r=-20)
_SIDE_KICK = P(_CHAMBER, hips=(20, -5, 93), body=(-34, 44, -10), spine=(16, 0, 0), head=(20, -36, 0), hl=(16, -36, 126), hr=(-6, 32, 112), fr=(100, 1, 124), toe_r=-62)
SIDE_KICK = aimed([(0.0, GUARD), (0.14, _CHAMBER), (0.27, _SIDE_KICK), (0.38, P(_SIDE_KICK, fr=(99, 1, 121))), (0.6, _CHAMBER), (0.9, GUARD)], 0)

_SWINGS = P(GUARD, hips=(8, -6, 90), body=(-16, 0, -14), spine=(12, -6, 0), head=(8, 6, 8), hl=(30, -24, 136), hr=(0, 38, 116), fl=(10, -8, 9), fr=(40, 44, 96), toe_r=30)
HIGH_KICK = aimed([
    (0.0, GUARD), (0.18, _SWINGS),
    (0.33, P(_SWINGS, hips=(25, -6, 97), body=(-34, -46, -24), spine=(20, 0, 0), head=(20, 34, 10), hr=(-18, 34, 112), fr=(86, 1, 160), toe_r=50)),
    (0.46, P(_SWINGS, hips=(20, -6, 95), body=(-28, -70, -18), spine=(18, 0, 0), head=(16, 44, 10), hr=(-16, 28, 114), fr=(58, -46, 124), toe_r=50)),
    (0.68, P(GUARD, hips=(10, -4, 85), body=(4, -30, 0), hr=(30, 18, 134), fr=(34, -2, 34), toe_r=10)),
    (1.0, GUARD),
], 0)

ROUNDHOUSE = aimed([
    (0.0, GUARD),
    (0.2, P(_SWINGS, hips=(8, -4, 86), body=(-10, 20, -12), fr=(16, 48, 84))),
    (0.4, P(_SWINGS, hips=(32, -6, 97), body=(-36, -50, -26), spine=(22, 0, 0), head=(20, 38, 10), hr=(-22, 32, 114), fr=(98, 1, 160), toe_r=55, toe_l=20)),
    (0.54, P(spun(_SWINGS, -70), hips=(24, -4, 93), body=(-24, -110, -16), fr=(44, -66, 112), toe_l=20)),
    (0.72, P(spun(GUARD, -200), hips=(10, -4, 82))),
    (0.9, P(spun(GUARD, -320), hips=(6, -2, 80))),
    (1.15, spun(GUARD, -360)),
], 0.03)

_LEAPS = dict(spine=(4, 0, 0), head=(4, 0, 0), fist=0.6, toe_l=-10, toe_r=-30)
_TUCKED = dict(hl=(20, -32, 96), hr=(20, 32, 96), fl=(26, -12, 46), fr=(26, 12, 46), **_LEAPS)
FLIP_KICK = aimed([
    (0.0, GUARD),
    (0.2, P(GUARD, hips=(-2, 0, 58), body=(24, 10, 0), spine=(16, 0, 0), head=(-20, 0, 0), hl=(-14, -30, 80), hr=(-14, 30, 80))),
    (0.36, aloft(GUARD, hips=(4, 0, 104), body=(-22, 4, 0), hl=(24, -24, 168), hr=(24, 24, 168), fl=(4, -10, 10), fr=(20, 10, 24), **_LEAPS)),
    (0.53, aloft(GUARD, hips=(10, 0, 120), body=(-72, 0, 0), hl=(0, -40, 130), hr=(0, 40, 130), fl=(18, -10, 34), fr=(50, 6, 18), **_LEAPS)),
    (0.72, aloft(GUARD, hips=(4, 0, 128), body=(-170, 0, 0), **_TUCKED)),
    (0.9, aloft(GUARD, hips=(-6, 0, 108), body=(-276, 0, 0), **_TUCKED)),
    (1.06, P(GUARD, hips=(-6, 0, 58), body=(-326, 10, 0), spine=(20, 0, 0), head=(-24, 0, 0), hl=(30, -26, 70), hr=(30, 26, 70), toe_l=0, toe_r=10)),
    (1.4, P(GUARD, body=(-360, 24, 0))),
], -0.2)

SPIN_KICK = aimed([
    (0.0, GUARD),
    (0.2, P(spun(GUARD, 70), hips=(4, 0, 74))),
    (0.42, P(spun(GUARD, 170), hips=(10, 0, 98), body=(6, 194, 0), fl=(12, -8, 20), fr=(-6, 26, 58), toe_l=30, toe_r=10)),
    (0.6, P(spun(GUARD, 236), hips=(34, 0, 104), body=(8, 262, -38), spine=(4, 10, 0), head=(0, 60, 10), hl=(4, -40, 150), hr=(24, 14, 140), fl=(26, -10, 34), fr=(116, 1, 134), toe_l=40, toe_r=0)),
    (0.76, P(spun(GUARD, 300), hips=(20, 0, 96), body=(6, 322, -14), fl=(12, -10, 14), fr=(46, 48, 88), toe_l=20, toe_r=0)),
    (0.95, P(spun(GUARD, 350), hips=(6, 0, 74))),
    (1.2, spun(GUARD, 360)),
], -0.35)

RISING_UPPERCUT = aimed([
    (0.0, GUARD),
    (0.2, P(GUARD, hips=(2, 4, 58), body=(24, 36, 8), spine=(18, 8, 0), head=(-20, -30, 0), hr=(18, 28, 60), hl=(34, -14, 118))),
    (0.4, P(GUARD, hips=(25, 2, 98), body=(-4, -20, 0), spine=(-6, -14, 0), head=(-14, 20, 0), hl=(10, -30, 108), hr=(66, 5, 160), fl=(26, -11, 24), fr=(8, 12, 18), toe_l=30, toe_r=50)),
    (0.58, P(GUARD, hips=(22, 0, 116), body=(-6, -34, 0), spine=(-8, -12, 0), head=(-18, 20, 0), hl=(6, -28, 118), hr=(28, 6, 212), fl=(30, -11, 58), fr=(8, 12, 30), toe_l=30, toe_r=56)),
    (0.82, P(GUARD, hips=(12, 0, 68), body=(16, 0, 0), spine=(16, 0, 0), head=(-14, 0, 0), hl=(34, -24, 104), hr=(36, 24, 116))),
    (1.3, GUARD),
], 0.6)

# ---------------------------------------------------------------------------------------- and who gets them

STRUCK = [
    (0.0, GUARD),
    (0.08, P(GUARD, hips=(-4, 0, 82), body=(-10, 10, 4), spine=(-6, 6, 0), head=(-22, 34, 12), hl=(32, -18, 132), hr=(16, 20, 130))),
    (0.26, P(GUARD, hips=(-7, 1, 80), body=(-6, 30, 4), spine=(2, 10, 0), head=(-6, 30, 10), hl=(28, -22, 122), hr=(12, 24, 122))),
    (0.5, P(GUARD, hips=(-3, 0, 80), head=(14, -10, 0), hl=(34, -16, 134))),
    (0.85, GUARD),
]

_REELS = P(BASE, hips=(-10, 0, 86), body=(-22, 6, 0), spine=(-18, 0, 0), head=(-34, 0, 0), hl=(16, -50, 136), hr=(14, 50, 140), fl=(20, -14, 12), fr=(-22, 15, 10), toe_l=-24, fist=0.3)
REELING = [
    (0.0, GUARD), (0.1, _REELS), (0.28, P(_REELS, hips=(-14, 3, 82), body=(-14, 16, 6), head=(-16, 10, 0), hl=(24, -46, 118), hr=(-8, 46, 118))),
    (0.55, P(GUARD, hips=(-8, -2, 76), body=(22, 14, -5), spine=(18, 0, 0), head=(16, 0, 8), hl=(28, -26, 96), hr=(14, 26, 92), fist=0.4)),
    (0.8, P(GUARD, hips=(-3, 0, 78), body=(12, 20, 0), head=(-6, -16, 0), hl=(34, -18, 124), hr=(20, 20, 122))), (1.1, GUARD),
]

SLIP = [
    (0.0, GUARD), (0.17, P(GUARD, hips=(-2, 9, 76), body=(8, 40, 22), spine=(8, 8, 12), head=(2, -40, 0), hl=(32, 2, 134), hr=(16, 30, 126))),
    (0.34, P(GUARD, hips=(0, 8, 75), body=(12, 34, 18), spine=(10, 6, 8), head=(0, -34, 0), hl=(34, 0, 134), hr=(18, 28, 128))), (0.67, GUARD),
]

DUCK = [
    (0.0, GUARD), (0.2, P(GUARD, hips=(-4, 0, 50), body=(34, 16, 0), spine=(26, 0, 0), head=(-18, -14, 0), hl=(36, -10, 100), hr=(28, 14, 98), fl=(27, -18, 9), fr=(-26, 17, 14), toe_r=34)),
    (0.38, P(GUARD, hips=(-2, 4, 52), body=(30, 18, 6), spine=(24, 0, 0), head=(-20, -14, 0), hl=(38, -8, 104), hr=(28, 16, 102), fl=(27, -18, 9), fr=(-26, 17, 14), toe_r=32)), (0.73, GUARD),
]

# Flat on their back. Written upright, like everything that is aloft.
_FLAT = dict(hips=(0, 0, 13), body=(-90, 0, 0), spine=(2, 0, 0), head=(4, 14, 0), hl=(2, -58, 116), hr=(-4, 62, 142), fl=(6, -20, 8), fr=(8, 24, 10), toe_l=20, toe_r=24, fist=0.15)
_LIES = aloft(BASE, **_FLAT)

KNOCKED_OUT = [
    (0.0, GUARD),
    (0.12, P(GUARD, hips=(-4, 2, 84), body=(-12, 44, 14), spine=(-6, 16, 8), head=(-14, 48, 20), hl=(24, -30, 120), hr=(4, 34, 116), fist=0.3)),
    (0.4, P(BASE, hips=(-6, 2, 70), body=(-26, 30, 10), spine=(-10, 8, 0), head=(-26, 20, 10), hl=(18, -46, 104), hr=(-10, 48, 98), fl=(28, -16, 9), fr=(2, 18, 9), fist=0.15)),
    (0.75, aloft(BASE, **{**_FLAT, "hips": (-4, 0, 36), "body": (-58, 10, 4), "head": (30, 10, 0), "hl": (34, -44, 140), "hr": (30, 46, 146), "fl": (40, -16, 34), "fr": (30, 18, 26)})),
    (1.0, aloft(BASE, **{**_FLAT, "head": (16, 10, 0), "hl": (24, -56, 130), "hr": (18, 60, 150), "fl": (26, -20, 22), "fr": (18, 24, 14)})),
    (1.2, _LIES), (1.35, _LIES),
]

_FLIES = aloft(BASE, hips=(0, 0, 84), body=(-56, 0, 0), spine=(24, 0, 0), head=(26, 0, 0), hl=(54, -30, 140), hr=(54, 30, 140), fl=(48, -14, 30), fr=(44, 14, 24), toe_l=-10, toe_r=-10, fist=0.2)
FLUNG = [
    (0.0, GUARD), (0.14, P(GUARD, hips=(-10, 0, 84), body=(26, 0, 0), spine=(30, 0, 0), head=(20, 0, 0), hl=(44, -20, 112), hr=(44, 20, 112), fist=0.2)),
    (0.4, _FLIES), (0.75, aloft(BASE, hips=(0, 0, 58), body=(-80, 0, 0), spine=(14, 0, 0), head=(26, 0, 0), hl=(34, -44, 158), hr=(34, 44, 158), fl=(34, -16, 24), fr=(26, 16, 16), toe_l=0, toe_r=0, fist=0.2)),
    (1.02, _LIES), (1.14, aloft(BASE, **{**_FLAT, "hips": (0, 0, 19), "fl": (18, -20, 14), "fr": (20, 24, 16)})), (1.28, _LIES), (1.45, _LIES),
]

LAUNCHED = [
    (0.0, GUARD), (0.1, P(GUARD, hips=(-2, 0, 92), body=(-14, 0, 0), spine=(-16, 0, 0), head=(-40, 0, 0), hl=(16, -36, 116), hr=(16, 36, 116), toe_l=30, toe_r=40, fist=0.2)),
    (0.42, aloft(BASE, hips=(0, 0, 136), body=(-44, 0, 0), spine=(-20, 0, 0), head=(-26, 0, 0), hl=(4, -56, 150), hr=(4, 56, 150), fl=(8, -12, 12), fr=(-4, 14, 16), toe_l=40, toe_r=44, fist=0.1)),
    (0.72, aloft(BASE, hips=(0, 0, 92), body=(-78, 0, 0), spine=(-8, 0, 0), head=(-10, 0, 0), hl=(24, -56, 160), hr=(24, 56, 160), fl=(28, -14, 22), fr=(16, 16, 18), toe_l=30, toe_r=30, fist=0.1)),
    (0.95, _LIES), (1.1, aloft(BASE, **{**_FLAT, "hips": (0, 0, 24), "fl": (24, -20, 18), "fr": (26, 24, 20), "head": (14, 14, 0)})), (1.28, _LIES), (1.7, _LIES),
]

STAND_INS = {  # clip -> its moments, and whether they sit
    "post": (POST, False), "file": (FILE, False), "yell": (YELL, True), "guard": (GUARDS, False), "one-two": (ONE_TWO, False), "body-hook": (BODY_HOOK, False),
    "uppercut": (UPPERCUT, False), "elbow": (ELBOW, False), "side-kick": (SIDE_KICK, False), "high-kick": (HIGH_KICK, False), "roundhouse": (ROUNDHOUSE, False),
    "flip-kick": (FLIP_KICK, False), "spin-kick": (SPIN_KICK, False), "rising-uppercut": (RISING_UPPERCUT, False), "struck": (STRUCK, False), "reeling": (REELING, False),
    "slip": (SLIP, False), "duck": (DUCK, False), "knocked-out": (KNOCKED_OUT, False), "flung": (FLUNG, False), "launched": (LAUNCHED, False),
}
