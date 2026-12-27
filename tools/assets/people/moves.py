"""Moves made by hand, in the pose language of reach.py."""
from math import cos, pi, sin

from .poses import Pose, X, Y, Z, wave
from .reach import BASE, P, aloft, at, mirror

STAND = P(BASE, hips=(0, 0, 94), hl=(7, -25, 90), hr=(7, 25, 90))
# Written for a chair: only what is above the hips counts, clips.py puts the legs under the desk.
LAP = P(STAND, hl=(30, -13, 106), hr=(30, 13, 106))

# Weight from one leg to the other, a look around.
WAIT = [
    (0.0, STAND),
    (1.5, P(STAND, hips=(0, 2.5, 93.4), body=(0, 0, 2), spine=(3, 0, -3), head=(2, 14, 0))),
    (3.0, P(STAND, hips=(0, 1, 94), head=(0, 4, 0))),
    (4.5, P(STAND, hips=(0, -2.5, 93.4), body=(0, 0, -2), spine=(3, 0, 3), head=(3, -16, 0))),
    (6.0, STAND),
]

# Both hands on the keyboard. In real cm from the chair, because the keyboard stands still for everybody.
_KEYS = P(BASE, hips=(0, 0, 56), spine=(9, 0, 0), head=(9, 0, 0), hl=(37, -10, 83.6), hr=(37, 10, 83.6), palm_l=(4, 8, 6), palm_r=(4, -8, -6))
_BENT = (0.1, 0.3, 0.32, 0.34, 0.36)
# What gets typed in two seconds: which hand, and which finger from the thumb on. A dot is a breath.
_LETTERS = "l2 r1 l1 r3 r2 l3 r1 l4 l1 r0 . l2 r2 l1 r4 l3 r1 r2 l2 r0 . .".split()


def typing(t):
    """t goes from 0 to 1 in two seconds."""
    pose = dict(_KEYS)
    for side, out in (("l", -1), ("r", 1)):
        bent, down = list(_BENT), 0.0
        for nth, letter in enumerate(_LETTERS):
            if letter[0] == side:
                away = abs((t * len(_LETTERS) - nth + len(_LETTERS) / 2) % len(_LETTERS) - len(_LETTERS) / 2)
                press = max(0.0, 1 - away / 1.6)
                bent[int(letter[1])] += 0.28 * press
                down = max(down, press)
        x, y, z = pose["h" + side]
        sway = sin(2 * pi * (t + 0.2 * out))
        pose["h" + side] = (x + 0.9 * sin(4 * pi * t + out), y + 1.6 * sway, z + 0.9 * (1 - down))
        pose["fingers_" + side] = tuple(bent)
    pose["head"] = (9, 4 * sin(2 * pi * t), 0)
    return pose


# A helper telling its lead how it went.
_TOASTS = P(STAND, hl=(20, -20, 104), hr=(20, 26, 104), head=(-4, 0, 0), fist=0.2)
TALK = [
    (0.0, _TOASTS),
    (0.5, P(_TOASTS, hr=(34, 34, 132), head=(-6, 12, 0))),
    (1.0, P(_TOASTS, hr=(26, 40, 118), head=(-2, -10, 0), body=(0, -8, 0))),
    (1.6, P(_TOASTS, hr=(36, 30, 146), head=(-8, 0, 0))),
    (2.2, P(_TOASTS, hr=(22, 36, 110), hl=(30, -26, 118), head=(-2, 14, 0), body=(0, 8, 0))),
    (2.8, _TOASTS),
]

# A mug of coffee, with a long sip.
_GLASS = P(LAP, hr=(26, 16, 116), fist=0.4)
DRINK = [
    (0.0, LAP),
    (0.45, _GLASS),
    (0.9, P(_GLASS, spine=(-4, 0, 0), head=(-14, 0, 0), hr=(20, 9, 152))),
    (2.1, P(_GLASS, spine=(-8, 0, 0), head=(-26, 0, 0), hr=(20, 7, 158))),
    (2.7, P(_GLASS, hr=(24, 16, 118))),
    (3.4, LAP),
]


# The neck to each side, and forward in between.
def _stretch(rest):
    return [
        (0.0, rest),
        (0.6, P(rest, head=(3, 0, -28))),
        (1.2, P(rest, head=(28, 0, 0))),
        (1.8, P(rest, head=(3, 0, 28))),
        (2.5, rest),
    ]


STRETCH = _stretch(STAND)
STRETCH_SEATED = _stretch(LAP)

# A full stride: the right foot lands, passes, pushes off, and then the other side.
_LANDS = P(BASE, hips=(4, 0, 88), body=(9, 5, 0), spine=(8, -10, 0), head=(-10, 5, 0), fist=0.8,
           hl=(34, -16, 122), hr=(-16, 28, 108), fr=(34, 9, 11), toe_r=-12, fl=(-40, -9, 40), toe_l=62)
_PASSES = P(_LANDS, hips=(4, 0, 84), body=(10, 0, 0), spine=(8, 0, 0), head=(-10, 0, 0),
            hl=(22, -20, 112), hr=(8, 22, 110), fr=(-4, 8, 8), toe_r=0, fl=(-10, -10, 46), toe_l=50)
_PUSHES = P(_LANDS, hips=(4, 0, 91), body=(9, -5, 0), spine=(8, 9, 0), head=(-10, -4, 0),
            hl=(-10, -26, 106), hr=(32, 16, 120), fr=(-42, 8, 20), toe_r=44, fl=(26, -10, 40), toe_l=8)
