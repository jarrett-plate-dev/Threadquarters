import { join } from "node:path";
import type { Connector, Tool } from "../../agents/switchboard.ts";
import { askEnvironmentId, thisComputer, type WayIn } from "./access.ts";
import { Album } from "./album.ts";
import { ModelCatalog } from "./modelCatalog.ts";
import { makeKey, readKey } from "./officeKey.ts";
import { OtherComputers, type Computer } from "./otherComputers.ts";
import { noAnswerFrom, readPairingLink, redeem } from "./pairing.ts";
import { T3Commands } from "./t3Commands.ts";
import { T3Connection } from "./t3Connection.ts";
import { T3Source } from "./t3Source.ts";
import { ThreadBook } from "./threadBook.ts";

/** Names every agent of this computer in the log, so it stays what it was when there was one computer. */
const THIS_COMPUTER = "t3";
const SYSTEMS: Partial<Record<NodeJS.Platform, string>> = { darwin: "Mac", linux: "Linux", win32: "Windows" };
/** What the sign over its door says. */
const ITS_PLACE = SYSTEMS[process.platform] ?? "This computer";

const idOf = (place: string): string => `${THIS_COMPUTER}-${place.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-")}`;
const hostOf = (origin: string): string => new URL(origin).hostname;

/** T3 Code on this computer, and on the others you connected. */
export class T3Computers implements Connector {
  readonly guide = {
    tool: "T3 Code",
    here: {
      source: THIS_COMPUTER,
      place: ITS_PLACE,
      about: "T3 Code makes a key for the office. With it the office can read and steer your threads for 90 days, and nothing else.",
    },
    command: "t3 pair --tailscale --scope orchestration:read --scope orchestration:operate --label Threadquarters",
    needs: "T3 Code has to be open on that computer, and both computers have to be in your Tailscale network. If you wrote access rules there, let this computer reach the other one on tcp 443. If t3 pair says that port is taken, add --tailscale-serve-port 4443 and allow 4443 instead.",
  };
  readonly #dataDir: string;
  readonly #computers: OtherComputers;
  readonly #open = new Map<string, { tool: Tool; connection: T3Connection }>();
  #connecting: Promise<Tool> | null = null;

  constructor(dataDir: string) {
    this.#dataDir = dataDir;
    this.#computers = new OtherComputers(join(dataDir, "computers.json"));
  }

  /** Those you connected. The office opens whatever is wrong with the files: you can still connect again. */
  async all(): Promise<Tool[]> {
    const isHere = await readKey(this.#dataDir).then((key) => key !== null, () => true);
    const others = await this.#computers.all().catch((error: unknown) => {
      console.error("The other computers stay outside for now.", error);
      return [];
    });
    return [...(isHere ? [this.#here()] : []), ...others.map((computer) => this.#toolFor(computer.id, computer.place, this.#computers.wayTo(computer)))];
  }

  /** Asking twice at once makes one key. */
  connectHere(): Promise<Tool> {
    this.#connecting ??= this.#getIn().finally(() => (this.#connecting = null));
    return this.#connecting;
  }

  async connect(place: string, link: string): Promise<Tool> {
    const { origin, code } = readPairingLink(link);
    const id = idOf(place);
    if (this.#open.get(id)?.connection.isOpen) throw new Error(`${place} is connected already. Give this computer another name.`);
    // First, because the code in the link only works once.
    const environmentId = await askEnvironmentId(origin, noAnswerFrom(origin));
    await this.#checkName(id, place, { origin, environmentId });
    const computer = { id, place, origin, environmentId, token: await redeem({ origin, code }) };
    await this.#computers.save(computer);
    this.#open.get(computer.id)?.connection.retryNow();
    return this.#toolFor(computer.id, place, this.#computers.wayTo(computer));
  }

  /** Two computers never share a name, and none comes in twice. A new key for one you know is fine. */
  async #checkName(id: string, place: string, { origin, environmentId }: Pick<Computer, "origin" | "environmentId">): Promise<void> {
    const known = await this.#computers.all();
    const twin = known.find((computer) => computer.id !== id && computer.environmentId === environmentId);
    if (twin) throw new Error(`That computer is in the office already. It is called ${twin.place}.`);
    const namesake = known.find((computer) => computer.id === id);
    if (!namesake || namesake.environmentId === environmentId || hostOf(namesake.origin) === hostOf(origin)) return;
    throw new Error(`There is another computer called ${namesake.place} already. Give this one another name.`);
  }

  async #getIn(): Promise<Tool> {
    await makeKey(this.#dataDir);
    this.#open.get(THIS_COMPUTER)?.connection.retryNow();
    return this.#here();
  }

  #here(): Tool {
    return this.#toolFor(THIS_COMPUTER, ITS_PLACE, thisComputer(this.#dataDir));
  }

  #toolFor(id: string, place: string, wayIn: WayIn): Tool {
    const known = this.#open.get(id);
    if (known) return known.tool;
    const connection = new T3Connection(wayIn);
    const book = new ThreadBook(id, () => connection.environmentId);
    const models = new ModelCatalog(id);
    const album = new Album(id, connection, id === THIS_COMPUTER);
    const source = new T3Source({ id, place, label: `T3 Code on ${place}` }, connection, book, models, album);
    const tool: Tool = { source, commands: new T3Commands(id, connection, book, models) };
    this.#open.set(id, { tool, connection });
    return tool;
  }
}
