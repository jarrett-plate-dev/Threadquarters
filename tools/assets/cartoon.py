"""The sounds of a cartoon, worked out by formula: slide whistle, spring, twinkle, pop, bell, alarms, fire and a crowd.

Each function gives samples from -1 to 1. Written for the office, so there is nobody to ask for permission.
"""
import math
import random

RATE = 44100


def tone(seconds, pitch_at, loudness_at, overtones=((1, 1.0),)):
    """pitch_at in Hz and loudness_at from 0 to 1 are functions of the part of the sound that has passed, 0 to 1."""
    samples, turns = [], 0.0
    count = int(seconds * RATE)
    for i in range(count):
        part = i / count
        turns += pitch_at(part) / RATE
        samples.append(loudness_at(part) * sum(level * math.sin(2 * math.pi * turns * times) for times, level in overtones))
    return samples


def mix(*layers):
    """Each layer is (starts at, samples)."""
    out = [0.0] * max(int(at * RATE) + len(samples) for at, samples in layers)
    for at, samples in layers:
        first = int(at * RATE)
        for i, sample in enumerate(samples):
            out[first + i] += sample
    return out


def swell(attack, release):
    return lambda part: min(1.0, part / attack, (1 - part) / release)


def slide_whistle(first, last, seconds):
    """Up when somebody flies, down when they slide."""
    def pitch(part):
        return first * (last / first) ** (part ** 0.8) * (1 + 0.012 * math.sin(2 * math.pi * 7 * part * seconds))

    air = random.Random(4)
    whistle = tone(seconds, pitch, swell(0.06, 0.25), ((1, 1.0), (2, 0.12), (3, 0.05)))
    return [sample + 0.02 * air.uniform(-1, 1) * min(1, 8 * (1 - i / len(whistle))) for i, sample in enumerate(whistle)]


def spring(pitch=170, seconds=0.75):
    """Boing."""
    return tone(
        seconds,
        lambda part: pitch * (1.9 - 0.9 * min(1, part * 9)) * (1 + 0.28 * (1 - part) * math.sin(2 * math.pi * (17 - 5 * part) * part * seconds)),
        lambda part: min(1, part * 60) * (1 - part) ** 1.7,
        ((1, 1.0), (2, 0.5), (3, 0.35), (5, 0.12)),
    )


def bell(pitch, seconds):
    return tone(seconds, lambda _: pitch, lambda part: min(1, part * 200) * math.exp(-5.5 * part), ((1, 1.0), (2.76, 0.35), (5.4, 0.12)))


def twinkle():
    return mix(*[(0.07 * i, [0.7 * s for s in bell(pitch, 0.55)]) for i, pitch in enumerate((2093, 2637, 3136, 4186))])


def pop(pitch=330):
    return tone(0.11, lambda part: pitch * (1 + 2.4 * part), lambda part: min(1, part * 25) * (1 - part) ** 1.5, ((1, 1.0), (2, 0.2)))


def whoosh(seconds=0.34):
    """Noise through a narrow gap that opens and closes."""
    noise, low, band, out = random.Random(2), 0.0, 0.0, []
    count = int(seconds * RATE)
    for i in range(count):
        part = i / count
        cut = 2 * math.sin(math.pi * (350 + 1500 * math.sin(math.pi * part) ** 2) / RATE)
        high = noise.uniform(-1, 1) - low - 0.55 * band
        band += cut * high
        low += cut * band
        out.append(band * math.sin(math.pi * part) ** 1.5)
    return out


def breath(seconds, cut_at, loudness_at, narrow=0.55, seed=2):
    """Noise through a gap: cut_at in Hz is where it lets through most."""
    noise, low, band, out = random.Random(seed), 0.0, 0.0, []
    count = int(seconds * RATE)
    for i in range(count):
        part = i / count
        cut = 2 * math.sin(math.pi * cut_at(part) / RATE)
        high = noise.uniform(-1, 1) - low - narrow * band
        band += cut * high
        low += cut * band
        out.append(band * loudness_at(part))
    return out


def flare_up():
    """Something catches fire: it breathes in, and there it is."""
    rush = breath(0.9, lambda part: 260 + 1500 * math.sin(math.pi * min(1, part * 1.6)) ** 2, lambda part: min(1, part * 7) * (1 - part) ** 1.4, 0.9)
    rumble = breath(0.9, lambda _: 120, lambda part: min(1, part * 5) * (1 - part), 0.5, 8)
    return mix((0, rush), (0, [0.9 * s for s in rumble]))


