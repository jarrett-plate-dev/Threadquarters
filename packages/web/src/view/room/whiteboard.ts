import { Group, Mesh, MeshStandardMaterial, PlaneGeometry } from "three";
import { COLUMNS, COLUMN_TITLES, type Card, type Column } from "@office/core";
import { WHITEBOARD } from "../../simulation/floorPlan.ts";
import { BOARD_COLORS, BOARD_LAYOUT, BOARD_PIXELS, paperOf } from "../../shared/boardLook.ts";
import type { TeamMarks } from "../../shared/teamLook.ts";
import { boxMesh } from "../shared/boxes.ts";
import { paintable } from "../shared/canvasTexture.ts";
import { makeFocusable } from "../shared/focusable.ts";

const FRAME = "#2a2c31";

/** The board as it hangs in the room, with every note painted on it. */
export class Whiteboard {
  readonly object = new Group();
  readonly #painting = paintable(BOARD_PIXELS.width, BOARD_PIXELS.height);

  constructor() {
    const { width, height, bottom, x, z } = WHITEBOARD;
    const y = bottom + height / 2;
    const face = new Mesh(new PlaneGeometry(width, height), new MeshStandardMaterial({ map: this.#painting.texture, roughness: 0.45 }));
    face.position.set(0, y, 0.002);
    const edge = 0.05;
    this.object.add(
      face,
      boxMesh([
        { size: [width + edge * 2, edge, 0.05], at: [0, y + height / 2 + edge / 2, 0], color: FRAME },
        { size: [width + edge * 2, edge, 0.14], at: [0, y - height / 2 - edge / 2, 0.05], color: FRAME },
        { size: [edge, height, 0.05], at: [-width / 2 - edge / 2, y, 0], color: FRAME },
        { size: [edge, height, 0.05], at: [width / 2 + edge / 2, y, 0], color: FRAME },
      ]),
    );
    this.object.position.set(x, 0, z);
    makeFocusable(this.object, { on: "board" });
    this.show([], new Map());
  }

  show(cards: Card[], teams: TeamMarks): void {
    const { paint, texture } = this.#painting;
    paint.fillStyle = BOARD_COLORS.surface;
    paint.fillRect(0, 0, BOARD_PIXELS.width, BOARD_PIXELS.height);
    COLUMNS.forEach((column, index) => this.#paintColumn(column, index, cards.filter((card) => card.column === column), teams));
    texture.needsUpdate = true;
  }

  #paintColumn(column: Column, index: number, cards: Card[], teams: TeamMarks): void {
    const { paint } = this.#painting;
    const { header, noteWidth, noteHeight, gap, padding, stripe } = BOARD_LAYOUT;
    const width = BOARD_PIXELS.width / COLUMNS.length;
    const left = index * width;
    if (index > 0) {
      paint.fillStyle = BOARD_COLORS.line;
      paint.fillRect(left - 1, 20, 2, BOARD_PIXELS.height - 40);
    }
    paint.fillStyle = BOARD_COLORS.ink;
    paint.font = '600 30px "Barlow Condensed"';
    paint.fillText(COLUMN_TITLES[column], left + padding, 42);
    const rows = Math.floor((BOARD_PIXELS.height - header - padding) / (noteHeight + gap));
    cards.slice(0, rows * 2).forEach((card, place) => {
      const x = left + padding + (place % 2) * (noteWidth + gap);
      const y = header + Math.floor(place / 2) * (noteHeight + gap);
      paint.fillStyle = "rgb(0 0 0 / 0.18)";
      paint.fillRect(x + 3, y + 5, noteWidth, noteHeight);
      paint.fillStyle = paperOf(card);
      paint.fillRect(x, y, noteWidth, noteHeight);
      const team = teams.get(card.source);
      if (team) {
        paint.fillStyle = team.color;
        paint.fillRect(x, y, stripe, noteHeight);
      }
      paint.fillStyle = BOARD_COLORS.ink;
      paint.font = '500 19px "Barlow Condensed"';
      writeLines(paint, card.title, x + 10, y + 25, noteWidth - 20, 4);
    });
  }
}

function writeLines(paint: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, most: number): void {
  let line = "";
  let written = 0;
  for (const word of text.split(/\s+/)) {
    const longer = line ? `${line} ${word}` : word;
    if (line && paint.measureText(longer).width > width) {
      paint.fillText(line, x, y + written * 21, width);
      if (++written === most) return;
      line = word;
    } else line = longer;
  }
  paint.fillText(line, x, y + written * 21, width);
}
