import { SpriteMaterial, type CanvasTexture } from "three";
import { paintable } from "../shared/canvasTexture.ts";

const WORD = { width: 512, height: 340 };
const SPIKES = 14;

const drawn = new Map<string, CanvasTexture>();

/** Each picture is painted once, the first time somebody needs it. */
function picture(name: string, width: number, height: number, draw: (paint: CanvasRenderingContext2D) => void): CanvasTexture {
  let texture = drawn.get(name);
  if (!texture) {
    const painting = paintable(width, height);
    draw(painting.paint);
    texture = painting.texture;
    drawn.set(name, texture);
  }
  return texture;
}

const sticker = (map: CanvasTexture, isOnTop: boolean): SpriteMaterial => new SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: !isOnTop, toneMapped: false });

/** A word in a burst, the way comics do it. Twice as wide as a metre, or nearly. */
export const wordPaint = (word: string): SpriteMaterial =>
  sticker(
    picture(word, WORD.width, WORD.height, (paint) => {
      paint.translate(WORD.width / 2, WORD.height / 2);
      burst(paint, 1, "#a3201d");
      burst(paint, 0.93, "#ffd24a");
      burst(paint, 0.74, "#fff1b8");
      paint.rotate(-0.1);
      paint.font = 'italic 600 124px "Barlow Condensed"';
      paint.textAlign = "center";
      paint.textBaseline = "middle";
      paint.lineJoin = "round";
      paint.lineWidth = 18;
      paint.strokeStyle = "#1d1f23";
      paint.fillStyle = "#e33b2e";
      paint.strokeText(word, 0, 6, 380);
      paint.fillText(word, 0, 6, 380);
    }),
    true,
  );

function burst(paint: CanvasRenderingContext2D, size: number, color: string): void {
  paint.fillStyle = color;
  paint.beginPath();
  for (let corner = 0; corner < SPIKES * 2; corner++) {
    const angle = (corner / (SPIKES * 2)) * 2 * Math.PI;
    const reach = size * (corner % 2 === 0 ? 1 - 0.12 * ((corner / 2) % 3) : 0.68);
    paint.lineTo(Math.cos(angle) * reach * (WORD.width / 2 - 4), Math.sin(angle) * reach * (WORD.height / 2 - 4));
  }
  paint.fill();
}

const COINS = { width: 220, height: 80 };
export const COINS_SHAPE = COINS.width / COINS.height;

/** "+12", and a coin in front of it. */
export const coinsPaint = (count: number): SpriteMaterial =>
  sticker(
    picture(`coins ${count}`, COINS.width, COINS.height, (paint) => {
      const middle = COINS.height / 2;
      for (const [radius, color] of [[30, "#1d1f23"], [26, "#b9791c"], [22, "#ffd24a"], [13, "#f0b32e"]] as const) {
        paint.fillStyle = color;
        paint.beginPath();
        paint.arc(middle, middle, radius, 0, 2 * Math.PI);
        paint.fill();
      }
      paint.font = '600 58px "Barlow Condensed"';
      paint.textBaseline = "middle";
      paint.lineJoin = "round";
      paint.lineWidth = 10;
      paint.strokeStyle = "#1d1f23";
      paint.fillStyle = "#ffe08a";
      paint.strokeText(`+${count}`, 82, middle + 3);
      paint.fillText(`+${count}`, 82, middle + 3);
    }),
    true,
  );

export const puffPaint = (): SpriteMaterial =>
  sticker(
    picture("puff", 128, 128, (paint) => {
      const cloud = paint.createRadialGradient(64, 64, 6, 64, 64, 62);
      cloud.addColorStop(0, "rgb(236 230 216 / 0.95)");
      cloud.addColorStop(0.6, "rgb(214 206 190 / 0.7)");
      cloud.addColorStop(1, "rgb(200 192 176 / 0)");
      paint.fillStyle = cloud;
      paint.fillRect(0, 0, 128, 128);
    }),
    false,
  );