_HALF = 0.31
RUN = [
    (0.0, _LANDS), (0.1, _PASSES), (0.21, _PUSHES),
    (_HALF, mirror(_LANDS)), (_HALF + 0.1, mirror(_PASSES)), (_HALF + 0.21, mirror(_PUSHES)),
    (2 * _HALF, _LANDS),
]

READY = P(BASE, hips=(0, 0, 83), body=(0, 24, 0), spine=(10, 6, 0), head=(2, -26, 0), hl=(42, -12, 134), hr=(28, 18, 131),
          fl=(25, -17, 8), fr=(-24, 16, 10), toe_r=8, fist=1)

# The flat of the foot into the plaster.
_HEEL = P(READY, hips=(18, -4, 92), body=(-24, 10, 0), spine=(16, 4, 0), head=(12, -12, 0), hl=(20, -30, 120), hr=(-2, 34, 112),
          fl=(12, -10, 8), fr=(104, 2, 112), toe_r=-62)
KICK = [
    (0.0, STAND),
    (0.17, P(READY, hips=(4, -4, 88), body=(-6, 4, 0), spine=(12, 0, 0), head=(4, -6, 0), hl=(34, -20, 128), hr=(24, 22, 124),
             fl=(10, -12, 8), fr=(30, 8, 76), toe_r=-20)),
    (0.32, _HEEL),
    (0.42, P(_HEEL, fr=(104, 2, 108))),
    (0.64, P(READY, hips=(14, 0, 84), body=(2, 0, 0), spine=(14, 0, 0), hl=(36, -18, 124), hr=(28, 18, 122), fl=(0, -14, 8), fr=(48, 12, 26), toe_r=-10)),
    (1.0, STAND),
]

# A flying kick with both feet, and what comes after it: flat on your own back, and up again.
_FEET_FIRST = aloft(BASE, hips=(6, 0, 98), body=(-66, 0, 0), spine=(14, 0, 0), head=(34, 0, 0), hl=(-6, -52, 122), hr=(-6, 52, 122),
                    fl=(14, -9, 4), fr=(14, 9, 4), toe_l=-60, toe_r=-60, fist=0.9)
_ON_BACK = dict(spine=(6, 0, 0), head=(16, 0, 0), hl=(6, -56, 112), hr=(6, 56, 112), fist=0.3)
DROPKICK = [
    (0.0, STAND),
    (0.17, P(BASE, hips=(-4, 0, 66), body=(22, 0, 0), spine=(24, 0, 0), head=(-26, 0, 0), hl=(-22, -32, 74), hr=(-22, 32, 74), fist=0.8)),
    (0.32, P(BASE, hips=(6, 0, 98), body=(-26, 0, 0), spine=(26, 0, 0), head=(10, 0, 0), hl=(26, -40, 138), hr=(26, 40, 138),
             fl=(52, -10, 82), fr=(48, 10, 78), toe_l=-30, toe_r=-30, fist=0.9)),
    (0.46, _FEET_FIRST),
    (0.6, aloft(_FEET_FIRST, hips=(4, 0, 70), body=(-72, 0, 0), hl=(-6, -56, 126), hr=(-6, 56, 126), fl=(14, -10, 6), fr=(14, 10, 6))),
    (0.76, aloft(BASE, hips=(0, 0, 15), body=(-84, 0, 0), fl=(34, -14, 22), fr=(40, 14, 28), toe_l=-60, toe_r=-60, **_ON_BACK)),
    (0.9, aloft(BASE, hips=(0, 0, 13), body=(-86, 0, 0), fl=(18, -16, 12), fr=(22, 16, 14), toe_l=-60, toe_r=-60, **_ON_BACK)),
    (1.14, P(BASE, hips=(-6, 0, 22), body=(-30, 0, 0), spine=(34, 0, 0), head=(8, 0, 0), hl=(-34, -30, 10), hr=(-34, 30, 10),
             fl=(30, -15, 8), fr=(26, 15, 8), fist=0.1)),
    (1.32, P(BASE, hips=(4, 0, 56), body=(24, 0, 0), spine=(26, 0, 0), head=(-20, 0, 0), hl=(34, -22, 62), hr=(30, 24, 60), fist=0.3)),
    (1.5, STAND),
]

# Knocked off your feet: on the back through the air, rowing with arms and legs.
_AIR = dict(hips=(0, 0, 60), body=(-58, 0, 0), spine=(14, 0, 0), head=(20, 0, 0), fist=0.05, toe_l=-20, toe_r=-20)
_ROWS = aloft(BASE, hl=(52, -34, 136), hr=(4, 60, 150), fl=(56, -20, 52), fr=(18, 18, 14), **_AIR)
_ROWS_BACK = aloft(BASE, hl=(4, -60, 150), hr=(52, 34, 136), fl=(18, -18, 14), fr=(56, 20, 52), **_AIR)
_BETWEEN = aloft(BASE, hl=(34, -58, 152), hr=(34, 58, 152), fl=(40, -22, 34), fr=(40, 22, 34), **_AIR)
TUMBLE = [(0.0, _ROWS), (0.15, _BETWEEN), (0.3, _ROWS_BACK), (0.45, _BETWEEN), (0.6, _ROWS)]

