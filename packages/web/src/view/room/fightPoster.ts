import { Group, Mesh, MeshStandardMaterial, PlaneGeometry } from "three";
import { boxMesh, type Box } from "../shared/boxes.ts";
import { paintable } from "../shared/canvasTexture.ts";
import { makeFocusable } from "../shared/focusable.ts";
import { CORNER_COLORS } from "./ring.ts";

const WOOD = "#5a3b24";
const BACK = "#22252b";
const INK = "#1d1f23";
const SHEET = { width: 0.78, height: 1.12, bottom: 0.42 };
const PIXELS = { width: 468, height: 672 };
const RAYS = 24;

/** A board on legs that asks who will fight tonight. */
export function buildFightPoster(): Group {
  const { width, height, bottom } = SHEET;
  const sheet = new Mesh(new PlaneGeometry(width, height), printed());
  sheet.position.set(0, bottom + height / 2, 0.036);
  const board = new Group().add(boxMesh(frame()), sheet);
  board.rotation.x = -0.16;
  board.position.z = 0.16;
  const leg = boxMesh([{ size: [0.05, 1.5, 0.04], at: [0, 0.74, -0.2], color: WOOD, tilt: 0.24 }]);
  const poster = new Group().add(board, leg);
  makeFocusable(poster, { on: "fight" });
  return poster;
}

function frame(): Box[] {
  const { width, height, bottom } = SHEET;
  const [side, tall] = [width / 2 + 0.02, bottom + height + 0.05];
  return [
    { size: [width, height, 0.03], at: [0, bottom + height / 2, 0.015], color: BACK },
    ...[-side, side].map((x): Box => ({ size: [0.05, tall, 0.05], at: [x, tall / 2, 0.01], color: WOOD })),
    ...[bottom - 0.02, bottom + height + 0.02].map((y): Box => ({ size: [width + 0.08, 0.05, 0.05], at: [0, y, 0.01], color: WOOD })),
  ];
}

function printed(): MeshStandardMaterial {
  const { width, height } = PIXELS;
  const { texture, paint } = paintable(width, height);
  paint.fillStyle = "#f0dca6";
  paint.fillRect(0, 0, width, height);
  // Rays from behind the letters, half of them for each corner.
  for (let ray = 0; ray < RAYS; ray++) {
    const [from, to] = [ray, ray + 1].map((edge) => (edge / RAYS) * 2 * Math.PI) as [number, number];
    paint.fillStyle = CORNER_COLORS[Math.cos((from + to) / 2) < 0 ? 0 : 1];
    paint.globalAlpha = ray % 2 === 0 ? 0.85 : 0.15;
    paint.beginPath();
    paint.moveTo(width / 2, 400);
    paint.arc(width / 2, 400, 620, from, to);
    paint.fill();
  }
  paint.globalAlpha = 1;
  paint.textAlign = "center";
  paint.lineJoin = "round";
  const line = (text: string, y: number, size: number, color: string) => {
    paint.font = `italic 600 ${size}px "Barlow Condensed"`;
    paint.lineWidth = size / 7;
    paint.strokeStyle = INK;
    paint.fillStyle = color;
    paint.strokeText(text, width / 2, y, width - 40);
    paint.fillText(text, width / 2, y, width - 40);
  };
  line("FIGHT", 160, 190, "#ffd24a");
  line("NIGHT", 320, 190, "#ffd24a");
  line("VS", 478, 140, "#fffbe8");
  line("Settle it in the ring", 600, 56, "#fffbe8");
  return new MeshStandardMaterial({ map: texture, emissiveMap: texture, emissive: "#ffffff", emissiveIntensity: 0.22, roughness: 0.8 });
}
