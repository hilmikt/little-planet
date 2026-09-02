import Phaser from "phaser";

import { gameSettings } from "./config/game-config.js";
import { createPhaserConfig } from "./config/phaser-config.js";
import { BootScene } from "./scenes/boot-scene.js";
import { MainScene } from "./scenes/main-scene.js";
import { PreloadScene } from "./scenes/preload-scene.js";
import { createPlatform } from "./services/platform/platform-selector.js";

const platform = createPlatform(gameSettings.platform);
const phaserConfig = createPhaserConfig();

new Phaser.Game({
  ...phaserConfig,
  scene: [BootScene, PreloadScene, MainScene],
  callbacks: {
    preBoot: (game) => {
      game.registry.set("platform", platform);
    },
  },
});
