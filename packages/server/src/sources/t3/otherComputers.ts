import { copyFile } from "node:fs/promises";
import { z } from "zod";
import { askEnvironmentId, type WayIn } from "./access.ts";
import { KEY, readKeyFile, writeKeyFile } from "./keyFile.ts";
import { KeyRefusedError } from "./line.ts";

const computerSchema = z.object({
  id: z.string(),
  place: z.string(),
  origin: z.url(),
  token: z.string().regex(KEY),
  /** T3's own name for it. Computers you connected before the office wrote it down don't have one. */
  environmentId: z.string().optional(),
});
export type Computer = z.infer<typeof computerSchema>;

/** The computers you connected, with the key to each. */
export class OtherComputers {
  readonly #file: string;
  #saving: Promise<void> = Promise.resolve();

  constructor(file: string) {
    this.#file = file;
  }

  async all(): Promise<Computer[]> {
    const { computers, isBroken } = await this.#read();
    if (isBroken) console.error(`Part of ${this.#file} is broken. Connect the computers again that are missing.`);
    return computers;
  }

  /** One at a time, or two that you connect at once would forget each other. */
  save(computer: Computer): Promise<void> {
    this.#saving = this.#saving.catch(() => {}).then(() => this.#write(computer));
    return this.#saving;
  }

  wayTo({ id, place }: Pick<Computer, "id" | "place">): WayIn {
    return {
      refused: `The office needs a new key for ${place}.`,
      read: async () => {
        const computer = (await this.all()).find((known) => known.id === id);
        if (!computer) throw new KeyRefusedError();
        const { origin, token } = computer;
        return { origin, token, environmentId: await askEnvironmentId(origin, `${place} isn't answering. Is it awake, with T3 Code open?`) };
      },
    };
  }

  /** One by one, so a broken one doesn't cost you the others. */
  async #read(): Promise<{ computers: Computer[]; isBroken: boolean }> {
    const entries = listIn((await readKeyFile(this.#file)) ?? "[]");
    const computers = (entries ?? []).flatMap((entry) => computerSchema.safeParse(entry).data ?? []);
    return { computers, isBroken: computers.length !== entries?.length };
  }

  async #write(computer: Computer): Promise<void> {
    const { computers: known, isBroken } = await this.#read();
    if (isBroken) await copyFile(this.#file, `${this.#file}.broken`);
    const isNew = known.every(({ id }) => id !== computer.id);
    await writeKeyFile(this.#file, JSON.stringify(isNew ? [...known, computer] : known.map((one) => (one.id === computer.id ? computer : one)), null, 2));
  }
}

function listIn(text: string): unknown[] | null {
  try {
    const list: unknown = JSON.parse(text);
    return Array.isArray(list) ? list : null;
  } catch {
    return null;
  }
}