# A wall that holds.
_FLAT = P(BASE, hips=(0, 0, 93), spine=(-4, 0, 0), head=(-8, 0, 0), hl=(2, -64, 156), hr=(2, 64, 156), fl=(0, -40, 16), fr=(0, 40, 16),
          toe_l=16, toe_r=16, fist=0)
SPLAT = [
    (0.0, _FLAT),
    (0.3, P(_FLAT, head=(-4, 0, 12), hl=(3, -66, 150), hr=(3, 62, 160))),
    (0.6, P(_FLAT, head=(4, 0, 0))),
    (0.9, P(_FLAT, head=(-4, 0, -12), hl=(3, -62, 160), hr=(3, 66, 150))),
    (1.2, _FLAT),
]

# Three nails in the wall, held with the left.
_NAIL = P(STAND, hips=(4, 0, 90), body=(6, 0, 0), spine=(6, 0, 0), head=(4, 0, 0), hl=(48, -10, 122), fl=(18, -14, 8), fr=(-14, 14, 8), fist=0.8)
_SWINGS = P(_NAIL, body=(2, 14, 0), spine=(2, 10, 0), hr=(6, 34, 164))
_HITS = P(_NAIL, body=(8, -6, 0), spine=(8, -8, 0), hr=(48, 4, 124))
HAMMER = [
    (0.0, STAND),
    *[key for blow in (0.5, 1.1, 1.7) for key in ((blow - 0.17, _SWINGS), (blow, _HITS), (blow + 0.12, _HITS))],
    (2.2, STAND),
]

# Back on the chair, and the room still goes round.
DIZZY = [
    (0.0, LAP),
    *[(0.25 + 0.2 * i, P(LAP, spine=(4 + 5 * a, 0, 6 * b), head=(6 + 13 * a, 0, 17 * b)))
      for i, (a, b) in enumerate([(1, 0), (0, 1), (-1, 0), (0, -1)] * 2)],
    (2.0, P(LAP, head=(16, 0, 0), hr=(20, 8, 150))),
    (2.4, LAP),
]

# TALK again, from a chair at the meeting table.
REPORT = [(at * 3.2 / 2.8, P(pose, hl=(30, -20, 116), hr=(pose["hr"][0] + 4, pose["hr"][1] - 8, pose["hr"][2] - 2))) for at, pose in TALK]
REPORT[0], REPORT[-1] = (0.0, LAP), (3.2, LAP)

# Asleep on your own arms, because the computer is.
_NAPS = P(STAND, spine=(66, 0, 0), head=(24, 0, 24), hl=(46, 9, 113), hr=(43, -7, 116), fist=0.2)
SLEEP = [(0.0, _NAPS), (2.0, P(_NAPS, spine=(63, 0, 0), head=(23, 0, 25))), (4.0, _NAPS)]

# A revolver in both hands, from a film rather than a shooting range. The right thumb is up and the left hand holds the right.
AIMING = P(BASE, hips=(-2, 0, 88), body=(4, 10, 0), spine=(4, 4, 0), head=(0, -14, 0), hr=(50, 5, 140), hl=(49, -3, 135),
           fl=(16, -15, 8), fr=(-16, 15, 8), fist=1, palm_r=(0, 0, 90), palm_l=(-10, 28, -80),
           fingers_r=(0.5, 0.55, 0.95, 1, 1), fingers_l=(0.2, 0.7, 0.75, 0.8, 0.8))
AIM = [(0.0, AIMING), (1.5, P(AIMING, hips=(-2, 0, 87.2), hr=(50, 4, 139), hl=(49, -4, 134))), (3.0, AIMING)]


def _creeps(hips, left, right):
    """A step with the revolver held still. Each foot is (how far ahead, how high, how far its toes point down)."""
    (fl, zl, toe_l), (fr, zr, toe_r) = left, right
    return P(AIMING, hips=(2, 0, hips), body=(10, 6, 0), spine=(8, 4, 0), head=(-12, -10, 0), hr=(48, 5, 136), hl=(47, -3, 131),
             fl=(fl, -10, zl), toe_l=toe_l, fr=(fr, 10, zr), toe_r=toe_r)


_FRONT, _UNDER, _BEHIND, _SWINGS_PAST = (34, 11, -14), (0, 8, 0), (-34, 18, 38), (4, 20, 14)
PROWL = [
    (0.0, _creeps(83, _FRONT, _BEHIND)), (0.25, _creeps(86, _UNDER, _SWINGS_PAST)),
    (0.5, _creeps(83, _BEHIND, _FRONT)), (0.75, _creeps(86, _SWINGS_PAST, _UNDER)), (1.0, _creeps(83, _FRONT, _BEHIND)),
]
SHOOT = [
    (0.0, AIMING),
    (0.05, P(AIMING, spine=(-4, 4, 0), hr=(43, 6, 156), hl=(42, -2, 150), palm_r=(-34, 0, 90), palm_l=(-40, 28, -80))),
    (0.14, P(AIMING, spine=(-7, 4, 0), head=(-4, -14, 0), hr=(39, 6, 164), hl=(38, -3, 157), palm_r=(-48, 0, 90), palm_l=(-52, 28, -80))),
    (0.45, P(AIMING, hr=(48, 5, 143), hl=(47, -3, 138), palm_r=(-5, 0, 90))),
    (0.7, AIMING),
]

