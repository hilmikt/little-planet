import type { PlatformId } from "../core/platform.js";

/** Chosen at build time: `vite build --mode web | chrome | youtube`. */
export const platformId: PlatformId = readPlatformId(
  import.meta.env.VITE_PLATFORM ?? import.meta.env.MODE,
);

/** Beyond 2x, extra pixels cost battery without being visible. */
export const MAX_PIXEL_RATIO = 2;

function readPlatformId(value: string): PlatformId {
  return value === "chrome" || value === "youtube" ? value : "web";
}
