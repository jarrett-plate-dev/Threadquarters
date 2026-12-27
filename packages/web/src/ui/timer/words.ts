import type { Timer } from "@office/core";

export const aboutTimer = ({ kind, about }: Timer): string => about ?? (kind === "focus" ? "Focusing" : "Taking a break");

export const whenOver = ({ kind }: Timer): string => (kind === "focus" ? "Time is up." : "The break is over.");