# A robot after all. First it hangs, then it starts up again.
_JAMS = P(STAND, spine=(-6, 0, 8), head=(-12, 34, 10), hl=(38, -44, 142), hr=(4, 50, 118), fist=0.1)
_JAMS_MORE = P(STAND, spine=(8, 0, -9), head=(16, -30, -14), hl=(6, -52, 116), hr=(40, 40, 146), fist=0.1)
GLITCH = [(0.0, _JAMS), (0.1, _JAMS_MORE), (0.19, P(_JAMS, head=(20, -10, 0))), (0.3, P(_JAMS_MORE, hl=(44, -30, 150))), (0.41, _JAMS_MORE), (0.5, _JAMS)]
_OFF = P(LAP, spine=(34, 0, 0), head=(38, 0, 0), hl=(8, -26, 84), hr=(8, 26, 84), fist=0.2)
_UP = P(LAP, spine=(-2, 0, 0), head=(-6, 0, 0), hl=(34, -22, 118), hr=(34, 22, 118), fist=0.1)
REBOOT = [
    (0.0, _OFF), (0.55, _OFF),
    (0.65, P(_OFF, spine=(22, 0, 0))), (0.9, P(_OFF, spine=(22, 0, 0))),
    (1.0, P(_UP, head=(34, 0, 0))), (1.2, P(_UP, head=(34, 0, 0))),
    (1.28, _UP), (1.45, _UP),
    (1.55, P(_UP, head=(-6, 44, 0))), (1.75, P(_UP, head=(-6, 44, 0))),
    (1.88, P(_UP, head=(-6, -44, 0))), (2.1, P(_UP, head=(-6, -44, 0))),
    (2.25, _UP), (2.6, LAP),
]

# One in the stomach. In the ring the simulation moves you, so it has no root.
WINDED = [
    (0.0, READY),
    (0.09, P(READY, hips=(-14, 0, 82), body=(18, 10, 0), spine=(34, 0, 0), head=(12, 0, 0), hl=(34, -12, 104), hr=(32, 10, 100))),
    (0.34, P(READY, hips=(-12, 0, 76), body=(24, 10, 0), spine=(44, 0, 0), head=(-8, 0, 0), hl=(26, -6, 92), hr=(24, 8, 90), fl=(6, -18, 8), fr=(-34, 18, 8))),
    (0.75, P(READY, hips=(-6, 0, 80), body=(10, 16, 0), spine=(26, 2, 0), head=(-4, -10, 0), hl=(32, -12, 112), hr=(24, 14, 108))),
    (1.1, READY),
]

# Right all along.
_ARMS_UP = P(STAND, spine=(-8, 0, 0), head=(-16, 0, 0), hl=(4, -34, 200), hr=(4, 34, 200), fist=1)
_DIPS = P(_ARMS_UP, hips=(-4, 0, 80), spine=(4, 0, 0), head=(-6, 0, 0), hl=(20, -36, 162), hr=(20, 36, 162))
VICTORY = [
    (0.0, _DIPS), (0.22, P(_ARMS_UP, hips=(0, 0, 97), toe_l=26, toe_r=26, fl=(4, -13, 14), fr=(-4, 13, 14))), (0.45, _DIPS),
    (0.67, P(_ARMS_UP, hips=(0, 0, 97), body=(0, -16, 0), toe_l=26, toe_r=26, fl=(4, -13, 14), fr=(-4, 13, 14))), (0.9, _DIPS),
    (1.12, P(_ARMS_UP, hips=(0, 0, 97), body=(0, 16, 0), toe_l=26, toe_r=26, fl=(4, -13, 14), fr=(-4, 13, 14))), (1.35, _DIPS),
]
_SHOUTS = P(STAND, hips=(4, 0, 90), body=(8, 0, 0), spine=(6, 0, 0), head=(-14, 0, 0), hl=(20, -9, 152), fist=0.6)
CHEER = [
    (0.0, P(_SHOUTS, hr=(22, 26, 146))), (0.25, P(_SHOUTS, hips=(2, 0, 95), spine=(-2, 0, 0), hr=(16, 28, 200), toe_l=16, toe_r=16)),
    (0.5, P(_SHOUTS, hr=(24, 26, 146))), (0.75, P(_SHOUTS, hips=(2, 0, 95), spine=(-2, 0, 0), hr=(16, 28, 200), toe_l=16, toe_r=16)),
    (1.0, P(STAND, hips=(0, 0, 90), hl=(24, -28, 150), hr=(24, 28, 150), fist=1)), (1.3, P(_ARMS_UP, hips=(0, 0, 96), toe_l=16, toe_r=16)),
    (1.6, P(_SHOUTS, hr=(22, 26, 146))),
]

# RUN with both arms in the air, because the desk is on fire.
PANIC = [(when, P(pose, spine=(2, pose["spine"][1], 0), head=(-14, 0, 0), hl=(18 if i % 2 else 2, -32, 196 - 14 * (i % 2)), hr=(2 if i % 2 else 18, 32, 182 + 14 * (i % 2)), fist=0))
         for i, (when, pose) in enumerate(RUN)]

