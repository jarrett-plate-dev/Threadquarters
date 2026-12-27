import { CanvasTexture, SRGBColorSpace } from "three";

export interface Painting {
  texture: CanvasTexture;
  paint: CanvasRenderingContext2D;
}

export function paintable(width: number, height: number): Painting {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return { texture, paint: canvas.getContext("2d")! };
}

/** Random, but the same on every visit. */
export function repeatableRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}
