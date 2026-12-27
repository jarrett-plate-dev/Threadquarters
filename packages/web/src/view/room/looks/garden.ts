import { MeshStandardMaterial, type Mesh } from "three";
import type { Rect } from "../../../simulation/geometry.ts";
import { boxMesh, type Box } from "../../shared/boxes.ts";
import { paintable, repeatableRandom } from "../../shared/canvasTexture.ts";
import { laidOut, stain } from "./patterns.ts";

const PIXELS_PER_METRE = 60;
/** Half of how wide the path is, and the round place in the middle where a fire can be. */
const PATH = { half: 0.8, circle: 2.05 };
const GRAVEL = "#6d665b";
const FENCE = { height: 1.2, plank: 0.17, gap: 0.05, post: 2 };
const WOOD = ["#5d4029", "#674730", "#543923", "#6e4d33"];

/** Grass, and a gravel path from the room to the far side. */
export function meadow({ minX, maxX, minZ, maxZ }: Rect): MeshStandardMaterial {
  const [width, depth] = [maxX - minX, maxZ - minZ];
  const painting = paintable(width * PIXELS_PER_METRE, depth * PIXELS_PER_METRE);
  const { paint } = painting;
  const random = repeatableRandom(61);
  // From here on everything is in metres.
  paint.scale(PIXELS_PER_METRE, PIXELS_PER_METRE);
  paint.fillStyle = "#2f4a22";
  paint.fillRect(0, 0, width, depth);
  for (let patch = 0; patch < 90; patch++) stain(paint, random() * width, random() * depth, 0.5 + random() * 1.5, patch % 2 === 0 ? "86 120 44" : "18 44 26", 0.35);
  paint.lineCap = "round";
  for (let blade = 0; blade < 15000; blade++) {
    const [x, y] = [random() * width, random() * depth];
    paint.strokeStyle = `hsl(${84 + random() * 34} ${36 + random() * 20}% ${16 + random() * 22}% / 0.75)`;
    paint.lineWidth = 0.02 + random() * 0.015;
    paint.beginPath();
    paint.moveTo(x, y);
    paint.lineTo(x + (random() - 0.5) * 0.1, y - 0.06 - random() * 0.1);
    paint.stroke();
  }
  for (let flower = 0; flower < 150; flower++) {
    const [x, y] = [random() * width, random() * depth];
    paint.fillStyle = ["#e8e2cf", "#e6c04e", "#c98ab8"][flower % 3]!;
    for (let petal = 0; petal < 4; petal++) dot(paint, x + 0.028 * Math.cos((petal * Math.PI) / 2), y + 0.028 * Math.sin((petal * Math.PI) / 2), 0.022);
  }
  gravelPath(paint, width / 2, depth, random);
  // A row of flat stones where the floor stops.
  for (let x = 0; x < width; ) {
    const long = 0.3 + random() * 0.25;
    paint.fillStyle = `hsl(34 8% ${26 + random() * 12}%)`;
    paint.fillRect(x + 0.01, 0, long - 0.02, 0.2);
    x += long;
  }
  return new MeshStandardMaterial({ map: laidOut(painting, width, depth), roughness: 0.95 });
}

function dot(paint: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  paint.beginPath();
  paint.arc(x, y, radius, 0, 2 * Math.PI);
  paint.fill();
}

function gravelPath(paint: CanvasRenderingContext2D, middle: number, depth: number, random: () => number): void {
  const isOnPath = (x: number, y: number, more = 0) => Math.abs(x - middle) < PATH.half + more || Math.hypot(x - middle, y - depth / 2) < PATH.circle + more;
  paint.fillStyle = "#1d2a18";
  outline(paint, middle, depth, 0.1);
  paint.fillStyle = GRAVEL;
  outline(paint, middle, depth, 0);
  for (let stone = 0; stone < 9000; stone++) {
    const [x, y] = [middle + (random() - 0.5) * 2 * PATH.circle, random() * depth];
    if (!isOnPath(x, y, -0.03)) continue;
    paint.fillStyle = `hsl(${28 + random() * 20} ${6 + random() * 10}% ${24 + random() * 38}%)`;
    dot(paint, x, y, 0.014 + random() * 0.024);
  }
  // Stones along both edges.
  for (let y = 0.12; y < depth; y += 0.27) {
    const across = Math.abs(y - depth / 2);
    const half = across < PATH.circle ? Math.max(PATH.half, Math.sqrt(PATH.circle ** 2 - across ** 2)) : PATH.half;
    for (const side of [-1, 1]) {
      paint.fillStyle = `hsl(34 8% ${36 + random() * 16}%)`;
      paint.beginPath();
      paint.ellipse(middle + side * half, y, 0.1 + random() * 0.03, 0.1 + random() * 0.04, random(), 0, 2 * Math.PI);
      paint.fill();
    }
  }
}

