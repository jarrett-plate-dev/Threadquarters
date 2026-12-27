import { expect, it } from "vitest";
import { sidesOf } from "./disagreement.ts";

it.each([
  ["tabs or spaces", ["Tabs", "Spaces"]],
  ["Should we use tabs or spaces?", ["Tabs", "Spaces"]],
  ["Postgres vs. a big JSON file?!", ["Postgres", "A big JSON file"]],
  ["Do we rewrite it or refactor it?", ["Rewrite it", "Refactor it"]],
  ["Is a hot dog a sandwich?", ["Yes", "No"]],
  ["Is the order important?", ["Yes", "No"]],
  ["  ? ", null],
])("%j is about %j", (question, sides) => {
  expect(sidesOf(question)).toEqual(sides);
});
