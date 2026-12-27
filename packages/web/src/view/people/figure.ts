import { AnimationMixer, Group, LoopOnce, SkinnedMesh, type AnimationAction, type Object3D } from "three";
import type { Point } from "../../simulation/geometry.ts";
import type { Pose } from "../../simulation/pose.ts";
import { HeadStars } from "../cartoon/headStars.ts";
import { STRIDES, fadeInto, isGesture, isLasting } from "./clips.ts";
import { Handful, type InHand } from "./handful.ts";
import type { Look } from "./wardrobe.ts";

export interface Stance {
  position: Point;
  facing: number;
  pose: Pose;
  speed: number;
  inHand: InHand;
  noteColor: string;
  /** Of the feet. */
  height: number;
  /** 1 is life size, 0 is gone. */
  size: number;
}

/** A body on the floor, or not even that, playing the clip that goes with its pose. */
export class Figure {
  readonly object = new Group();
  readonly #mixer: AnimationMixer;
  readonly #actions: Map<string, AnimationAction>;
  readonly #hand: Handful;
  readonly #stars = new HeadStars();
  #pose: Pose | null = null;

  constructor({ body, clips }: Look, revolver: Object3D | null = null) {
    this.#mixer = new AnimationMixer(body);
    this.#actions = new Map(clips.map((clip) => [clip.name, this.#mixer.clipAction(clip)]));
    this.#hand = new Handful(body.getObjectByName("RightHand")!, revolver);
    this.object.add(body, this.#stars.object);
  }

  update(seconds: number, { position, height, size, facing, pose, speed, inHand, noteColor }: Stance): void {
    this.object.position.set(position.x, height, position.z);
    // A scale of nothing can't be worked with.
    this.object.scale.setScalar(Math.max(size, 0.001));
    this.object.rotation.y = facing;
    this.#strike(pose);
    const stride = STRIDES[pose];
    if (stride) this.#actions.get(pose)!.timeScale = speed / stride;
    this.#hand.show(inHand, noteColor);
    this.#stars.update(seconds, pose === "dizzy");
    this.#mixer.update(seconds);
  }

  dispose(): void {
    this.#mixer.stopAllAction();
    this.#hand.dispose();
    this.#stars.dispose();
    this.object.traverse((part) => part instanceof SkinnedMesh && part.skeleton.dispose());
    this.object.removeFromParent();
  }

  #strike(pose: Pose): void {
    if (pose === this.#pose) return;
    const next = this.#actions.get(pose)!;
    if (isLasting(pose)) next.setLoop(LoopOnce, 1).clampWhenFinished = true;
    next.reset().play();
    // A gesture has a beginning. Anything else starts anywhere, so a room full of people doesn't type in step.
    if (!isGesture(pose)) next.time = Math.random() * next.getClip().duration;
    if (this.#pose !== null) next.crossFadeFrom(this.#actions.get(this.#pose)!, fadeInto(pose), false);
    this.#pose = pose;
  }
}
