import type Phaser from "phaser";

import { mixColor, palette } from "../config/palette.js";
import type { Cloud } from "../core/world/entities.js";
import type { WorldEvent } from "../core/world/events.js";
import { EntityView, type Frame } from "./entity-view.js";

/** Height of the clouds above the ground, in planet radii. */
export const CLOUD_ALTITUDE = 0.66;

export class CloudView extends EntityView<Cloud> {
  public readonly reach = { height: 0.12, radius: 0.22 };
  private readonly image: Phaser.GameObjects.Image;
  protected override readonly levelling = 0.65;
  private gloom = 0;
  private darkness = 1;
  private drops = 0;

  public override get carryHeight(): number {
    return CLOUD_ALTITUDE;
  }

  public constructor(frame: Frame, cloud: Cloud) {
    super(frame, 0.01);
    this.shadow.setVisible(false);
    this.image = this.addArt(`environment/cloud-${cloud.shape}`);
    this.lift.snap(CLOUD_ALTITUDE);
  }

  public react(event: WorldEvent): void {
    switch (event.type) {
      case "nudged":
        this.squash.kick(-3.2 * event.strength);
        this.sway.kick(1.2);
        break;
      case "rain-started":
        this.squash.kick(3);
        break;
      case "rain-stopped":
        this.squash.kick(2);
        break;
      case "cloud-empty": {
        // Nothing left but a few wisps.
        const { x, y } = this.pointAt(0.06);
        this.frame.particles.burst(x, y, {
          sprite: "environment/dot",
          count: 5,
          speed: [0.1, 0.25],
          life: [0.5, 0.9],
          drag: 2,
          size: [0.6, 1.2],
          alpha: 0.7,
        });
        break;
      }
      case "refilled":
        this.squash.kick(4);
        break;
      case "lifted":
        this.squash.kick(3);
        break;
      default:
    }
  }

  protected animate(cloud: Cloud): void {
    const { dt, time, particles, camera } = this.frame;
    const raining = cloud.rain > 0;
    this.darkness = cloud.snowing ? 0.45 : 1;
    this.gloom += ((raining ? 1 : 0) - this.gloom) * Math.min(1, dt * 4);
    this.size.target = 0.66 + cloud.fill * 0.34;
    this.lift.target = CLOUD_ALTITUDE + Math.sin(time * 0.9 + cloud.id) * 0.015;
    this.squash.target = raining ? Math.sin(time * 14) * 0.02 : 0;
    this.image.setAlpha(this.at.facing < -0.3 ? 0.9 : 0.97);
    if (!raining || this.at.facing < -0.2) return;

    // Rain falls from the base of the cloud along the planet's own "down".
    this.drops += dt * 34;
    while (this.drops >= 1) {
      this.drops -= 1;
      const side =
        (Math.random() - 0.5) * 0.36 * this.size.value * camera.radius;
      const { x, y } = this.pointAt(0.02);
      const dropX = x + Math.cos(this.at.angle) * side;
      const dropY = y + Math.sin(this.at.angle) * side;
      if (cloud.snowing) {
        // A third as many flakes as drops: they stay in the air for longer.
        if (Math.random() > 0.35) continue;
        particles.burst(dropX, dropY, {
          sprite: "environment/snowflake",
          count: 1,
          angle: this.at.angle + Math.PI,
          spread: 0.25,
          speed: [0.38, 0.5],
          life: [1.2, 1.5],
          size: [0.5, 1],
          flutter: 0.16,
          spin: 2,
          alpha: 0.95,
        });
        continue;
      }
      particles.burst(dropX, dropY, {
        sprite: "environment/drop",
        count: 1,
        angle: this.at.angle + Math.PI,
        spread: 0.02,
        speed: [1.25, 1.45],
        life: [0.42, 0.5],
        gravity: 0.3,
        size: [0.55, 0.95],
        alpha: 0.95,
        aligned: true,
      });
    }
  }

  protected override baseTint(): number {
    return mixColor(
      0xffffff,
      palette.sprite.rainCloud,
      this.gloom * this.darkness,
    );
  }

  protected override depth(lift: number): number {
    return super.depth(lift) + 1;
  }
}
