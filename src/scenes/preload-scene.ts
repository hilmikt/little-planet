import Phaser from "phaser";

import { buildAtlas } from "../art/atlas.js";
import type { PlatformAdapter } from "../core/platform.js";
import { loadGame } from "../game/save-game.js";

/** Prepares the artwork and the saved planet, then hands over to the game. */
export class PreloadScene extends Phaser.Scene {
  public constructor(private readonly platform: PlatformAdapter) {
    super("PreloadScene");
  }

  public create(): void {
    this.platform.lifecycle.firstFrameReady();
    void this.prepare();
  }

  private async prepare(): Promise<void> {
    const [game] = await Promise.all([
      loadGame(this.platform.storage),
      buildAtlas(this.textures),
    ]);
    this.platform.audio.prepare();
    this.scene.start("MainScene", game);
  }
}
