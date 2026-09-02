import Phaser from "phaser";

import type { InteractiveEntityId } from "../core/entities/interactive-entity.js";
import { createInitialGameState, type GameState } from "../core/game-state.js";
import {
  InteractionSystem,
  rotatePlanet,
} from "../core/systems/interaction-system.js";
import type { PlatformAdapter } from "../core/platform.js";
import { PlanetView } from "../ui/planet-view.js";

export class MainScene extends Phaser.Scene {
  private readonly interactionSystem = new InteractionSystem();
  private platform!: PlatformAdapter;
  private gameState: GameState = createInitialGameState();
  private planetView!: PlanetView;
  private title!: Phaser.GameObjects.Text;
  private resetControl!: Phaser.GameObjects.Text;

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
    this.cameras.main.setBackgroundColor("#101a34");
    this.planetView = new PlanetView(this, {
      onInteract: (target) => this.interact(target),
      onRotate: (deltaRadians) => this.rotatePlanet(deltaRadians),
      onPlanetTap: () => this.planetView.pulsePlanet(),
    });
    this.createChrome();
    this.layout();
    this.planetView.render(this.gameState);
    this.scale.on(Phaser.Scale.Events.RESIZE, () => this.layout());
    void this.platform.lifecycle.start();

    this.time.delayedCall(650, () =>
      this.planetView.playEffects(["flower-bloom"]),
    );
  }

  private createChrome(): void {
    this.title = this.add
      .text(0, 0, "Little Planet", {
        color: "#f4fbff",
        fontFamily: "Arial, sans-serif",
        fontSize: "28px",
        fontStyle: "bold",
      })
      .setOrigin(0.5, 0);

    this.resetControl = this.add
      .text(0, 0, "↻  Reset", {
        color: "#d2e7ff",
        fontFamily: "Arial, sans-serif",
        fontSize: "16px",
        backgroundColor: "#223257",
        padding: { x: 12, y: 8 },
      })
      .setOrigin(1, 0.5)
      .setInteractive({ useHandCursor: true });
    this.resetControl.on(Phaser.Input.Events.POINTER_DOWN, () => this.reset());
  }

  private layout(): void {
    this.title.setPosition(this.scale.width / 2, 16);
    this.resetControl.setPosition(this.scale.width - 16, 31);
    this.planetView.layout();
    this.planetView.render(this.gameState);
  }

  private interact(target: InteractiveEntityId): void {
    const result = this.interactionSystem.interact(target, this.gameState);
    this.gameState = result.state;
    this.planetView.render(this.gameState);
    this.planetView.playEffects(result.effects);
    void this.platform.audio.playEffect(target);
  }

  private rotatePlanet(deltaRadians: number): void {
    this.gameState = rotatePlanet(this.gameState, deltaRadians);
    this.planetView.render(this.gameState);
  }

  private reset(): void {
    this.gameState = createInitialGameState();
    this.planetView.reset();
    this.planetView.render(this.gameState);
    this.planetView.pulsePlanet();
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
