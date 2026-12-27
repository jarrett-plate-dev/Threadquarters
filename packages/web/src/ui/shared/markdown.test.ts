import { expect, it } from "vitest";
import { toBlocks } from "./markdown.tsx";

it("splits an agent's reply into blocks", () => {
  const blocks = toBlocks("Done.\nAll good.\n\n## Next\n- one\n  and more\n- two\n\n```ts\n- code\n```\n| a | b |");
  expect(blocks).toEqual([
    { kind: "paragraph", lines: ["Done.", "All good."] },
    { kind: "heading", lines: ["Next"] },
    { kind: "list", lines: ["one and more", "two"] },
    { kind: "code", lines: ["- code"] },
    { kind: "table", lines: ["| a | b |"] },
  ]);
});

it("keeps counting when there are empty lines between the steps", () => {
  expect(toBlocks("1. one\n\n2. two\n3. three")).toEqual([
    { kind: "steps", lines: ["one"], start: 1 },
    { kind: "steps", lines: ["two", "three"], start: 2 },
  ]);
});

it("shows code that is still being written", () => {
  expect(toBlocks("```\nnpm te")).toEqual([{ kind: "code", lines: ["npm te"] }]);
});
