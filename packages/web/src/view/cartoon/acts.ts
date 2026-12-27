import { Sprite, Vector3, type Object3D, type SpriteMaterial } from "three";
import { between } from "./bits.ts";
import { COINS_SHAPE, coinsPaint, flashPaint, puffPaint, starPaint, wordPaint } from "./pictures.ts";

/** Something that plays for a moment and is gone. */
export interface Act {
  object: Object3D;
  seconds: number;
  /** `part` goes from 0 to 1. */
  play: (part: number) => void;
  strike: () => void;
}

function spriteAct(paint: SpriteMaterial, at: Vector3, seconds: number, play: (sprite: Sprite, part: number) => void): Act {
  const sprite = new Sprite(paint);
  sprite.position.copy(at);
  sprite.renderOrder = 10;
  return { object: sprite, seconds, play: (part) => play(sprite, part), strike: () => paint.dispose() };
}

/** Jumps up a little too big, stays to be read, and fades. */
export function word(text: string, at: Vector3): Act {
  const tilt = between(-0.15, 0.15);
  return spriteAct(wordPaint(text), at, 0.85, (sprite, part) => {
    const size = part < 0.12 ? 0.3 + (part / 0.12) * 0.95 : part < 0.22 ? 1.25 - (part - 0.12) * 2.5 : 1;
    sprite.scale.set(1.9 * size, 1.26 * size, 1);
    sprite.material.rotation = tilt;
    sprite.material.opacity = part < 0.7 ? 1 : (1 - part) / 0.3;
  });
}

/** What somebody just earned goes up from their head. */
export function coins(count: number, at: Vector3): Act {
  return spriteAct(coinsPaint(count), at, 1.9, (sprite, part) => {
    const size = 0.42 * Math.min(1, part * 9);
    sprite.scale.set(size * COINS_SHAPE, size, 1);
    sprite.position.set(at.x, at.y + 1.1 * (1 - (1 - part) ** 2), at.z);
    sprite.material.opacity = Math.min(1, (1 - part) * 3);
  });
}

export function twinkle(at: Vector3): Act {
  return spriteAct(starPaint(), at, 0.75, (sprite, part) => {
    sprite.scale.setScalar(1.7 * Math.sin(Math.PI * part) ** 2 + 0.01);
    sprite.material.rotation = part * 1.6;
  });
}

/** The fire out of a barrel, there and gone. */
export function flash(at: Vector3): Act {
  return spriteAct(flashPaint(), at, 0.14, (sprite, part) => {
    sprite.scale.setScalar(0.5 + 0.7 * Math.sin(Math.PI * Math.min(1, part * 1.6)));
    sprite.material.rotation = 0.4;
  });
}

/** Clouds that grow and thin out. */
export function puffs(at: Vector3, count: number, spread: number): Act[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * 2 * Math.PI + between(-0.4, 0.4);
    const away = new Vector3(Math.cos(angle) * spread, between(0.1, 0.6) * spread, Math.sin(angle) * spread);
    const size = between(0.5, 0.95) * Math.max(0.7, spread);
    return spriteAct(puffPaint(), at, between(0.5, 0.9), (sprite, part) => {
      const out = 1 - (1 - part) ** 3;
      sprite.position.copy(at).addScaledVector(away, out);
      sprite.scale.setScalar(size * (0.4 + out));
      sprite.material.opacity = 0.85 * (1 - part) ** 1.3;
    });
  });
}