def crackle(seed):
    """A few splinters that snap."""
    chance = random.Random(seed)
    snap = lambda: breath(chance.uniform(0.01, 0.035), lambda _, cut=chance.uniform(1400, 5200): cut, lambda part: (1 - part) ** 3, 0.8, chance.randrange(999))  # noqa: E731
    return mix(*[(chance.uniform(0, 0.5), [chance.uniform(0.3, 1) * s for s in snap()]) for _ in range(9)])


def hiss(seconds=1.4):
    """Water or foam on something hot."""
    return breath(seconds, lambda part: 5200 - 1800 * part, lambda part: min(1, part * 12) * (1 - part) ** 0.8, 1.2, 6)


def fire_alarm():
    """Three beeps that get on your nerves."""
    beep = tone(0.13, lambda _: 2350, swell(0.05, 0.1), ((1, 1.0), (2, 0.25), (3, 0.2)))
    return mix(*[(0.2 * i, beep) for i in range(3)])


def car_alarm():
    """Down in the street, where something landed on a roof."""
    wail = tone(0.9, lambda part: 620 + 560 * abs(1 - 2 * ((part * 3) % 1)), swell(0.03, 0.05), ((1, 1.0), (2, 0.4), (3, 0.3)))
    yelp = tone(0.8, lambda part: 700 if int(part * 8) % 2 else 980, swell(0.03, 0.2), ((1, 1.0), (2, 0.4), (3, 0.3)))
    return mix((0, wail), (0.95, yelp))


def crowd(seed, seconds=1.7):
    """A few dozen people who like what they see: open throats that go up and down, and clapping."""
    chance = random.Random(seed)

    def voice():
        length, pitch, lift = chance.uniform(0.6, 1.3), chance.choice((1, 2)) * chance.uniform(120, 210), chance.uniform(1.15, 1.6)
        shake, depth = chance.uniform(4, 7), chance.uniform(0.01, 0.03)
        # The mouth goes from "o" to "a": what lies around it is louder than the rest.
        mouth = chance.uniform(620, 900)
        overtones = tuple((n, 0.12 / n + math.exp(-(((n * pitch * 1.25) - mouth) / 260) ** 2) + 0.35 * math.exp(-(((n * pitch * 1.25) - 1250) / 260) ** 2)) for n in range(1, 13))
        rises = lambda part: pitch * (1 + (lift - 1) * math.sin(math.pi * min(1, part * 1.25)) ** 0.7) * (1 + depth * math.sin(2 * math.pi * shake * part * length))  # noqa: E731
        return tone(length, rises, lambda part: min(1, part * 9) * (1 - part) ** 0.9, overtones)

    def clap():
        return breath(0.03, lambda _, cut=chance.uniform(900, 2300): cut, lambda part: (1 - part) ** 2, 0.7, chance.randrange(9999))

    voices = [(chance.uniform(0, seconds - 1.3) if i > 6 else chance.uniform(0, 0.12), [chance.uniform(0.25, 0.6) * s for s in voice()]) for i in range(26)]
    claps = [(chance.uniform(0.1, seconds - 0.1), [chance.uniform(0.5, 1.6) * s for s in clap()]) for _ in range(70)]
    return mix(*voices, *claps)


def ding_dong():
    """The timer is up. Two friendly notes, twice."""
    notes = [(0, 1047), (0.32, 1319), (1.0, 1047), (1.32, 1319)]
    return mix(*[(at, bell(pitch, 1.5)) for at, pitch in notes])


def gunshot(seed=1, pitch=135):
    """A big revolver indoors, the one thing here that isn't funny by itself: the crack, the blow behind it, and the room that answers.

    Everything together is far too much, and pushed back below 1. That is what makes it sound loud, and not just turned up.
    """
    chance = random.Random(seed)
    fades = lambda seconds, half: lambda part: 0.5 ** (part * seconds / half)  # noqa: E731
    crack = [chance.uniform(-1, 1) * 0.5 ** (i / (0.0035 * RATE)) for i in range(int(0.04 * RATE))]
    blast = breath(0.4, lambda part: 1300 * 0.5 ** (part * 8) + 420, fades(0.4, 0.032), 1.2, seed)
    blow = tone(0.3, lambda part: pitch * 0.5 ** (part * 4) + 40, lambda part: min(1, part * 200) * 0.5 ** (part * 0.3 / 0.035) * (1 - part), ((1, 1.0), (2, 0.3)))
    walls = [(at, [level * s for s in crack]) for at, level in ((0.011, 0.55), (0.019, 0.5), (0.031, 0.4), (0.046, 0.3), (0.068, 0.22))]
    room = breath(1.6, lambda part: 1700 * 0.5 ** (part * 3) + 260, lambda part: min(1, part * 60) * 0.5 ** (part * 1.6 / 0.17) * (1 - part), 1.1, seed + 50)
    everything = mix((0, [2.4 * s for s in crack]), (0, [4.6 * s for s in blast]), (0.001, [1.1 * s for s in blow]), (0.012, [1.1 * s for s in room]), *walls)
    return [math.tanh(1.6 * s) for s in everything]


