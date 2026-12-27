/** The real office, with the agents of T3 Code on this computer and on the ones you connected. */
import { databaseFile, dataDir } from "./config.ts";
import { openOffice } from "./office.ts";
import { thisComputer } from "./sources/t3/access.ts";
import { T3Computers } from "./sources/t3/t3Computers.ts";
import { T3Stenographer } from "./sources/t3/t3Stenographer.ts";

const t3 = new T3Computers(dataDir);
await openOffice({ tools: await t3.all(), connector: t3, stenographer: new T3Stenographer(thisComputer(dataDir)), databaseFile });
