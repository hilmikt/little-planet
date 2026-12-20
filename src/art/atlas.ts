import type Phaser from "phaser";

import { palette } from "../config/palette.js";
import { FLOWER_SPECIES } from "../core/world/entities.js";
import { heightOf, SPRITE_FILES, type SpriteName } from "./sprites.js";
import { svgOf } from "./svg.js";

export const ATLAS = "atlas";
const ATLAS_WIDTH = 2048;
/** Twice the width is still within what every WebGL device can hold. */
const ATLAS_HEIGHT = 4096;
/** Sprites are rasterised for a planet of this many device pixels. */
const RASTER_RADIUS = 640;
const PADDING = 6;

const closeEyes = (svg: string): string =>
  svg
    .replace('class="open"', 'class="open" display="none"')
    .replace('class="shut" display="none"', 'class="shut"');

/** Rasterises all SVG art into one texture, crisp at the sizes used in play. */
export async function buildAtlas(
  textures: Phaser.Textures.TextureManager,
): Promise<void> {
  const jobs: { name: SpriteName; svg: string }[] = [];
  for (const name of SPRITE_FILES) {
    const svg = svgOf(name);
    jobs.push({ name, svg });
    if (svg.includes('class="shut"')) {
      jobs.push({ name: `${name}:shut` as SpriteName, svg: closeEyes(svg) });
    }
  }

  const sprites: {
    name: SpriteName;
    w: number;
    h: number;
    image: CanvasImageSource;
  }[] = await Promise.all(
    jobs.map(async ({ name, svg }) => {
      const [, , width = 1, height = 1] = (
        /viewBox="([^"]+)"/.exec(svg)?.[1] ?? "0 0 1 1"
      )
        .split(" ")
        .map(Number);
      const h = Math.ceil(heightOf(name) * RASTER_RADIUS);
      const w = Math.ceil((h * width) / height);
      return { name, w, h, image: await decode(svg, w, h) };
    }),
  );

  for (const species of FLOWER_SPECIES) {
    const bloom = sprites.find(({ name }) => name === `plants/${species}`);
    if (bloom === undefined) throw new Error(`No bloom for ${species}.`);
    for (const variant of ["rainbow", "moonlit", "frosted"] as const) {
      const { w, h, image } = bloom;
      const colors = palette.variants[variant];
      sprites.push({
        name: `plants/${species}:${variant}`,
        w,
        h,
        image: recolorPetals(image, w, h, colors),
      });
    }
  }

  const { canvas, context } = createCanvas(ATLAS_WIDTH, ATLAS_HEIGHT);

  // Simple shelf packing: tallest first, left to right, then a new row.
  sprites.sort((a, b) => b.h - a.h);
  const places = new Map<SpriteName, [number, number, number, number]>();
  let x = PADDING;
  let y = PADDING;
  let shelf = 0;
  for (const { name, w, h, image } of sprites) {
    if (x + w + PADDING > ATLAS_WIDTH) {
      x = PADDING;
      y += shelf + PADDING;
      shelf = 0;
    }
    if (y + h + PADDING > ATLAS_HEIGHT) throw new Error("Atlas is full.");
    context.drawImage(image, x, y, w, h);
    places.set(name, [x, y, w, h]);
    x += w + PADDING;
    shelf = Math.max(shelf, h);
  }

  const texture = textures.addCanvas(ATLAS, canvas);
  if (texture === null) throw new Error("Could not create the sprite atlas.");
  places.forEach((place, name) => texture.add(name, 0, ...place));
}

function createCanvas(
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("2D canvas is not available.");
  return { canvas, context };
}

/** Washes new colours over the upper part of a flower; the stem stays green. */
function recolorPetals(
  image: CanvasImageSource,
  width: number,
  height: number,
  colors: readonly string[],
): HTMLCanvasElement {
  const { canvas, context } = createCanvas(width, height);
  const petals = createCanvas(width, height);
  const wash = petals.context.createLinearGradient(0, 0, width, height * 0.5);
  colors.forEach((color, i) =>
    wash.addColorStop(i / (colors.length - 1), color),
  );
  petals.context.fillStyle = wash;
  petals.context.fillRect(0, 0, width, height);
  // Fade the wash out below the petals.
  const fade = petals.context.createLinearGradient(0, 0, 0, height);
  fade.addColorStop(0.5, "#000");
  fade.addColorStop(0.68, "#0000");
  petals.context.globalCompositeOperation = "destination-in";
  petals.context.fillStyle = fade;
  petals.context.fillRect(0, 0, width, height);

  context.drawImage(image, 0, 0, width, height);
  // "color" keeps light and shadow; "multiply" reaches petals that are white.
  for (const [mode, alpha] of [
    ["color", 0.9],
    ["multiply", 0.5],
    ["screen", 0.25],
  ] as const) {
    context.globalCompositeOperation = mode;
    context.globalAlpha = alpha;
    context.drawImage(petals.canvas, 0, 0);
  }
  context.globalAlpha = 1;
  context.globalCompositeOperation = "destination-in";
  context.drawImage(image, 0, 0, width, height);
  return canvas;
}

async function decode(
  svg: string,
  width: number,
  height: number,
): Promise<HTMLImageElement> {
  const image = new Image(width, height);
  // An explicit size makes every browser rasterise at the target resolution.
  const sized = svg.replace(
    "<svg ",
    `<svg width="${width}" height="${height}" `,
  );
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sized)}`;
  await image.decode();
  return image;
}
