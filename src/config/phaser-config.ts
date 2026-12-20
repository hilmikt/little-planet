import Phaser from "phaser";

import { MAX_PIXEL_RATIO } from "./game-config.js";
import type { Sharpness } from "./sharpness.js";

export interface CanvasSize {
  readonly width: number;
  readonly height: number;
  readonly pixelRatio: number;
}

/** Canvas size in device pixels for the space the container takes up. */
export function measure(
  container: HTMLElement,
  sharpness: Sharpness,
): CanvasSize {
  const pixelRatio = sharpness.limit(
    Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1),
  );
  return {
    width: Math.max(1, Math.round(container.clientWidth * pixelRatio)),
    height: Math.max(1, Math.round(container.clientHeight * pixelRatio)),
    pixelRatio,
  };
}

export function createPhaserConfig(
  container: HTMLElement,
  sharpness: Sharpness,
): Phaser.Types.Core.GameConfig {
  const { width, height, pixelRatio } = measure(container, sharpness);
  return {
    // The planet is drawn by a shader, so there is no Canvas 2D fallback.
    type: Phaser.WEBGL,
    parent: container,
    width,
    height,
    backgroundColor: "#b9b8f5",
    banner: false,
    disableContextMenu: true,
    // Sound is synthesised by the platform's AudioService.
    audio: { noAudio: true },
    render: {
      antialias: true,
      mipmapFilter: "LINEAR_MIPMAP_LINEAR",
      // Phaser assumes pixel art whenever zoom is not 1, as it is on
      // high-density screens, and would snap our sub-pixel positions.
      pixelArt: false,
      roundPixels: false,
    },
    input: { activePointers: 2 },
    scale: {
      // Sized by hand to render at device resolution on high-density screens.
      mode: Phaser.Scale.NONE,
      zoom: 1 / pixelRatio,
    },
  };
}
