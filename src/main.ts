import Phaser from "phaser";

import { platformId } from "./config/game-config.js";
import { createPhaserConfig, measure } from "./config/phaser-config.js";
import { Sharpness } from "./config/sharpness.js";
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
  const sharpness = new Sharpness();
  const game = new Phaser.Game({
    ...createPhaserConfig(parent, sharpness),
    scene: [new PreloadScene(platform), new MainScene(platform)],
  });

  game.events.once(Phaser.Core.Events.READY, () => {
    const fit = (): void => {
      const { width, height, pixelRatio } = measure(parent, sharpness);
      // In this order: only setZoom always updates the size on the page.
      game.scale.resize(width, height);
      game.scale.setZoom(1 / pixelRatio);
    };
    new ResizeObserver(fit).observe(parent);
    let last = performance.now();
    game.events.on(Phaser.Core.Events.POST_RENDER, () => {
      const now = performance.now();
      if (sharpness.observe(now - last, 1 / game.scale.zoom)) fit();
      last = now;
    });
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
