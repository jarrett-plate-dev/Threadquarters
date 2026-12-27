"""What the pets of the office have to say, worked out by formula like everything in cartoon.py."""
import math

from cartoon import breath, mix, tone


def _throat(seconds, pitch_at, mouth_at, loudness_at, rasp=0.0, voices=22):
    """A voice: overtones, of which those around the shape of the mouth are the loudest. mouth_at gives that in Hz, twice."""
    layers = []
    for n in range(1, voices + 1):
        def level(part, n=n):
            pitch = n * pitch_at(part)
            low, high = mouth_at(part)
            return loudness_at(part) * (0.05 / n + math.exp(-((pitch - low) / 190) ** 2) + 0.5 * math.exp(-((pitch - high) / 260) ** 2))
        layers.append((0, tone(seconds, lambda part, n=n: n * pitch_at(part), level)))
    if rasp:
        layers.append((0, breath(seconds, lambda part: mouth_at(part)[0], lambda part: rasp * loudness_at(part), 0.6, 41)))
    return mix(*layers)


def meow():
    return _throat(
        0.75,
        lambda part: 520 + 260 * math.sin(math.pi * part ** 0.7) - 90 * part,
        lambda part: (700 + 700 * math.sin(math.pi * part), 1900 - 500 * part),
        lambda part: min(1, part * 9) * (1 - part) ** 0.7,
        voices=8,
    )


def woof(pitch=210):
    bark = _throat(0.2, lambda part: pitch * (1.35 - 0.7 * part), lambda part: (620 - 200 * part, 1300), lambda part: min(1, part * 22) * (1 - part) ** 1.3, 0.8, 9)
    return mix((0, bark), (0.27, [0.85 * s for s in bark]))


def quack(times=2):
    """Mostly nose."""
    one = _throat(0.17, lambda part: 300 - 70 * part, lambda part: (1150 - 250 * part, 2350), lambda part: min(1, part * 20) * (1 - part) ** 0.6, 0.15, 14)
    return mix(*[(0.21 * i, [(1 - 0.15 * i) * s for s in one]) for i in range(times)])


def roar():
    """As frightening as one gets at this size."""
    return _throat(
        0.95,
        lambda part: (165 + 60 * math.sin(math.pi * part)) * (1 + 0.09 * math.sin(2 * math.pi * 31 * part)),
        lambda part: (520 + 420 * math.sin(math.pi * part), 1500),
        lambda part: min(1, part * 8) * (1 - part) ** 0.8,
        1.4, 14,
    )


def happy_beeps():
    """A vacuum cleaner that feels appreciated."""
    return mix(*[(at, tone(0.09, lambda part, p=pitch: p * (1 + 0.25 * part), lambda part: math.sin(math.pi * part) ** 0.5, ((1, 1.0), (3, 0.2)))) for at, pitch in ((0, 880), (0.12, 1175), (0.24, 1568))])
