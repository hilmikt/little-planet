import Phaser from "phaser";

import { createInitialGameState, type GameState } from "../core/game-state.js";
import type { PlatformAdapter } from "../core/platform.js";

const GAME_STATE_KEY = "little-planet.game-state";

export class MainScene extends Phaser.Scene {
  private platform!: PlatformAdapter;
  private gameState: GameState = createInitialGameState();
  private planet!: Phaser.GameObjects.Arc;
  private title!: Phaser.GameObjects.Text;
  private detail!: Phaser.GameObjects.Text;

  public constructor() {
    super("MainScene");
  }

  public create(): void {
    const platform: unknown = this.registry.get("platform");
    if (!isPlatformAdapter(platform)) {
      throw new Error(
        "MainScene requires a platform adapter in the Phaser registry.",
      );
    }

    this.platform = platform;
    this.createPlaceholderShell();
    this.scale.on(Phaser.Scale.Events.RESIZE, () => this.layout());
    void this.platform.lifecycle.start();
    void this.restoreState();
  }

  private createPlaceholderShell(): void {
    this.planet = this.add.circle(0, 0, 96, 0x66d9ef, 1);
    this.planet.setStrokeStyle(4, 0xb8f5ff, 1);
    this.title = this.add
      .text(0, 0, "Little Planet", {
        color: "#f5fbff",
        fontFamily: "Arial, sans-serif",
        fontSize: "42px",
        fontStyle: "bold",
      })
      .setOrigin(0.5);
    this.detail = this.add
      .text(0, 0, this.getDetailText(), {
        color: "#a8b7d4",
        fontFamily: "Arial, sans-serif",
        fontSize: "18px",
      })
      .setOrigin(0.5);
    this.layout();
  }

  private layout(): void {
    const centerX = this.scale.width / 2;
    const centerY = this.scale.height / 2;
    this.planet.setPosition(centerX, centerY - 28);
    this.title.setPosition(centerX, centerY + 112);
    this.detail.setPosition(centerX, centerY + 150);
  }

  private async restoreState(): Promise<void> {
    const savedState =
      await this.platform.storage.load<GameState>(GAME_STATE_KEY);
    if (savedState !== null) {
      this.gameState = savedState;
      this.detail.setText(this.getDetailText());
    }
  }

  private getDetailText(): string {
    return `Architecture shell · ${this.platform.id} · state v${this.gameState.version}`;
  }
}

function isPlatformAdapter(value: unknown): value is PlatformAdapter {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Partial<PlatformAdapter>;
  return (
    candidate.id !== undefined &&
    candidate.storage !== undefined &&
    candidate.audio !== undefined &&
    candidate.lifecycle !== undefined &&
    candidate.capabilities !== undefined
  );
}