# Something heavy, over your head and away.
_LOADED = P(STAND, hips=(-2, 0, 88), spine=(-4, 0, 0), hl=(38, -24, 122), hr=(38, 24, 122), fl=(12, -16, 8), fr=(-12, 16, 8), fist=0.5)
_THROWN = P(_LOADED, hips=(14, 0, 84), body=(22, 0, 0), spine=(22, 0, 0), head=(-26, 0, 0), hl=(82, -20, 138), hr=(82, 20, 138), fl=(34, -15, 8), fr=(-32, 16, 18), toe_r=34, fist=0)
HEAVE = [
    (0.0, _LOADED),
    (0.26, P(_LOADED, hips=(-12, 0, 86), body=(-10, 0, 0), spine=(-14, 0, 0), head=(4, 0, 0), hl=(-4, -24, 196), hr=(-4, 24, 196))),
    (0.45, _THROWN),
    (0.62, P(_THROWN, hl=(62, -26, 84), hr=(62, 26, 84))),
    (1.1, STAND),
]

# Foam from left to right and back.
_SPRAYS = P(BASE, hips=(-2, 0, 84), body=(10, 0, 0), spine=(10, 0, 0), head=(2, 0, 0), hl=(50, 0, 112), hr=(26, 16, 96), fl=(18, -16, 8), fr=(-18, 16, 10), toe_r=8, fist=0.8)
EXTINGUISH = [
    (0.0, STAND), (0.25, P(_SPRAYS, body=(10, -24, 0))), (0.6, P(_SPRAYS, body=(10, 24, 0))), (0.95, P(_SPRAYS, body=(10, -24, 0))),
    (1.3, P(_SPRAYS, body=(10, 14, 0))), (1.6, STAND),
]

# What people do in the other rooms.

# At a bookcase, 40 cm ahead: along the backs, one comes out, and back it goes.
_SEARCHES = P(STAND, hips=(2, 0, 93), head=(-4, 0, 0), hl=(8, -25, 92), fl=(6, -13, 10), fr=(-6, 13, 10), fist=0.4,
              hr=(25, 26, 142), palm_r=(-8, 0, 80), palm_l=(60, 0, -80))
_READS = P(_SEARCHES, hips=(-4, 0, 93), spine=(4, 0, 0), head=(26, 0, 0), hl=(17, -18, 112), hr=(16, 11, 113), palm_l=(-20, 25, -165), palm_r=(-20, -50, 165))
BROWSE = [
    (0.0, P(_SEARCHES, body=(0, 10, 0), head=(-6, 14, 0))),
    (0.9, P(_SEARCHES, body=(0, -10, 0), head=(-4, -14, 6), hr=(25, -2, 140))),
    (1.15, P(_SEARCHES, body=(3, -8, 0), head=(0, -10, 0), hr=(28, -2, 139))),
    (1.5, P(_SEARCHES, hips=(-4, 0, 93), spine=(-5, 0, 0), head=(4, 0, 0), hr=(14, 8, 130), hl=(16, -20, 112))),
    (1.95, _READS),
    (2.3, _READS),
    (2.5, P(_READS, head=(38, 0, 0))), (2.7, _READS), (2.9, P(_READS, head=(38, 0, 0))), (3.1, _READS),
    (3.5, P(_SEARCHES, hr=(16, 8, 132), hl=(14, -22, 104))),
    (3.8, P(_SEARCHES, body=(4, 0, 0), hr=(28, 8, 139))),
    (4.05, P(_SEARCHES, hr=(24, 10, 140))),
    (4.6, P(_SEARCHES, body=(0, 10, 0), head=(-6, 14, 0))),
]

# At a table with a book, in real cm from the chair: a page turns, and it gets hard to stay awake.
_BOOK = P(BASE, hips=(0, 0, 56), spine=(28, 0, 0), head=(22, 0, 0), hl=(41, -12, 81), hr=(42, 17, 81), palm_l=(-7, 35, 0), palm_r=(-7, -20, 0), fist=0.2)
_CHIN = P(_BOOK, spine=(36, 0, 5), head=(-4, 0, 12), hr=(28, 8, 91), palm_r=(-70, -40, 150), fist=0.9)
_STUDIES = [
    (0.0, _BOOK), (0.6, P(_BOOK, head=(24, -6, 0))),
    (0.9, P(_BOOK, hr=(48, 14, 84), palm_r=(5, -30, 20))),
    (1.2, P(_BOOK, hr=(46, 4, 92), head=(20, 0, 0), palm_r=(0, -40, 40))),
    (1.5, P(_BOOK, hr=(43, -3, 85), head=(22, -8, 0), palm_r=(0, -50, 0))),
    (1.9, P(_BOOK, hr=(42, 14, 87))),
    (2.4, _CHIN), (3.0, _CHIN), (3.3, P(_CHIN, spine=(39, 0, 5), head=(4, 0, 12), hr=(29, 8, 88))), (3.6, _CHIN), (4.3, _CHIN),
    (5.0, _BOOK),
]


def studying(t):
    """t goes from 0 to 1 in five seconds."""
    return at(_STUDIES, 5 * t)


