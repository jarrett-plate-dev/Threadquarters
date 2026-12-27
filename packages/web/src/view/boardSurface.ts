import { PerspectiveCamera, Scene } from "three";
import { CSS3DObject, CSS3DRenderer } from "three/addons/renderers/CSS3DRenderer.js";
import { BOARD_PIXELS } from "../shared/boardLook.ts";
import { WHITEBOARD } from "../simulation/floorPlan.ts";

const PIXELS_PER_METRE = BOARD_PIXELS.width / WHITEBOARD.width;

/**
 * A piece of real page hanging in the room, exactly over the painted board. This is what makes the
 * board usable: text you can select, buttons, fields and drag and drop.
 *
 * Its scene is measured in page pixels instead of metres, which keeps the letters sharp.
 */
export class BoardSurface {
  /** Fill this with the board's screen. */
  readonly element = document.createElement("div");
  readonly #renderer = new CSS3DRenderer();
  readonly #scene = new Scene();
  readonly #camera = new PerspectiveCamera();

  constructor(container: HTMLElement) {
    this.element.className = "board-surface";
    this.element.style.width = `${BOARD_PIXELS.width}px`;
    this.element.style.height = `${BOARD_PIXELS.height}px`;
    const board = new CSS3DObject(this.element);
    board.position.set(WHITEBOARD.x, WHITEBOARD.bottom + WHITEBOARD.height / 2, WHITEBOARD.z).multiplyScalar(PIXELS_PER_METRE);
    this.#scene.add(board);
    this.#renderer.domElement.className = "board-layer";
    container.append(this.#renderer.domElement);
    this.show(false);
  }

  show(visible: boolean): void {
    this.#renderer.domElement.classList.toggle("is-shown", visible);
  }

  resize(width: number, height: number): void {
    this.#renderer.setSize(width, height);
  }

  render(camera: PerspectiveCamera): void {
    this.#camera.copy(camera);
    this.#camera.position.multiplyScalar(PIXELS_PER_METRE);
    this.#camera.far = camera.far * PIXELS_PER_METRE;
    this.#camera.updateProjectionMatrix();
    this.#renderer.render(this.#scene, this.#camera);
  }
}
