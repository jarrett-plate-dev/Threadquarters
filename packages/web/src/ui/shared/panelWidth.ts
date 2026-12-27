/** Room enough to read, and still room beside it to see who you are talking to. */
const PART_OF_WINDOW = 0.44;
const NARROWEST = 580;
const WIDEST = 900;

/** Of the sheet on the right, in pixels. On a phone it takes the whole screen. */
export const panelWidth = (window: number): number => Math.min(window, Math.max(NARROWEST, Math.min(WIDEST, Math.round(window * PART_OF_WINDOW))));
