import type { Agent } from "@office/core";
import { expect, it } from "vitest";
import { countWork, workInWords } from "./workWords.ts";

it("counts only those who are at work now", () => {
  const agents = new Map(["a", "b", "c", "d"].map((id) => [id, { id, state: id === "c" ? "waiting" : "working" } as Agent]));
  const counts = countWork({ a: "test", b: "research", c: "test", gone: "build" }, agents);
  expect(counts).toEqual({ research: 1, build: 0, test: 1 });
  expect(workInWords(counts)).toBe("1 researching, 1 testing");
  expect(workInWords(countWork({}, agents))).toBe("");
});