# At a workbench, 40 cm ahead and 90 cm high. The hammer lies across the palm, so its head comes down to the left of the hand.
_BENCH = P(BASE, hips=(5, 0, 90), body=(10, 0, 0), spine=(18, 0, 0), head=(14, 0, 0), fl=(14, -15, 10), fr=(-10, 15, 10), fist=0.8)
_STRUCK_IRON = P(_BENCH, hips=(7, 0, 88), body=(12, -8, 0), spine=(22, -6, 0), hl=(45, -30, 97), hr=(48, 12, 106), palm_l=(-4, 10, -20), palm_r=(6, 0, 0))
_SWUNG = P(_STRUCK_IRON, hips=(4, 0, 90), body=(6, 4, 0), spine=(12, 6, 0), hr=(30, 40, 150), palm_r=(-50, 0, 90))
_RAISED = P(_STRUCK_IRON, hips=(1, 0, 92), body=(0, 12, 0), spine=(2, 14, 0), head=(18, -18, 0), hr=(4, 34, 186), palm_r=(-105, 0, 60))
FORGE = [
    (0.0, _STRUCK_IRON), (0.12, P(_STRUCK_IRON, hr=(47, 14, 111), palm_r=(-8, 0, 0))), (0.42, _SWUNG),
    (0.75, _RAISED), (0.98, P(_RAISED, spine=(-4, 16, 0), hr=(-2, 34, 187), palm_r=(-125, 0, 60))),
    (1.1, _SWUNG), (1.2, _STRUCK_IRON),
]

_PUSHED = P(_BENCH, hips=(11, 0, 86), body=(18, -10, 0), spine=(26, -8, 0), head=(6, 10, 0), hl=(48, -16, 98), hr=(62, 14, 103), palm_l=(-4, 15, 0), palm_r=(14, -6, 80))
_PULLED = P(_PUSHED, hips=(-3, 0, 90), body=(6, 12, 0), spine=(12, 14, 0), head=(18, -16, 0), hr=(32, 19, 106), palm_r=(18, -6, 80))
SAW = [(0.0, _PULLED), (0.55, _PUSHED), (1.2, _PULLED)]

# The left arm keeps the sparks out of the face.
_WELDS = P(_BENCH, hips=(4, 0, 88), body=(14, 0, 0), spine=(20, 0, 0), head=(4, 6, 0), hl=(50, -4, 154), hr=(50, 4, 104), palm_l=(-40, 60, -90), palm_r=(24, -20, 60))
_FLINCHES = P(_WELDS, hips=(-5, 0, 90), body=(0, 0, 0), spine=(4, 14, 0), head=(-4, 34, 10), hl=(24, -2, 162), hr=(40, 12, 114))
WELD = [
    *[(0.125 * i, P(_WELDS, hr=(50 + 1.8 * cos(pi * i / 2), 4 + 1.8 * sin(pi * i / 2), 104))) for i in range(17)],
    (2.2, _FLINCHES), (2.45, _FLINCHES),
    (3.0, P(_WELDS, hr=(51.8, 4, 104))),
]

# At whatever has buttons, 45 cm ahead.
_POINTS = (0.6, 0, 0.9, 1, 1)
_CONSOLE = P(STAND, hips=(3, 0, 92), body=(5, 0, 0), spine=(8, 0, 0), head=(16, 0, 0), fl=(8, -15, 10), fr=(-6, 15, 10), hl=(26, -14, 116), hr=(26, 14, 116),
             palm_l=(15, 5, -10), palm_r=(15, -5, 10), fingers_l=_POINTS, fingers_r=_POINTS)
_LEVER = P(_CONSOLE, fingers_l=(0.8,) * 5)
OPERATE = [
    (0.0, _CONSOLE),
    (0.15, P(_CONSOLE, hr=(34, 8, 112), body=(6, -6, 0))), (0.3, P(_CONSOLE, hr=(24, 16, 122))), (0.45, P(_CONSOLE, hr=(34, 26, 110), body=(6, 6, 0))),
    (0.7, P(_LEVER, hips=(3, 0, 94), hl=(36, -22, 138), hr=(26, 20, 116), head=(-2, -18, 0), palm_l=(-30, 0, -60))),
    (1.0, P(_LEVER, hips=(-3, 0, 87), body=(8, -14, -6), hl=(28, -24, 100), hr=(24, 20, 116), head=(12, -8, 0), palm_l=(30, 0, -60))),
    (1.25, P(_CONSOLE, head=(-20, 0, 0))), (1.55, P(_CONSOLE, head=(-20, 0, 0))),
    *[(1.7 + 0.1 * i, P(_CONSOLE, hips=(3, 0, 91 - 3 * (i % 2)), head=(20, 0, 0), spine=(14, 0, 0), hl=(34 - 8 * (i % 2), -12, 109 + 11 * (i % 2)), hr=(26 + 8 * (i % 2), 12, 120 - 11 * (i % 2)))) for i in range(8)],
    (2.6, _CONSOLE),
]

# In the lab: around it goes, a drop into the glass in the left hand, and that isn't what was supposed to happen.
_FLASK = P(STAND, hips=(0, 0, 93), spine=(4, 0, 0), head=(6, 0, 0), fl=(6, -14, 10), fr=(-4, 14, 10), hl=(36, -14, 112), hr=(32, 16, 118), palm_l=(0, 20, -90), palm_r=(0, -20, 90), fist=0.7)
_EYED = P(_FLASK, spine=(-2, 0, 0), head=(-6, 8, 0), hr=(33, 12, 156), palm_r=(-20, -25, 90))
_POURS = P(_FLASK, spine=(10, 0, 0), head=(18, -10, 0), hr=(37, 5, 136), palm_r=(5, -10, -30))
MIX = [
    (0.0, _FLASK), (0.45, _EYED),
    *[(0.6 + 0.12 * i, P(_EYED, hr=(33 + 5 * sin(pi * i / 2), 12 + 5 * cos(pi * i / 2), 156), palm_r=(-20 - 12 * sin(pi * i / 2), -25, 90 + 14 * cos(pi * i / 2)))) for i in range(9)],
    (1.95, _POURS), (2.25, _POURS),
    (2.6, P(_FLASK, head=(10, -14, -22), hl=(34, -10, 128))), (2.95, P(_FLASK, head=(10, -14, -22), hl=(34, -10, 128))),
    (3.2, _FLASK),
]