function outline(paint: CanvasRenderingContext2D, middle: number, depth: number, more: number): void {
  paint.fillRect(middle - PATH.half - more, 0, (PATH.half + more) * 2, depth);
  dot(paint, middle, depth / 2, PATH.circle + more);
}

/** Longer grass where no mower comes: along the edges. */
export function unmown({ minX, maxX, minZ, maxZ }: Rect): Mesh {
  const random = repeatableRandom(77);
  const alongSides = Array.from({ length: 60 }, (_, index) => ({ x: index % 2 === 0 ? minX + 0.1 + random() * 0.6 : maxX - 0.1 - random() * 0.6, z: minZ + 0.2 + random() * (maxZ - minZ - 0.4) }));
  const alongFront = Array.from({ length: 90 }, () => ({ x: minX + 0.2 + random() * (maxX - minX - 0.4), z: maxZ - 0.08 - random() ** 2 * 0.6 })).filter(({ x }) => Math.abs(x) > PATH.half + 0.2);
  return boxMesh([...alongSides, ...alongFront].flatMap(({ x, z }) => tuft(x, z, random)));
}

function tuft(x: number, z: number, random: () => number): Box[] {
  const blades = Array.from({ length: 4 }, (): Box => {
    const height = 0.12 + random() * 0.2;
    return { size: [0.022, height, 0.012], at: [x + (random() - 0.5) * 0.16, height / 2, z + (random() - 0.5) * 0.12], color: ["#4f7a33", "#6a9140", "#3b6129"][Math.floor(random() * 3)]!, tilt: (random() - 0.5) * 0.7 };
  });
  if (random() > 0.25) return blades;
  const height = 0.26 + random() * 0.1;
  const color = random() < 0.5 ? "#e6c04e" : "#d98bb4";
  return [...blades, { size: [0.014, height, 0.014], at: [x, height / 2, z], color: "#4f7a33" }, { size: [0.07, 0.05, 0.07], at: [x, height, z], color }];
}

/** On both sides, where the walls stop. */
export function fence({ minX, maxX, minZ, maxZ }: Rect): Mesh {
  const random = repeatableRandom(15);
  const { height, plank, gap, post } = FENCE;
  const planks = Math.floor((maxZ - minZ) / (plank + gap));
  const posts = Math.round((maxZ - minZ) / post) + 1;
  return boxMesh(
    [minX, maxX].flatMap((x) => {
      const out = Math.sign(x);
      return [
        ...Array.from({ length: planks }, (_, index): Box => {
          const tall = height - 0.05 + random() * 0.09;
          return { size: [0.035, tall, plank], at: [x + out * 0.05, tall / 2 + 0.03, minZ + (index + 0.5) * ((maxZ - minZ) / planks)], color: WOOD[Math.floor(random() * WOOD.length)]! };
        }),
        ...[0.34, 0.92].map((y): Box => ({ size: [0.05, 0.1, maxZ - minZ], at: [x + out * 0.09, y, (minZ + maxZ) / 2], color: "#46301f" })),
        ...Array.from({ length: posts }, (_, index): Box => ({ size: [0.13, height + 0.18, 0.13], at: [x + out * 0.1, (height + 0.18) / 2, minZ + 0.08 + index * ((maxZ - minZ - 0.16) / (posts - 1))], color: "#4a3221" })),
        ...Array.from({ length: posts }, (_, index): Box => ({ size: [0.18, 0.05, 0.18], at: [x + out * 0.1, height + 0.2, minZ + 0.08 + index * ((maxZ - minZ - 0.16) / (posts - 1))], color: "#6e4d33" })),
      ];
    }),
  );
}
