import { Group, InstancedMesh, Matrix4 } from "three";
import { PIECES } from "../../../simulation/pieces.ts";
import { between } from "../../cartoon/bits.ts";
import { approach } from "../../shared/easing.ts";
import { BRIGHT, Flying, PUFF } from "./flying.ts";
import { isInUse, type Prop } from "./prop.ts";
import { box, GLOWING_COPIES, lump, merged, placed, pools, rod, shining, solid, tube, type Part } from "../../shared/shapes.ts";

const BARK = "#5d4029";
const CUT = "#c9a06a";
const STONES = ["#7d7c79", "#6a6b6e", "#8c8880"];

/** Where each flame stands, how big it is, and how fast it flickers. */
const FLAMES = [[0, 0, 1, 7.3], [0.11, 0.06, 0.72, 9.1], [-0.1, 0.07, 0.66, 8.2], [0.03, -0.1, 0.78, 10.4], [-0.06, -0.05, 0.6, 11.7], [0.05, 0.12, 0.5, 9.9]] as const;
/** A small fire while nobody is there, and a big one for company. */
const HEAT = { alone: 0.72, together: 1.1 };
const SPARKS_PER_SECOND = 7;

const place = new Matrix4();

export function buildCampfire(): Prop {
  const seats = (PIECES["campfire"]!.uses ?? []).flatMap(({ at }) => placed(log(), [at.x, 0, at.z], at.facing));
  const flames = new InstancedMesh(merged(flame()), GLOWING_COPIES, FLAMES.length);
  flames.frustumCulled = false;
  const light = shining(pools("#c9602a", 1.5, [0, 0.015, 0]));
  const sparks = new Flying({ shape: PUFF, paint: BRIGHT, count: 14, gravity: -0.4, drag: 0.4, sizeAt: (part) => 1 - part, colors: ["#ffb03a", "#ff7a2a", "#ffd873"] });
  let [time, heat]: [number, number] = [0, HEAT.alone];
  return {
    object: new Group().add(solid(merged([...hearth(), ...seats])), flames, light, sparks.object),
    update(seconds, doing) {
      time += seconds;
      heat = approach(heat, isInUse(doing) ? HEAT.together : HEAT.alone, 1.5, seconds);
      for (let index = 0; index < FLAMES.length; index++) {
        const [x, z, size, speed] = FLAMES[index]!;
        const flicker = 0.82 + 0.18 * Math.sin(time * speed + index * 2) * Math.sin(time * speed * 0.37 + index);
        const lean = Math.sin(time * speed * 0.5 + index) * 0.03;
        place.makeScale(size * heat, size * heat * flicker, size * heat);
        flames.setMatrixAt(index, place.setPosition(x + lean, 0.1, z));
      }
      flames.instanceMatrix.needsUpdate = true;
      light.scale.setScalar(heat * (0.94 + 0.06 * Math.sin(time * 11) * Math.sin(time * 4.3)));
      for (let left = sparks.due(seconds, SPARKS_PER_SECOND * heat); left > 0; left--)
        sparks.launch(between(-0.15, 0.15), 0.4, between(-0.15, 0.15), between(-0.2, 0.2), between(0.5, 1.1), between(-0.2, 0.2), between(0.02, 0.045), between(0.8, 1.5));
      sparks.update(seconds);
    },
  };
}

/** Red outside and nearly white inside, like the paper flames on a desk. The camera is above it, so inside is drawn a little in front. */
const flame = (): Part[] => [
  tube("#e2501c", [0, 0.15], 0.62, [0, 0.29, -0.02], { sides: 7 }),
  tube("#ff8a1f", [0, 0.12], 0.46, [0, 0.23, 0.045], { sides: 7 }),
  tube("#ffd24a", [0, 0.085], 0.3, [0, 0.17, 0.095], { sides: 6 }),
];

function hearth(): Part[] {
  const count = 11;
  return [
    tube("#231a16", 0.36, 0.02, [0, 0.01, 0], { sides: 16 }),
    ...Array.from({ length: count }, (_, index) => {
      const angle = (index / count) * 2 * Math.PI;
      return lump(STONES[index % STONES.length]!, [0.105, 0.09, 0.09], [Math.cos(angle) * 0.345, 0.06, Math.sin(angle) * 0.345], { turn: [index, index * 2, 0] });
    }),
    ...[0.3, 1.35, 2.4].map((angle) => {
      const [x, z] = [Math.cos(angle) * 0.27, Math.sin(angle) * 0.27];
      return rod(BARK, 0.045, [-x, 0.06, -z], [x, 0.17, z], { sides: 6 });
    }),
    ...[0.9, 2.9, 4.8].map((angle) => lump("#ff6a24", 0.05, [Math.cos(angle) * 0.16, 0.05, Math.sin(angle) * 0.16])),
  ];
}

/** To sit on, so it lies across. */
function log(): Part[] {
  const [radius, long] = [0.215, 0.62];
  const middle = radius + 0.01;
  return [
    tube(BARK, radius, long, [0, middle, 0], { turn: [0, 0, Math.PI / 2], sides: 9 }),
    tube(CUT, radius * 0.84, long + 0.012, [0, middle, 0], { turn: [0, 0, Math.PI / 2], sides: 9 }),
    tube(BARK, radius * 0.4, long + 0.018, [0, middle, 0], { turn: [0, 0, Math.PI / 2], sides: 9 }),
    tube(CUT, radius * 0.28, long + 0.024, [0, middle, 0], { turn: [0, 0, Math.PI / 2], sides: 9 }),
    // Worn flat on top.
    box("#7a5636", [long - 0.1, 0.03, 0.2], [0, radius * 2 - 0.002, 0]),
  ];
}
