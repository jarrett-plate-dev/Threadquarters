import type { Utterance } from "@office/core";
import { expect, it } from "vitest";
import { passagesOf } from "./alongTheWay.ts";

const said = (id: string, isOnTheWay = false): Utterance => ({ id, at: id, from: "lead", to: "you", text: id, streaming: false, isOnTheWay });

it("takes what was said along the way together, and leaves the answers", () => {
  const passages = passagesOf([said("1"), said("2", true), said("3", true), said("4"), said("5"), said("6", true)]);
  expect(passages.map((passage) => (passage.kind === "words" ? passage.utterance.id : passage.utterances.map(({ id }) => id)))).toEqual(["1", ["2", "3"], "4", "5", ["6"]]);
});
