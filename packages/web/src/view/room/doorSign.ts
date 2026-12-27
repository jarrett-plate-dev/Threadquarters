import { Mesh, MeshBasicMaterial, PlaneGeometry } from "three";
import type { Focus } from "../../simulation/focus.ts";
import { paintable } from "../shared/canvasTexture.ts";

const PIXELS = { width: 512, height: 150 };
const WIDTH = 1.9;
export const SIGN_HEIGHT = (WIDTH * PIXELS.height) / PIXELS.width;

export interface Sign {
  title: string;
  detail: string;
  /** Somebody of this team needs you. */
  isUrgent: boolean;
  /** What a click on it, or on the door, turns to. */
  opens: Focus | null;
}

/** Above a door: whose it is, and how it is going with them. */
export class DoorSign {
  readonly object: Mesh;
  readonly #painting = paintable(PIXELS.width, PIXELS.height);

  constructor() {
    this.object = new Mesh(new PlaneGeometry(WIDTH, SIGN_HEIGHT), new MeshBasicMaterial({ map: this.#painting.texture }));
  }

  show({ title, detail, isUrgent }: Sign): void {
    const { paint, texture } = this.#painting;
    const { width, height } = PIXELS;
    paint.fillStyle = isUrgent ? "#7c1517" : "#17191d";
    paint.fillRect(0, 0, width, height);
    paint.strokeStyle = "#daad61";
    paint.lineWidth = 6;
    paint.strokeRect(6, 6, width - 12, height - 12);
    paint.textAlign = "center";
    paint.fillStyle = "#f0e8d6";
    paint.font = '600 66px "Barlow Condensed"';
    paint.fillText(title, width / 2, 74, width - 40);
    paint.fillStyle = isUrgent ? "#f0e8d6" : "#bdb6a6";
    paint.font = '500 38px "Barlow Condensed"';
    paint.fillText(detail, width / 2, 122, width - 40);
    texture.needsUpdate = true;
  }
}
