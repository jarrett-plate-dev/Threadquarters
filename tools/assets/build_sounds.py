"""Kenney's free sound packs (CC0) and some formulas -> the sounds of the office.

  py -I tools/assets/build_sounds.py packages/web/public/sounds

Needs ffmpeg. The whistles, springs, alarms and the crowd come from cartoon.py, and the pets from animals.py.
Take only recordings that may be passed on as loose files: a web page serves nothing else.
"""
import array
import math
import os
import subprocess
import sys
import zipfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from animals import happy_beeps, meow, quack, roar, woof  # noqa: E402
from cartoon import (  # noqa: E402
    RATE, boot, bubbles, car_alarm, coins, crackle, crowd, ding_dong, fire_alarm, flare_up, gunshot, hiss, liftoff, pop, ricochet, saw, slide_whistle, snore, spring,
    twinkle, whoosh, zap,
)
from sources import source  # noqa: E402

PACKS = ("kenney_impact-sounds.zip", "kenney_interface-sounds.zip", "kenney_rpg-audio.zip")

# name in the office: (loudness in dB, [a version, ...]). A version is samples from cartoon.py, or a recording as
# (name, start in s, length in s, pitch), or a list of recordings that sound together, each with when it starts behind it.
# The names and the number of versions are the contract with packages/web/src/sound/sounds.ts.
SOUNDS = {
    "step": (-27, [(f"footstep_wood_00{i}", 0, 0.6, 0.95) for i in range(5)]),
    "door-open": (-24, [("doorOpen_1", 0.05, 0.7, 1.0), ("doorOpen_2", 0.1, 0.8, 0.95)]),
    "door-close": (-22, [(f"doorClose_{i}", 0.03, 0.6, 0.92) for i in (1, 2, 4)]),
    "paper": (-28, [("bookFlip1", 0, 0.8, 1.0), ("bookFlip2", 0, 0.8, 1.0), ("bookOpen", 0, 0.8, 1.0)]),
    "drawer": (-26, [("metalLatch", 0, 0.4, 0.7), ("bookPlace1", 0, 0.5, 0.8)]),
    "needs-you": (-22, [("question_002", 0, 0.6, 0.75)]),
    "whoosh": (-26, [whoosh(), whoosh(0.28)]),
    "punch": (-18, [(f"impactPunch_heavy_00{i}", 0, 0.5, 0.95) for i in (0, 2, 4)]),
    "boing": (-22, [spring(), spring(210, 0.65)]),
    "whistle-up": (-24, [slide_whistle(480, 1750, 0.95), slide_whistle(560, 2000, 0.85)]),
    "whistle-down": (-25, [slide_whistle(1500, 330, 1.05)]),
    "crash": (-16, [
        [("impactPlank_medium_000", 0, 0.6, 0.7, 0), ("impactMining_001", 0, 0.7, 0.75, 0.02), ("impactWood_heavy_002", 0, 0.6, 0.8, 0.09), ("impactPlank_medium_003", 0, 0.5, 1.0, 0.21)],
        [("impactPlank_medium_002", 0, 0.6, 0.72, 0), ("impactMining_003", 0, 0.7, 0.8, 0.03), ("impactWood_heavy_004", 0, 0.6, 0.85, 0.11), ("impactPlank_medium_004", 0, 0.5, 1.1, 0.25)],
    ]),
    "glass": (-17, [
        [("impactGlass_heavy_000", 0, 0.7, 0.9, 0), ("impactGlass_medium_002", 0, 0.6, 1.0, 0.05), ("impactGlass_light_001", 0, 0.5, 1.1, 0.16), ("impactGlass_light_003", 0, 0.5, 1.3, 0.29)],
        [("impactGlass_heavy_003", 0, 0.7, 0.95, 0), ("impactGlass_medium_004", 0, 0.6, 1.1, 0.06), ("impactGlass_light_002", 0, 0.5, 1.2, 0.19), ("impactGlass_light_004", 0, 0.5, 1.4, 0.33)],
    ]),
    "splat": (-19, [[("impactSoft_heavy_001", 0, 0.5, 0.8, 0), ("impactPunch_medium_001", 0, 0.4, 0.8, 0.01)]]),
    "twinkle": (-27, [twinkle()]),
    "pop": (-22, [pop(), pop(400)]),
    "hammer": (-20, [("impactWood_medium_000", 0, 0.35, 1.25), ("impactWood_medium_002", 0, 0.35, 1.3), ("impactWood_medium_004", 0, 0.35, 1.2)]),
    "lift": (-25, [("cloth2", 0, 0.5, 0.9), ("cloth4", 0, 0.5, 0.9)]),
    "put-down": (-20, [("impactWood_heavy_000", 0, 0.5, 0.75), ("impactWood_heavy_003", 0, 0.5, 0.8)]),
    "timer-start": (-26, [("confirmation_001", 0, 0.6, 0.9)]),
    "timer-over": (-20, [ding_dong()]),
    "draw": (-27, [("metalClick", 0, 0.3, 1.1), ("metalLatch", 0, 0.35, 1.25)]),
    "bang": (-6, [gunshot(1), gunshot(2, 120)]),
    "ping": (-24, [ricochet(), ricochet(3100)]),
    "zap": (-22, [zap(), zap(0.7, 11)]),
    "fall-apart": (-18, [
        [("impactMetal_heavy_001", 0, 0.6, 1.0, 0), ("impactPlate_medium_000", 0, 0.5, 1.1, 0.07), ("impactMetal_light_002", 0, 0.4, 1.2, 0.19), ("impactMetal_light_004", 0, 0.4, 1.4, 0.34), ("impactMetal_light_000", 0, 0.4, 1.6, 0.52)],
        [("impactMetal_heavy_003", 0, 0.6, 1.05, 0), ("impactPlate_medium_003", 0, 0.5, 1.2, 0.08), ("impactMetal_light_001", 0, 0.4, 1.3, 0.21), ("impactMetal_light_003", 0, 0.4, 1.5, 0.38), ("impactMetal_light_002", 0, 0.4, 1.7, 0.6)],
    ]),
    "boot": (-25, [boot()]),
    "smash": (-16, [
        [("impactMetal_heavy_002", 0, 0.6, 0.9, 0), ("impactGlass_heavy_001", 0, 0.6, 1.1, 0.01), ("impactPlate_heavy_001", 0, 0.5, 1.0, 0.05), ("impactMetal_light_003", 0, 0.4, 1.2, 0.2), ("impactGlass_light_002", 0, 0.5, 1.3, 0.3), ("impactMetal_light_001", 0, 0.4, 1.5, 0.42)],
        [("impactMetal_heavy_004", 0, 0.6, 0.85, 0), ("impactGlass_heavy_002", 0, 0.6, 1.0, 0.01), ("impactPlate_heavy_003", 0, 0.5, 1.1, 0.06), ("impactMetal_light_000", 0, 0.4, 1.3, 0.23), ("impactGlass_light_000", 0, 0.5, 1.2, 0.33), ("impactMetal_light_004", 0, 0.4, 1.6, 0.5)],
    ]),
    "car-alarm": (-30, [car_alarm()]),
    "flare-up": (-22, [flare_up()]),
    "crackle": (-31, [crackle(3), crackle(7), crackle(12)]),
    "fire-alarm": (-32, [fire_alarm()]),
    "hiss": (-27, [hiss(), hiss(1.2)]),
    "ring-lands": (-15, [[("impactWood_heavy_001", 0, 0.7, 0.55, 0), ("impactPlank_medium_001", 0, 0.6, 0.6, 0.02), ("impactMetal_heavy_000", 0, 0.7, 0.6, 0.04), ("impactMetal_light_002", 0, 0.4, 0.9, 0.22)]]),
    "ring-bell": (-21, [[("impactBell_heavy_000", 0, 1.2, 1.25, at) for at in (0, 0.24, 0.48)]]),
    "crowd": (-25, [crowd(1), crowd(4), crowd(9)]),
    "knockout": (-15, [[("impactPunch_heavy_001", 0, 0.6, 0.7, 0), ("impactPunch_heavy_003", 0, 0.5, 0.85, 0.02), ("impactWood_heavy_004", 0, 0.7, 0.6, 0.62), ("impactBell_heavy_002", 0, 1.2, 0.9, 0.03)]]),
    "coins": (-25, [coins(1), coins(2)]),
    "liftoff": (-16, [liftoff()]),
    "bag": (-24, [(f"impactPunch_medium_00{i}", 0, 0.35, 0.8) for i in (0, 2, 4)]),
    "saw": (-27, [saw()]),
    "bubbles": (-28, [bubbles(1), bubbles(2)]),
    "snore": (-29, [snore()]),
    "meow": (-24, [meow()]),
    "woof": (-22, [woof(), woof(170)]),
    "quack": (-24, [quack(), quack(3)]),
    "roar": (-21, [roar()]),
    "beeps": (-26, [happy_beeps()]),
}