def ricochet(first=2600):
    """Ping, and away it goes."""
    return tone(
        0.7,
        lambda part: first * (1 - 0.62 * part ** 0.6) * (1 + 0.02 * math.sin(2 * math.pi * 24 * part)),
        lambda part: min(1, part * 300) * (1 - part) ** 2.2,
        ((1, 1.0), (2.02, 0.3), (3.1, 0.12)),
    )


def zap(seconds=0.75, seed=5):
    """A short circuit: a buzz that stutters."""
    chance = random.Random(seed)
    steps = 26
    pitches = [chance.choice((90, 120, 180, 240, 700)) for _ in range(steps)]
    levels = [chance.choice((0, 0.5, 0.8, 1)) for _ in range(steps)]
    at = lambda values: lambda part: values[min(steps - 1, int(part * steps))]  # noqa: E731
    return tone(seconds, at(pitches), lambda part: at(levels)(part) * (1 - part) ** 0.6, tuple((n, 1 / n) for n in (1, 3, 5, 7, 9, 11)))


def boot():
    """A computer that is itself again."""
    return mix(*[(0.13 * i, [0.8 * s for s in tone(0.2, lambda _, p=pitch: p, swell(0.05, 0.4), ((1, 1.0), (3, 0.15)))]) for i, pitch in enumerate((392, 523, 784))])


def coins(seed=1):
    """Two or three of them, on a counter."""
    chance = random.Random(seed)
    return mix(*[(at, [0.6 * s for s in bell(pitch * chance.uniform(0.98, 1.02), 0.4)]) for at, pitch in ((0, 2489), (0.075, 3322), (0.16, 2960)[:2 + seed % 2])])


def saw(pulls=2):
    """There and back through a plank, and back is softer."""
    pull = breath(0.26, lambda part: 1500 + 1300 * part, lambda part: min(1, part * 8) * (1 - part) ** 0.6 * (0.6 + 0.4 * math.sin(2 * math.pi * 34 * part)), 0.7, 11)
    back = breath(0.22, lambda part: 1900 - 700 * part, lambda part: 0.4 * math.sin(math.pi * part), 0.8, 12)
    return mix(*[(0.52 * i, pull) for i in range(pulls)], *[(0.52 * i + 0.27, back) for i in range(pulls)])


def bubbles(seed=1):
    """Something in a flask that shouldn't be mixed."""
    chance = random.Random(seed)
    return mix(*[(chance.uniform(0, 0.75), [chance.uniform(0.3, 1) * s for s in pop(chance.uniform(240, 760))]) for _ in range(11)])


def liftoff(seconds=6.5):
    """A rocket leaves by the ceiling: it coughs, it roars, and it is gone."""
    roar = breath(seconds, lambda part: 180 + 900 * min(1, part * 2.5) - 500 * part, lambda part: min(1, part * 6) * (1 - part) ** 1.3, 1.0, 21)
    belly = breath(seconds, lambda _: 75, lambda part: min(1, part * 5) * (1 - part) ** 1.1, 0.35, 22)
    return mix((0, [1.1 * s for s in roar]), (0, [1.6 * s for s in belly]), (0.1, crackle(5)), (0.5, crackle(8)), (1.0, crackle(9)))


def snore():
    """In, and out again with a whistle."""
    breathe_in = breath(1.0, lambda part: 260 + 160 * part, lambda part: math.sin(math.pi * part) ** 0.8 * (0.45 + 0.55 * (math.sin(2 * math.pi * 27 * part) > 0)), 0.5, 31)
    out = tone(0.8, lambda part: 900 - 260 * part, lambda part: 0.16 * math.sin(math.pi * part) ** 1.5, ((1, 1.0), (2, 0.1)))
    return mix((0, breathe_in), (1.25, out))
