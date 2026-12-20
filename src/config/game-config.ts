import type { PlatformId } from "../core/platform.js";

/** Chosen at build time: `vite build --mode web | chrome | youtube`. */
export const platformId: PlatformId =
  import.meta.env.MODE === "youtube"
    ? "youtube"
    : import.meta.env.MODE === "chrome"
      ? "chrome"
      : "web";

/** Beyond 2x, extra pixels cost battery without being visible. */
export const MAX_PIXEL_RATIO = 2;
