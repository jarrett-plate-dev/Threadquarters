import { existsSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..", "..", "..");

/** Keys and saved data. Git-ignored. */
export const dataDir = process.env["OFFICE_DATA"] ?? join(root, ".local");
export const databaseFile = join(dataDir, "office.db");
export const webDir = join(root, "packages", "web", "dist");
/** People of your own, if you put any there. Git-ignored, see docs/ASSETS.md. */
export const ownPeopleDir = join(root, "threadquarters-people");
/** Everybody's bodies and movements: your own, or else the simple ones that come with the project. */
export const peopleDir = existsSync(join(ownPeopleDir, "you.glb")) ? ownPeopleDir : join(root, "packages", "web", "public", "people");
export const port = Number(process.env["OFFICE_PORT"] ?? 4180);
/** This PC only. Your other devices come in through Tailscale, see gateway/trust.ts. */
export const host = "127.0.0.1";
/** `npm run dev:web` serves the page from here while you work on it. */
export const devPageOrigin = "http://localhost:5180";
