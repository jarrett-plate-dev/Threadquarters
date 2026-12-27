import { join } from "node:path";

const root = join(import.meta.dirname, "..", "..", "..");

/** Keys and saved data. Git-ignored. */
export const dataDir = process.env["OFFICE_DATA"] ?? join(root, ".local");
export const databaseFile = join(dataDir, "office.db");
export const webDir = join(root, "packages", "web", "dist");
/** The people's bodies and movements. They aren't in the repository, see docs/ASSETS.md. Git-ignored. */
export const peopleDir = join(root, "agent-office-people");
export const port = Number(process.env["OFFICE_PORT"] ?? 4180);
/** This PC only. Your other devices come in through Tailscale, see gateway/trust.ts. */
export const host = "127.0.0.1";
/** `npm run dev:web` serves the page from here while you work on it. */
export const devPageOrigin = "http://localhost:5180";
