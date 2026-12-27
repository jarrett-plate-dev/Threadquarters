import { pictureAddress } from "@office/core";
import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { asPicture, type Picture } from "../../agents/picture.ts";
import type { T3Connection } from "./t3Connection.ts";
import { assetSchema } from "./wire.ts";

const LARGEST = 25 * 1024 * 1024;
const IS_PICTURE = /\.(png|jpe?g|gif|webp|avif)$/i;
/** Never a path on another computer: only looking at one would already sign you in over there. */
const IS_ON_THIS_COMPUTER = process.platform === "win32" ? /^[a-z]:[\\/]/i : /^\/(?!\/)/;

/** `itemId` is what was said with it, so the next picture with the same path is another picture. */
type Shown = { attachment: string } | { file: string; itemId: string };

/**
 * The pictures that came up in the conversations of one T3 Code. The page asks for them by number,
 * so it can only get what somebody really showed.
 */
export class Album {
  readonly #source: string;
  readonly #connection: Pick<T3Connection, "call" | "download">;
  readonly #hasFiles: boolean;
  readonly #shown = new Map<string, Shown>();

  /** `hasFiles` when its agents work on this computer. Then a picture can also be a file here. */
  constructor(source: string, connection: Pick<T3Connection, "call" | "download">, hasFiles: boolean) {
    this.#source = source;
    this.#connection = connection;
    this.#hasFiles = hasFiles;
  }

  /** Where the page finds a picture that T3 keeps. */
  attachment(id: string): string {
    return this.#add({ attachment: id });
  }

  /** Where the page finds a picture that an agent named by its path. Null when the office can't get at it. */
  file(path: string, itemId: string): string | null {
    const file = this.#hasFiles ? readPath(path) : null;
    return file && this.#add({ file, itemId });
  }

  async open(id: string): Promise<Picture | null> {
    const shown = this.#shown.get(id);
    if (!shown) return null;
    return asPicture("file" in shown ? await readSmall(shown.file) : await this.#fetch(shown.attachment));
  }

  #add(shown: Shown): string {
    const id = createHash("sha256").update(JSON.stringify(shown)).digest("hex").slice(0, 24);
    this.#shown.set(id, shown);
    return pictureAddress(this.#source, id);
  }

  async #fetch(attachmentId: string): Promise<Uint8Array> {
    const asset = await this.#connection.call("assets.createUrl", { resource: { _tag: "attachment", attachmentId } });
    return this.#connection.download(assetSchema.parse(asset).relativeUrl);
  }
}

function readPath(written: string): string | null {
  try {
    const bare = written.replace(/\s+"[^"]*"$/, "");
    const path = bare.startsWith("file:") ? fileURLToPath(bare) : decoded(bare);
    return IS_ON_THIS_COMPUTER.test(path) && IS_PICTURE.test(path) ? path : null;
  } catch {
    return null;
  }
}

/** "my%20page.png" is "my page.png", but "100% zoom.png" is just that. */
function decoded(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

async function readSmall(file: string): Promise<Uint8Array> {
  const info = await stat(file);
  if (!info.isFile() || info.size > LARGEST) throw new Error("That is no picture.");
  return readFile(file);
}