def ffmpeg(arguments, data):
    return subprocess.run(["ffmpeg", "-v", "error", "-y", *arguments], input=data, stdout=subprocess.PIPE, check=True).stdout


def cut(recordings, name, start, length, pitch):
    """A piece of a recording, faded out at the end, as samples from -1 to 1."""
    steps = f"aresample={RATE},asetrate={RATE}*{pitch},aresample={RATE},atrim={start}:{start + length},asetpts=PTS-STARTPTS,areverse,afade=d=0.05,areverse"
    raw = ffmpeg(["-i", "-", "-af", steps, "-ac", "1", "-f", "f32le", "-"], recordings[name])
    return array.array("f", raw)


def samples_of(version, recordings):
    if isinstance(version, tuple):
        return cut(recordings, *version)
    if isinstance(version[0], float):
        return version
    parts = [(int(at * RATE), cut(recordings, *recording)) for *recording, at in version]
    out = [0.0] * max(first + len(samples) for first, samples in parts)
    for first, samples in parts:
        for i, sample in enumerate(samples):
            out[first + i] += sample
    return out


def loudest_tenth(samples):
    """How loud the loudest tenth of a second is, in dB."""
    step = RATE // 10
    powers = [sum(s * s for s in samples[i:i + step]) / step for i in range(0, max(1, len(samples) - step // 2), step // 2)]
    return 10 * math.log10(max(powers) + 1e-12)


def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    recordings = {}
    for pack in PACKS:
        with zipfile.ZipFile(source("kenney", pack)) as files:
            recordings.update({os.path.basename(n)[:-4]: files.read(n) for n in files.namelist() if n.endswith(".ogg")})
    for name, (level, versions) in SOUNDS.items():
        for number, version in enumerate(versions, 1):
            samples = samples_of(version, recordings)
            gain = level - loudest_tenth(samples)
            sound = ffmpeg(["-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-af", f"volume={gain:.1f}dB,alimiter=limit=0.9:level=0", "-b:a", "96k", "-f", "mp3", "-"],
                           array.array("f", samples).tobytes())
            with open(os.path.join(out, f"{name}-{number}.mp3"), "wb") as file:
                file.write(sound)
    print("BUILT", sum(len(v) for _, v in SOUNDS.values()), "sounds in", out)


if __name__ == "__main__":
    main()
