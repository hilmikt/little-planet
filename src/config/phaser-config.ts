import Phaser from "phaser";

import { gameSettings } from "./game-config.js";

export function createPhaserConfig(): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    parent: "game-container",
    width: gameSettings.width,
    height: gameSettings.height,
    backgroundColor: gameSettings.backgroundColor,
    scene: [],
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      min: {
        width: gameSettings.minWidth,
        height: gameSettings.minHeight,
      },
    },
  };
}
