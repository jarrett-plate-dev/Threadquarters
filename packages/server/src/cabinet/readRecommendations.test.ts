import { describe, expect, it } from "vitest";
import { readRecommendations } from "./readRecommendations.ts";

describe("reading recommendations", () => {
  it("takes what is listed under a heading about advice or decisions", () => {
    const reply = "Everything works.\n\n## For you to decide\n\n1. Keep the old **import** or drop it.\n2. Raise the limit\n   to 50 orders.\n\n## Tests\n\n- 42 pass";
    expect(readRecommendations(reply)).toEqual(["Keep the old import or drop it.", "Raise the limit to 50 orders."]);
  });

  it("takes a sentence that recommends or asks you to choose, wherever it stands", () => {
    expect(readRecommendations("The build is green. I'd recommend turning on caching.\n\nAll done.")).toEqual(["The build is green. I'd recommend turning on caching."]);
    expect(readRecommendations("Should I also remove the old page?")).toEqual(["Should I also remove the old page?"]);
  });

  it("stops at the closing remark after the list", () => {
    expect(readRecommendations("## Next steps\n\n- Add a test for refunds.\n\nNothing is committed.")).toEqual(["Add a test for refunds."]);
  });

  it("leaves out code, tables, quotes and commands to run", () => {
    const reply = "## Next steps\n\n```\n- I recommend nothing\n```\n\n| I suggest | this |\n\n> We recommend that\n\n- Run `npm test` to check.\n- `npm run build`";
    expect(readRecommendations(reply)).toEqual([]);
  });
});
