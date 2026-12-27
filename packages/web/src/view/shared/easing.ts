/** Moves a part of the way each frame, equally fast at any frame rate. */
export const approach = (from: number, to: number, speed: number, seconds: number): number => to + (from - to) * Math.exp(-speed * seconds);

export const easeInOut = (part: number): number => part * part * (3 - 2 * part);
