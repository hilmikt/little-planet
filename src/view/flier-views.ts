import type Phaser from "phaser";

import { heightOf } from "../art/sprites.js";
import { palette } from "../config/palette.js";
import type { Bird, Butterfly } from "../core/world/entities.js";
import type { WorldEvent } from "../core/world/events.js";
import { Blink } from "./creature-views.js";
import { Depth } from "./depth.js";
import { EntityView, type Frame } from "./entity-view.js";

const { accents } = palette;

export class ButterflyView extends EntityView<Butterfly> {
  public readonly reach = { height: 0.05, radius: 0.09 };
  private readonly wings: readonly Phaser.GameObjects.Image[];
  private readonly body: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Image;
  private excitement = 0;

  public constructor(frame: Frame, butterfly: Butterfly) {
    super(frame, 0.05);
    this.glow = this.addGlow(accents.firefly, -0.05, 0.9);
    const wing = (): Phaser.GameObjects.Image =>
      this.addArt(`animals/wing-${butterfly.hue}`, 0, -0.05).setOrigin(
        0.03,
        0.56,
      );
    this.wings = [wing(), wing()];
    this.body = this.addArt("animals/butterfly-body", 0, -0.01);
    this.lift.snap(0.3);
  }

  public react(event: WorldEvent): void {
    if (event.type !== "fluttered") return;
    this.excitement = 1;
    const { x, y } = this.pointAt(0.05);
    this.frame.particles.burst(x, y, {
      sprite: "environment/star",
      count: 6,
      speed: [0.15, 0.4],
      life: [0.5, 0.9],
      drag: 2,
      size: [0.3, 0.6],
      tint: accents.sparkle,
    });
  }

  protected animate(butterfly: Butterfly): void {
    const { dt, time, night } = this.frame;
    this.excitement = Math.max(0, this.excitement - dt * 0.6);
    const resting = butterfly.rest > 0 && this.excitement === 0;
    const beat = resting ? 2.2 : 13 + this.excitement * 10;
    const open =
      0.3 + 0.7 * Math.abs(Math.sin(time * beat * 0.5 + butterfly.id));
    this.wings.forEach((wing, i) => {
      const scale = heightOf("animals/wing-0") / wing.frame.height;
      wing.setScale(scale * open * (i === 0 ? 1 : -1), scale);
      // After dark they carry lanterns, and that is all you see of them.
      wing.setAlpha(1 - night);
    });
    this.body.setAlpha(1 - night);
    this.glow.setAlpha(
      night * (0.65 + 0.35 * Math.sin(time * 3 + butterfly.id)),
    );
    const wobble = Math.sin(time * 3.1 + butterfly.id) * 0.02;
    this.lift.target = resting
      ? 0.24
      : 0.36 + wobble + this.excitement * 0.2 + Math.sin(time * 9) * 0.01;
    this.sway.target = resting
      ? 0.08
      : Math.sin(time * 2.2 + butterfly.id) * 0.3;
  }

  protected override depth(lift: number): number {
    return super.depth(lift) + (this.at.facing < 0 ? 0 : Depth.Airborne / 2);
  }
}

/** How high above its foot a bird sits in a tree. */
const PERCH = 0.5;

export class BirdView extends EntityView<Bird> {
  public readonly reach = { height: 0.06, radius: 0.11 };
  private readonly body: Phaser.GameObjects.Image;
  private readonly wing: Phaser.GameObjects.Image;
  private readonly blink = new Blink();
  private singing = 0;
  private note = 0;
  private lastX = 0;

  public constructor(frame: Frame, bird: Bird) {
    super(frame, 0.1);
    this.body = this.addArt(`animals/bird-${bird.hue}`);
    this.wing = this.addArt(`animals/bird-wing-${bird.hue}`, 0.005, -0.065);
    this.wing.setOrigin(0.86, 0.2);
    this.lift.snap(0.9);
  }

  public react(event: WorldEvent): void {
    if (event.type === "sang") {
      this.singing = 1.3;
      this.squash.kick(4);
    } else if (event.type === "perched") {
      this.squash.kick(-3);
    }
  }

  protected animate(bird: Bird): void {
    const { dt, time, night, particles } = this.frame;
    const perched = bird.rest > 0 && bird.goal !== null;
    this.singing = Math.max(0, this.singing - dt);
    if (!perched && Math.abs(this.at.x - this.lastX) > 0.2) {
      this.facingLeft = this.at.x < this.lastX;
    }
    this.lastX = this.at.x;
    const asleep = perched && night > 0.5 && this.singing === 0;
    const shut = asleep || this.blink.shut(dt);
    this.show(
      this.body,
      shut ? `animals/bird-${bird.hue}:shut` : `animals/bird-${bird.hue}`,
    );
    this.wing.rotation = perched
      ? Math.sin(time * 18) * 0.2 * this.singing
      : 0.5 + Math.sin(time * 17 + bird.id) * 0.9;
    this.lift.target = perched ? PERCH : 0.85 + Math.sin(time * 3) * 0.03;
    this.sway.target = perched ? Math.sin(time * 1.3 + bird.id) * 0.05 : 0.12;
    if (this.singing <= 0 || this.at.facing < 0) return;
    this.note -= dt;
    if (this.note > 0) return;
    this.note = 0.28;
    const { x, y } = this.pointAt(0.1);
    particles.burst(x, y, {
      sprite: "environment/note",
      count: 1,
      angle: this.facingLeft ? -0.7 : 0.7,
      spread: 0.4,
      speed: [0.25, 0.35],
      life: [0.8, 1.2],
      drag: 1,
      flutter: 0.12,
      tint: bird.hue === 0 ? 0xbfe6ff : 0xffd0a0,
    });
  }

  protected override depth(lift: number): number {
    // Whichever tree it sits in, it stays in sight.
    return super.depth(lift) + (this.at.facing < 0 ? 0 : 0.3);
  }
}
