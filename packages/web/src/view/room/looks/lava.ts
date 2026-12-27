import { MeshStandardMaterial, type Texture } from "three";
import { paintable, repeatableRandom } from "../../shared/canvasTexture.ts";
import { laidOut } from "./patterns.ts";

/** Each of them is worked out one by one, so not too many. */
const PIXELS = 512;
const METRES = 9;
/** Slabs of crust along each side of the drawing. */
const SLABS = 8;

const time = { value: 0 };

/** Moves the heat through the cracks. */
export function heatUp(seconds: number): void {
  time.value += seconds;
}

/** A dark crust with something hot below. The heat drifts through the cracks in slow waves. */
export function lava(): MeshStandardMaterial {
  const { crust, cracks } = paintCrust();
  const material = new MeshStandardMaterial({ map: crust, emissiveMap: cracks, emissive: "#ffffff", emissiveIntensity: 1.1, roughness: 0.85 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float time;").replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
      vec2 metres = vEmissiveMapUv * ${METRES.toFixed(1)};
      float swell = sin(metres.x * 0.9 + time * 0.35 + 1.6 * sin(metres.y * 0.6 - time * 0.22));
      swell *= sin(metres.y * 0.8 - time * 0.28 + 1.4 * sin(metres.x * 0.5 + time * 0.17));
      float heat = smoothstep(-0.75, 0.95, swell + 0.12 * sin(time * 1.3));
      totalEmissiveRadiance *= vec3(0.12 + 0.95 * heat, 0.04 + 0.9 * heat * heat, heat * heat);`,
    );
  };
  return material;
}

/** Slabs around scattered points. A crack runs wherever two points are equally far away. */
function paintCrust(): { crust: Texture; cracks: Texture } {
  const random = repeatableRandom(31);
  const points = Array.from({ length: SLABS * SLABS }, () => ({ x: 0.12 + random() * 0.76, y: 0.12 + random() * 0.76, light: random() }));
  const [crust, cracks] = [new ImageData(PIXELS, PIXELS), new ImageData(PIXELS, PIXELS)];
  const slab = PIXELS / SLABS;
  for (let row = 0; row < PIXELS; row++) {
    for (let column = 0; column < PIXELS; column++) {
      // A little shaky, or the cracks are as straight as a ruler.
      const x = column / slab + wobble(row, column);
      const y = row / slab + wobble(column, row + PIXELS / 5);
      const cellX = Math.floor(x);
      const cellY = Math.floor(y);
      let nearest = 9;
      let second = 9;
      let light = 0;
      for (let cy = cellY - 1; cy <= cellY + 1; cy++) {
        for (let cx = cellX - 1; cx <= cellX + 1; cx++) {
          const point = points[((cy + SLABS) % SLABS) * SLABS + ((cx + SLABS) % SLABS)]!;
          const away = (cx + point.x - x) ** 2 + (cy + point.y - y) ** 2;
          if (away < nearest) {
            second = nearest;
            nearest = away;
            light = point.light;
          } else if (away < second) second = away;
        }
      }
      const toCrack = Math.sqrt(second) - Math.sqrt(nearest);
      const glow = Math.exp(-((toCrack / 0.038) ** 2));
      const halo = Math.exp(-toCrack / 0.13) * 0.16;
      const stone = 24 + light * 13 + random() * 9 - 12 * Math.exp(-toCrack / 0.05) + 7 * Math.exp(-(((toCrack - 0.16) / 0.06) ** 2));
      const at = (row * PIXELS + column) * 4;
      crust.data[at] = stone * 1.12;
      crust.data[at + 1] = stone * 0.96;
      crust.data[at + 2] = stone * 0.94;
      crust.data[at + 3] = 255;
      cracks.data[at] = 255 * (glow + halo * 1.5);
      cracks.data[at + 1] = 255 * (glow * 0.5 + halo * 0.35);
      cracks.data[at + 2] = 255 * glow * 0.1;
      cracks.data[at + 3] = 255;
    }
  }
  return { crust: textureOf(crust), cracks: textureOf(cracks) };
}

/** In slabs. Comes back to where it began at the edge of the drawing. */
function wobble(along: number, across: number): number {
  const turn = (2 * Math.PI) / PIXELS;
  return 0.055 * Math.sin(along * turn * 9 + 2 * Math.sin(across * turn * 4)) + 0.023 * Math.sin(along * turn * 31 + across * turn * 11);
}

function textureOf(picture: ImageData): Texture {
  const painting = paintable(PIXELS, PIXELS);
  painting.paint.putImageData(picture, 0, 0);
  return laidOut(painting, METRES);
}
