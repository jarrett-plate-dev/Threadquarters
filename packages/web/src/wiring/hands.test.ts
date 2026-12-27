import { AS_BUILT, type OfficeAction, type Room } from "@office/core";
import { beforeEach, describe, expect, it } from "vitest";
import type { OfficeSocket } from "../link/officeSocket.ts";
import { OfficeStore } from "../link/officeStore.ts";
import { OfficeSimulation } from "../simulation/officeSimulation.ts";
import { Handiwork } from "./hands.ts";

/** What you sent, and the server's answer for whenever the test wants it. */
let sent: { action: OfficeAction; succeed: () => void; fail: (why: string) => void }[];
let store: OfficeStore;
let simulation: OfficeSimulation;
let hands: Handiwork;

const socket = {
  act: (action: OfficeAction) =>
    new Promise<void>((resolve, reject) => sent.push({ action, succeed: resolve, fail: (why) => reject(new Error(why)) })),
} as unknown as OfficeSocket;
const tellRoom = (room: Partial<Room>) => store.apply({ type: "room", room: { ...AS_BUILT, ...room } });
const answersArrive = () => new Promise((resolve) => setTimeout(resolve));
const run = (seconds: number) => {
  for (let step = 0; step < seconds * 20; step++) {
    simulation.update(0.05, { x: 0, z: 0 });
    hands.update(simulation.takeHappenings());
  }
};

beforeEach(() => {
  sent = [];
  store = new OfficeStore();
  simulation = new OfficeSimulation(() => 0.99);
  hands = new Handiwork({ store, socket }, simulation);
});

describe("a wall you kick", () => {
  beforeEach(() => {
    simulation.you.standAt({ x: -16.4, z: 0, facing: -Math.PI / 2 });
    hands.kick();
    run(1.5);
  });

  it("is broken at once, and stays so while the server hasn't answered", async () => {
    expect(simulation.breaches).toHaveLength(1);
    expect(sent.map(({ action }) => action.do)).toEqual(["break-wall"]);
    tellRoom({});
    expect(simulation.breaches).toHaveLength(1);
    tellRoom({ holes: simulation.breaches.map(({ hole }) => hole) });
    sent[0]!.succeed();
    await answersArrive();
    expect(simulation.breaches).toHaveLength(1);
    expect(hands.notice.value).toBeNull();
  });

  it("is whole again when the server couldn't save it, and you hear why", async () => {
    sent[0]!.fail("No connection.");
    await answersArrive();
    expect(simulation.breaches).toHaveLength(0);
    expect(hands.notice.value).toBe("No connection.");
  });
});

it("a computer you throw through a window is a joke, but the hole in the glass is remembered", () => {
  const { at } = simulation.layout.desks[0]!;
  simulation.you.standAt({ x: at.x + 1.6, z: at.z, facing: 0 });
  run(0.1);
  expect(hands.atHand.value).toMatchObject({ computer: "near", desk: "whole" });
  hands.grabComputer();
  run(0.1);
  expect(hands.atHand.value).toMatchObject({ computer: "held", desk: null, piece: null });
  simulation.you.standAt({ x: -4.6, z: -3.5, facing: Math.PI });
  hands.throwComputer();
  run(2);
  expect(hands.atHand.value.computer).toBeNull();
  expect(sent.map(({ action }) => action)).toMatchObject([{ do: "break-wall", hole: { shape: "window" } }]);
});

it("furniture you put down is sent once, and the prompt follows what is in your hands", () => {
  const { x, z } = simulation.layout.spots.get("couch")!;
  simulation.you.standAt({ x: x - 1.3, z, facing: Math.PI / 2 });
  run(0.1);
  expect(hands.atHand.value.piece).toBe("couch");
  hands.pickUp();
  run(0.1);
  expect(hands.atHand.value).toMatchObject({ piece: null, holding: { name: "couch", fits: true } });
  hands.putDown();
  run(0.1);
  expect(hands.atHand.value.holding).toBeNull();
  expect(sent.map(({ action }) => action)).toMatchObject([{ do: "move-furniture", piece: "couch" }]);
});
