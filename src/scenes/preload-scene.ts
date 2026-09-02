import Phaser from "phaser";

export class PreloadScene extends Phaser.Scene {
  public constructor() {
    super("PreloadScene");
  }

  public create(): void {
    // Asset loading will be added here when the first real art pass begins.
    this.scene.start("MainScene");
  }
}
