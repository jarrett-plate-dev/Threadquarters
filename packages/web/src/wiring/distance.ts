import type { OfficeView } from "../view/officeView.ts";

/** In localStorage. */
const DISTANCE = "agent-office-distance";
/** In metres. Far enough back to see everybody at work, or on an upright screen close enough to recognise them. */
const AT_FIRST = { wide: 22, upright: 17 };

/** The browser remembers how far you zoomed out. */
export function lookFromWhereYouDid(view: OfficeView): void {
  const lastTime = Number(localStorage.getItem(DISTANCE));
  const atFirst = innerWidth > innerHeight ? AT_FIRST.wide : AT_FIRST.upright;
  view.lookFrom(lastTime || atFirst, (metres) => localStorage.setItem(DISTANCE, String(metres)));
}