# At a microscope on a bench: there is something in there.
_PEERS = P(_BENCH, hips=(-4, 0, 89), body=(32, 0, 0), spine=(18, 0, 0), head=(6, 0, 0), hl=(48, -26, 97), hr=(44, 12, 106), palm_l=(-4, 20, 0), palm_r=(10, -50, 60), fist=0.3)
_WHAT = P(_PEERS, hips=(-6, 0, 91), body=(6, 0, 0), spine=(2, 0, 0), head=(-10, 0, 8), hl=(38, -34, 124), hr=(38, 28, 128), palm_l=(-40, -20, -40), palm_r=(-40, 20, 40), fist=0)
PEER = [
    (0.0, _PEERS), (0.5, P(_PEERS, palm_r=(10, -50, 30))), (1.0, P(_PEERS, head=(8, 0, -6), palm_r=(10, -50, 80))), (1.5, P(_PEERS, palm_r=(10, -50, 40))),
    (2.0, _PEERS), (2.25, _WHAT), (2.55, P(_WHAT, head=(-10, 0, 10))), (2.75, P(_WHAT, head=(-6, 24, 0))), (3.05, P(_WHAT, head=(-6, 24, 0))), (3.5, _PEERS), (4.0, _PEERS),
]

# DRINK on your feet, with a look at what is left.
_MUG = P(STAND, hips=(0, 0, 93.5), fl=(4, -13, 10), fr=(-4, 13, 10), hl=(4, -24, 94), hr=(26, 18, 116), palm_l=(70, 0, -80), palm_r=(0, -35, 90), fist=0.6)
_SIPS = P(_MUG, spine=(-4, 0, 0), head=(-8, 0, 0), hr=(15, 10, 151), palm_r=(-10, -75, 75))
SIP = [
    (0.0, _MUG), (0.6, _SIPS), (0.9, P(_SIPS, spine=(-8, 0, 0), head=(-20, 0, 0), hr=(11, 10, 156), palm_r=(-10, -75, 48))),
    (1.5, P(_SIPS, spine=(-8, 0, 0), head=(-20, 0, 0), hr=(11, 10, 156), palm_r=(-10, -75, 48))),
    (1.95, P(_MUG, head=(4, 0, 0))),
    (2.25, P(_MUG, head=(30, 10, 0), hr=(26, 16, 122))), (2.7, P(_MUG, head=(30, 10, 0), hr=(26, 16, 122))),
    (2.95, P(_MUG, spine=(-4, 0, 0), head=(4, 0, 16), hl=(20, -40, 116), hr=(26, 26, 122), palm_l=(0, -30, -150))),
    (3.2, P(_MUG, spine=(-4, 0, 0), head=(4, 0, 16), hl=(20, -40, 116), hr=(26, 26, 122), palm_l=(0, -30, -150))),
    (3.6, _MUG),
]


def lying(t):
    """On your back in bed, by formula, because only that can put an elbow beside your head."""
    breath = wave(t, 2)
    twitch = max(0.0, wave(t, 8)) if 0.55 < t < 0.8 else 0.0
    return Pose(
        {
            "Hips": [(X, -90)],
            "Spine": [(X, 1 + 3 * breath)],
            "Spine2": [(X, 3 * breath)],
            "Neck": [(X, 18)],
            "Head": [(X, 8 - 6 * breath), (Y, 10)],
            "RightArm": [(Z, -46), (Y, -12)],
            "RightForeArm": [(Z, -112), (Y, -20)],
            "LeftArm": [(Z, -62), (X, -14)],
            "LeftForeArm": [(Z, -112), (Y, 14 + 4 * breath)],
            "LeftHand": [(Y, -35)],
            "LeftUpLeg": [(X, -3), (Z, 2), (Y, 12)],
            "RightUpLeg": [(X, -3), (Z, -4), (Y, -12)],
            "LeftFoot": [(X, 20)],
            "RightFoot": [(X, 20 - 30 * twitch)],
        },
        hip_height=0.125,
    )


# Saturday night: one finger up, one finger across, and the hips do the rest.
_DISCO = P(STAND, hips=(0, 0, 90), hl=(2, -28, 102), palm_l=(25, 35, -10), palm_r=(-60, 20, 60), fist=0.4, fingers_r=_POINTS, fl=(2, -19, 10), fr=(-2, 19, 10))
_UP_THERE = P(_DISCO, hips=(0, 10, 90), body=(0, 6, -10), spine=(-4, 6, 4), head=(-14, 26, 0), hr=(10, 46, 188), fl=(2, -19, 18), toe_l=24)
_DOWN_THERE = P(_DISCO, hips=(0, -10, 88), body=(6, -14, 10), spine=(12, -14, -4), head=(4, -22, 0), hr=(32, -16, 98), palm_r=(50, -50, 60), fr=(-2, 19, 18), toe_r=24)
_BOUNCES = P(_DISCO, hips=(0, 0, 80), hr=(34, 22, 140), palm_r=(-10, -10, 60))
DANCE = [
    (0.0, _UP_THERE), (0.25, _BOUNCES), (0.5, _DOWN_THERE), (0.75, _BOUNCES),
    (1.0, P(_UP_THERE, head=(-14, -20, 0))), (1.25, _BOUNCES), (1.5, P(_DOWN_THERE, head=(4, 20, 0))), (1.75, _BOUNCES), (2.0, _UP_THERE),
]

