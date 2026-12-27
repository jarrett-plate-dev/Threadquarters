import { expect, it } from "vitest";
import { workOfCommand } from "./workOfCommand.ts";

it.each([
  ["cd /d/shop && sed -n 1,40p src/form.ts", "research"],
  ["S=/c/tmp; grep -rn useForm src 2>/dev/null | head -20", "research"],
  ["git log --oneline -5", "research"],
  ["for f in src/*.ts; do wc -l $f; done", "research"],
  ["cd /d/shop && npx vitest run src/form.test.ts 2>&1 | tail -20", "test"],
  ["npm run check", "test"],
  ["cargo test --all", "test"],
  ["node tools/shots.mjs", "test"],
  ["npm run build && npm test", "test"],
  ["npm install zod", "build"],
  ["git commit -m done", "build"],
  ["sed -i s/a/b/ src/form.ts", "build"],
  ["cat <<'EOF' > src/form.ts\nconst tests = [];\nEOF", "build"],
  ["cat a.txt b.txt > both.txt", "build"],
  ['"C:/Program Files/Blender/blender.exe" --background', "build"],
  ["cd /d/shop", null],
  ["", null],
])("%s is %s", (command, work) => expect(workOfCommand(command)).toBe(work));
