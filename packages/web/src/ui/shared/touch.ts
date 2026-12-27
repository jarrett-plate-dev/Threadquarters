/** On a phone or tablet. There the on-screen keyboard shouldn't come up before you ask for it. */
export const isTouchScreen = matchMedia("(pointer: coarse)").matches;
