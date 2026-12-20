import Phaser from "phaser";

import { platformId } from "./config/game-config.js";
import { createPhaserConfig, measure } from "./config/phaser-config.js";
import { MainScene } from "./scenes/main-scene.js";
import { PreloadScene } from "./scenes/preload-scene.js";
import { createPlatform } from "./services/platform/platform-selector.js";

const container = document.querySelector<HTMLElement>("#game");
if (container === null) throw new Error("The #game container is missing.");

if (hasWebGL()) {
  start(container);
} else {
  const message = document.querySelector("#loading");
  if (message !== null) {
    message.textContent =
      "Little Planet needs WebGL, which is switched off in this browser.";
  }
}

function start(parent: HTMLElement): void {
  const platform = createPlatform(platformId);
  const game = new Phaser.Game({
    ...createPhaserConfig(parent),
    scene: [new PreloadScene(platform), new MainScene(platform)],
  });

  game.events.once(Phaser.Core.Events.READY, () => {
    new ResizeObserver(() => {
      const { width, height, pixelRatio } = measure(parent);
      // In this order: only setZoom always updates the size on the page.
      game.scale.resize(width, height);
      game.scale.setZoom(1 / pixelRatio);
    }).observe(parent);
  });

  platform.lifecycle.onPause(() => {
    platform.audio.suspend();
    game.loop.sleep();
  });
  platform.lifecycle.onResume(() => {
    platform.audio.resume();
    game.loop.wake();
  });
}

function hasWebGL(): boolean {
  return document.createElement("canvas").getContext("webgl") !== null;
}
