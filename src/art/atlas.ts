import type Phaser from "phaser";

import { heightOf, SPRITE_FILES, type SpriteName } from "./sprites.js";

export const ATLAS = "atlas";
const ATLAS_SIZE = 2048;
/** Sprites are rasterised for a planet of this many device pixels. */
const RASTER_RADIUS = 640;
const PADDING = 6;

/** The SVG sources are bundled as text, so the game never fetches anything. */
const sources = import.meta.glob<string>("../../assets/sprites/**/*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});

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
    const svg = sources[`../../assets/sprites/${name}.svg`];
    if (svg === undefined) throw new Error(`Missing artwork: ${name}.svg`);
    jobs.push({ name, svg });
    if (svg.includes('class="shut"')) {
      jobs.push({ name: `${name}:shut` as SpriteName, svg: closeEyes(svg) });
    }
  }

  const sprites = await Promise.all(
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

  const canvas = document.createElement("canvas");
  canvas.width = ATLAS_SIZE;
  canvas.height = ATLAS_SIZE;
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("2D canvas is not available.");

  // Simple shelf packing: tallest first, left to right, then a new row.
  sprites.sort((a, b) => b.h - a.h);
  const places = new Map<SpriteName, [number, number, number, number]>();
  let x = PADDING;
  let y = PADDING;
  let shelf = 0;
  for (const { name, w, h, image } of sprites) {
    if (x + w + PADDING > ATLAS_SIZE) {
      x = PADDING;
      y += shelf + PADDING;
      shelf = 0;
    }
    if (y + h + PADDING > ATLAS_SIZE) throw new Error("Atlas is full.");
    context.drawImage(image, x, y, w, h);
    places.set(name, [x, y, w, h]);
    x += w + PADDING;
    shelf = Math.max(shelf, h);
  }

  const texture = textures.addCanvas(ATLAS, canvas);
  if (texture === null) throw new Error("Could not create the sprite atlas.");
  places.forEach((place, name) => texture.add(name, 0, ...place));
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
