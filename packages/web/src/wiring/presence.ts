import type { OfficeSocket } from "../link/officeSocket.ts";

const TELL_EVERY_MS = 60_000;
const SIGNS_OF_LIFE = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"] as const;

/** The server notices when you come back after a while, so it has to know when you were here. An open page alone says nothing. */
export function sayYouAreHere(socket: OfficeSocket): void {
  let toldAt = 0;
  const tell = () => {
    if (Date.now() - toldAt < TELL_EVERY_MS || !socket.sayHere()) return;
    toldAt = Date.now();
  };
  for (const sign of SIGNS_OF_LIFE) window.addEventListener(sign, tell, { passive: true });
}