# The robot: nothing moves, and then everything does at once.
# Of each step: how far the right and the left forearm are up, how far the trunk and the head are turned left, how far the knees are bent.
_STEPS = [(90, -80, 0, 35, 8), (-80, 90, 0, -35, 20), (0, 0, -40, -40, 8), (90, 90, -40, 30, 20), (0, 0, 40, 40, 8), (-80, -80, 0, 0, 24)]


def robot(t):
    """Upper arms straight out, by formula, because only that keeps every corner square."""
    step = int(t * len(_STEPS))
    moved = max(0.0, (t * len(_STEPS)) % 1 - 0.65) / 0.35
    right, left, trunk, head, knees = (a + (b - a) * moved for a, b in zip(_STEPS[step], _STEPS[(step + 1) % len(_STEPS)]))
    along_the_arms = (cos(pi * trunk / 180), sin(pi * trunk / 180), 0)
    return Pose(
        {
            "LeftUpLeg": [(X, -knees)],
            "RightUpLeg": [(X, -knees)],
            "LeftLeg": [(X, 2 * knees)],
            "RightLeg": [(X, 2 * knees)],
            "LeftFoot": [(X, -knees)],
            "RightFoot": [(X, -knees)],
            "Spine1": [(Z, trunk)],
            "Head": [(Z, head - trunk)],
            "LeftForeArm": [(Z, -90), (along_the_arms, -left)],
            "RightForeArm": [(Z, 90), (along_the_arms, -right)],
        },
        hip_lift=-0.8 * (1 - cos(pi * knees / 180)),
    )


# Counting them out loud. The last bit up is the hardest.
_UP_AGAIN = P(BASE, hips=(0, 0, 38), body=(78, 0, 0), spine=(0, 0, 0), head=(-12, 0, 0), hl=(48, -26, 5), hr=(48, 26, 5), palm_l=(-8, 10, 0), palm_r=(-8, -10, 0), fist=0,
              fl=(-83, -9, 23), fr=(-83, 9, 23), toe_l=60, toe_r=60)
_DOWN = P(_UP_AGAIN, hips=(1, 0, 20), body=(89, 0, 0), head=(-22, 0, 0))
_SHAKES = [(1.0, 27, 85, 0), (1.1, 29, 84, 4), (1.2, 31, 83, -4), (1.3, 33, 82, 4), (1.4, 35, 81, -4)]
PUSH_UPS = [
    (0.0, _UP_AGAIN), (0.1, _UP_AGAIN), (0.6, _DOWN), (0.7, _DOWN),
    *[(when, P(_UP_AGAIN, hips=(0.5, 0, height), body=(pitch, 0, roll))) for when, height, pitch, roll in _SHAKES],
    (1.6, _UP_AGAIN), (1.8, _UP_AGAIN),
]

# For the statue of whoever paid for it.
_AT_EASE = P(STAND, hips=(0, 0, 93), spine=(8, 0, 0), head=(4, 0, 0), fl=(0, -9, 10), fr=(0, 9, 10), hl=(4, -24, 94), hr=(4, 24, 94), palm_l=(80, 0, -80), palm_r=(80, 0, 80), fist=0.2)
_ATTENTION = P(_AT_EASE, hips=(2, 0, 94.5), spine=(-9, 0, 0), head=(0, 0, 0), hl=(0, -22, 93), hr=(0, 22, 93), fist=0)
_SALUTES = P(_ATTENTION, hr=(10, 26, 160), palm_r=(-25, -85, 0))
SALUTE = [
    (0.0, _AT_EASE), (0.35, _AT_EASE), (0.5, _ATTENTION), (0.75, _ATTENTION), (0.95, _SALUTES),
    (1.6, P(_SALUTES, spine=(-13, 0, 0), head=(-6, 0, 0))), (2.2, _SALUTES), (2.4, _ATTENTION), (2.6, _ATTENTION), (3.0, _AT_EASE),
]

# On one knee, with something small that likes it.
_KNEELS = P(BASE, hips=(4, 0, 48.5), body=(28, 0, 0), spine=(54, 0, 0), head=(-6, 0, 0), hl=(30, -15, 58), hr=(45, 10, 30), palm_l=(25, 10, 0), palm_r=(30, -10, 10),
            fl=(28, -13, 10), fr=(-38, 11, 9), toe_r=155, fist=0.15)
STROKE = [
    (0.0, P(_KNEELS, hr=(52, 10, 31), palm_r=(10, -10, 10))), (0.5, P(_KNEELS, hr=(38, 11, 29), palm_r=(45, -10, 10), head=(-2, 0, 14))),
    (1.0, P(_KNEELS, hr=(52, 9, 31), palm_r=(10, -10, 10), head=(-6, 0, 14))), (1.5, P(_KNEELS, hr=(38, 11, 29), palm_r=(45, -10, 10), head=(-2, 0, 0))),
    (2.0, P(_KNEELS, hr=(52, 10, 31), palm_r=(10, -10, 10))),
]
