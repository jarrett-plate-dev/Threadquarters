/** `npm run docs`: draws the pictures in docs/diagrams. */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { drawings } from "./drawings.ts";

const folder = join(import.meta.dirname, "../../docs/diagrams");
mkdirSync(folder, { recursive: true });
for (const [file, svg] of drawings()) writeFileSync(join(folder, file), svg);
console.log(`Drew ${drawings().size} pictures in docs/diagrams`);