export const smokePaint = (): SpriteMaterial =>
  sticker(
    picture("smoke", 128, 128, (paint) => {
      const cloud = paint.createRadialGradient(64, 64, 4, 64, 64, 62);
      cloud.addColorStop(0, "rgb(38 36 38 / 0.6)");
      cloud.addColorStop(0.6, "rgb(48 45 46 / 0.35)");
      cloud.addColorStop(1, "rgb(60 56 56 / 0)");
      paint.fillStyle = cloud;
      paint.fillRect(0, 0, 128, 128);
    }),
    false,
  );

/** One flame, cut out of paper: red outside, yellow inside. */
export const flamePaint = (): SpriteMaterial =>
  sticker(
    picture("flame", 128, 224, (paint) => {
      paint.translate(64, 212);
      for (const [size, color] of [[1, "#e2401c"], [0.78, "#ff8a1f"], [0.54, "#ffd24a"], [0.28, "#fffbe8"]] as const) {
        paint.save();
        paint.scale(size, size);
        paint.fillStyle = color;
        paint.beginPath();
        paint.moveTo(0, 0);
        paint.bezierCurveTo(-78, -6, -66, -92, -26, -122);
        paint.bezierCurveTo(-8, -140, -10, -172, 4, -204);
        paint.bezierCurveTo(14, -160, 58, -118, 58, -58);
        paint.bezierCurveTo(58, -18, 34, 0, 0, 0);
        paint.fill();
        paint.restore();
      }
    }),
    false,
  );

export const starPaint = (): SpriteMaterial =>
  sticker(
    picture("star", 128, 128, (paint) => {
      paint.translate(64, 64);
      paint.shadowColor = "#fff3c4";
      paint.shadowBlur = 14;
      paint.fillStyle = "#fffbe8";
      paint.beginPath();
      for (let corner = 0; corner < 8; corner++) {
        const reach = corner % 2 === 0 ? 58 : 10;
        paint.lineTo(Math.sin((corner / 8) * 2 * Math.PI) * reach, -Math.cos((corner / 8) * 2 * Math.PI) * reach);
      }
      paint.fill();
    }),
    true,
  );

export const flashPaint = (): SpriteMaterial =>
  sticker(
    picture("flash", 128, 128, (paint) => {
      paint.translate(64, 64);
      for (const [size, color] of [[62, "#ff8a2b"], [44, "#ffd24a"], [24, "#fffbe8"]] as const) {
        paint.fillStyle = color;
        paint.beginPath();
        for (let corner = 0; corner < 16; corner++) {
          const reach = corner % 2 === 0 ? size : size * 0.45;
          paint.lineTo(Math.cos((corner / 16) * 2 * Math.PI) * reach, Math.sin((corner / 16) * 2 * Math.PI) * reach);
        }
        paint.fill();
      }
    }),
    true,
  );

const NOTES = [["♪", "#ffd24a"], ["♫", "#e0705c"], ["♩", "#7cc18b"]] as const;

/** Music, in one of a few colours. */
export function notePaint(which: number): SpriteMaterial {
  const [note, color] = NOTES[which % NOTES.length]!;
  const map = picture(`note ${note}`, 96, 96, (paint) => {
    paint.font = "78px sans-serif";
    paint.textAlign = "center";
    paint.textBaseline = "middle";
    paint.lineJoin = "round";
    paint.lineWidth = 9;
    paint.strokeStyle = "#1d1f23";
    paint.fillStyle = color;
    paint.strokeText(note, 48, 50);
    paint.fillText(note, 48, 50);
  });
  return sticker(map, false);
}

/** The small ones that go round somebody's head. */
export const headStarPaint = (): SpriteMaterial =>
  sticker(
    picture("head star", 64, 64, (paint) => {
      paint.translate(32, 34);
      paint.fillStyle = "#ffd24a";
      paint.strokeStyle = "#8a5a12";
      paint.lineWidth = 3;
      paint.beginPath();
      for (let corner = 0; corner < 10; corner++) {
        const reach = corner % 2 === 0 ? 28 : 12;
        paint.lineTo(Math.sin((corner / 10) * 2 * Math.PI) * reach, -Math.cos((corner / 10) * 2 * Math.PI) * reach);
      }
      paint.closePath();
      paint.fill();
      paint.stroke();
    }),
    false,
  );
