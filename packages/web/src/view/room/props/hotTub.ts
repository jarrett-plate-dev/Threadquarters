import { CircleGeometry, Group, Mesh, MeshStandardMaterial } from "three";
import { between } from "../../cartoon/bits.ts";
import { Flying, MATT, MISTY, PUFF } from "./flying.ts";
import { isInUse, type Prop } from "./prop.ts";
import { box, hoop, merged, solid, tube, type Part } from "../../shared/shapes.ts";

const TUB = { radius: 1.13, inside: 0.99, rim: 0.75, water: 0.62 };
const PLANKS = ["#8a5f3c", "#7d5534", "#946844"];
const STEEL = "#9aa1a8";

/** Each second. It always steams a little, and with people in it the bubbles are on. */
const BUBBLES = { empty: 5, full: 60 };
const PUFFS = { empty: 1.6, full: 4 };

export function buildHotTub(): Prop {
  const water = new Mesh(new CircleGeometry(TUB.inside, 28).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: "#3fb5c4", emissive: "#1f7f92", emissiveIntensity: 0.8, roughness: 0.5, transparent: true, opacity: 0.86 }));
  water.position.y = TUB.water;
  const bubbles = new Flying({ shape: PUFF, paint: MATT, count: 70, gravity: 0, sizeAt: (part) => Math.sin(Math.PI * part), colors: ["#eefafc", "#d5f1f5"] });
  const steam = new Flying({ shape: PUFF, paint: MISTY, count: 14, gravity: -0.05, drag: 0.3, sizeAt: (part) => Math.sin(Math.PI * part) ** 0.7, colors: ["#e8eef2"] });
  bubbles.object.receiveShadow = false;
  let time = 0;
  return {
    object: new Group().add(solid(merged(tub())), water, bubbles.object, steam.object),
    update(seconds, doing) {
      time += seconds;
      const isFull = isInUse(doing);
      water.position.y = TUB.water + (isFull ? Math.sin(time * 7) * 0.006 : 0);
      for (let left = bubbles.due(seconds, isFull ? BUBBLES.full : BUBBLES.empty); left > 0; left--) {
        const [angle, away] = [between(0, 2 * Math.PI), Math.sqrt(Math.random()) * (TUB.inside - 0.08)];
        bubbles.launch(Math.cos(angle) * away, TUB.water, Math.sin(angle) * away, 0, 0.015, 0, between(0.05, 0.13), between(0.5, 1.1));
      }
      for (let left = steam.due(seconds, isFull ? PUFFS.full : PUFFS.empty); left > 0; left--)
        steam.launch(between(-0.6, 0.6), TUB.water + 0.12, between(-0.6, 0.6), between(-0.08, 0.08), between(0.25, 0.45), between(-0.08, 0.08), between(0.16, 0.32), between(1.6, 2.6));
      bubbles.update(seconds);
      steam.update(seconds);
    },
  };
}

function tub(): Part[] {
  const { radius, inside, rim } = TUB;
  const staves = 28;
  const middle = (radius + inside) / 2;
  return [
    ...Array.from({ length: staves }, (_, index) => {
      const angle = (index / staves) * 2 * Math.PI;
      return box(PLANKS[index % PLANKS.length]!, [0.245, rim - 0.05, radius - inside - 0.05], [Math.sin(angle) * middle, (rim - 0.05) / 2, Math.cos(angle) * middle], { turn: [0, angle, 0] });
    }),
    ...Array.from({ length: staves }, (_, index) => {
      const angle = ((index + 0.5) / staves) * 2 * Math.PI;
      return box(index % 2 ? "#a87a50" : "#9d7048", [0.25, 0.055, radius - inside + 0.02], [Math.sin(angle) * (middle - 0.01), rim - 0.0275, Math.cos(angle) * (middle - 0.01)], { turn: [0, angle, 0] });
    }),
    ...[0.18, 0.52].map((y) => hoop(STEEL, radius - 0.018, 0.035, [0, y, 0], { sides: 28 })),
    // The bench under water, that they sit on.
    tube("#2b7f8e", inside, 0.02, [0, 0.1, 0], { sides: 28 }),
    hoop("#4aa7b5", inside - 0.24, 0.42, [0, 0.24, 0], { sides: 28 }),
    // A towel over the rim, and something to drink.
    box("#c9604a", [0.34, 0.016, 0.2], [0.42, rim + 0.012, 0.98], { turn: [0, 0.4, 0] }),
    box("#c9604a", [0.34, 0.36, 0.016], [0.465, rim - 0.17, 1.075], { turn: [0, 0.4, 0] }),
    box("#e6dfcc", [0.345, 0.04, 0.018], [0.466, rim - 0.28, 1.077], { turn: [0, 0.4, 0] }),
    tube("#ffb35a", [0.035, 0.022], 0.1, [-0.5, rim + 0.05, 0.93], { sides: 8 }),
    tube("#8fd36a", [0.035, 0.022], 0.1, [-0.62, rim + 0.05, 0.86], { sides: 8 }),
  ];
}
