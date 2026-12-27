import { GARDEN } from "./garden.ts";
import { LAB } from "./lab.ts";
import { LEISURE } from "./leisure.ts";
import { LIBRARY } from "./library.ts";
import type { PropShop } from "./prop.ts";
import { WORKSHOP } from "./workshop.ts";

/** Everything here together. */
export const PROPS: PropShop = { ...LIBRARY, ...WORKSHOP, ...LAB, ...LEISURE, ...GARDEN };
