import type Phaser from "phaser";

import { heightOf, type SpriteName } from "../art/sprites.js";
import { mixColor, palette } from "../config/palette.js";
import type {
  Butterfly,
  Cloud,
  Creature,
  Whale,
} from "../core/world/entities.js";
import type { WorldEvent } from "../core/world/events.js";
import { Depth } from "./depth.js";
import { CARRY_HEIGHT, EntityView, type Frame } from "./entity-view.js";

const { accents } = palette;

/** Opens and closes eyes at irregular, natural intervals. */
class Blink {
  private timer = 1 + Math.random() * 3;

  public shut(dt: number): boolean {
    this.timer -= dt;
    if (this.timer < -0.13) this.timer = 1.8 + Math.random() * 4;
    return this.timer < 0;
  }
}

export class CreatureView extends EntityView<Creature> {
  public readonly reach = { height: 0.1, radius: 0.13 };
  private readonly image: Phaser.GameObjects.Image;
  private readonly pose: SpriteName;
  private readonly blink = new Blink();
  private zzz = 1;
  private ripple = 0;
  private hop = 0;
  private hopSpeed = 0;

  public constructor(
    frame: Frame,
    creature: Creature,
    private readonly makeWaves: (view: CreatureView) => void,
  ) {
    super(frame, creature.species === "bunny" ? 0.22 : 0.24);
    this.pose = `animals/${creature.species}`;
    this.image = this.addArt(this.pose);
  }

  public react(event: WorldEvent): void {
    const { particles } = this.frame;
    switch (event.type) {
      case "hopped":
        this.leap(1.35);
        this.emote("environment/heart", 2);
        break;
      case "woke":
        this.leap(0.6);
        break;
      case "rolled":
        this.squash.kick(-3);
        this.dust(6);
        break;
      case "bonked":
        this.squash.kick(-6);
        this.emote("environment/star", 5);
        break;
      case "ate": {
        const { x, y } = this.pointAt(0.08);
        particles.burst(x, y, {
          sprite: "environment/dot",
          count: 7,
          spread: 1.4,
          speed: [0.15, 0.35],
          life: [0.4, 0.7],
          gravity: 0.9,
          size: [0.25, 0.5],
          tint: 0xff9f86,
        });
        this.emote("environment/heart", 3);
        break;
      }
      case "greeted":
        this.leap(0.95);
        this.emote("environment/heart", 4);
        break;
      case "sniffed":
        this.emote("environment/note", 1);
        break;
      case "lifted":
        this.lift.target = CARRY_HEIGHT;
        this.squash.kick(4);
        this.sway.kick(2);
        break;
      case "landed":
        this.lift.target = 0;
        this.squash.kick(-4);
        this.dust(5);
        break;
      case "splashed":
        this.lift.target = 0;
        this.splash(14);
        break;
      case "shook-dry":
        this.sway.kick(7);
        this.splash(10);
        break;
      case "nudged":
        this.squash.kick(-3 * event.strength);
        break;
      default:
    }
  }

  protected animate(creature: Creature): void {
    const { dt, time } = this.frame;
    const { mode, species } = creature;
    const rolling = mode === "roll";
    const sleeping = mode === "sleep";
    const eyesShut =
      sleeping || mode === "greet" || this.blink.shut(dt) || mode === "eat";
    if (!rolling && mode !== "held") this.face(creature.heading);

    if (rolling) {
      this.show(this.image, "animals/hedgehog-ball");
      this.image.setOrigin(0.5, 0.5);
      const radius = heightOf("animals/hedgehog-ball") / 2;
      this.image.y = -radius;
      this.image.rotation = creature.stride * Math.PI * 2;
      this.face(creature.heading);
    } else {
      this.show(
        this.image,
        eyesShut ? (`${this.pose}:shut` as SpriteName) : this.pose,
      );
      this.image.setOrigin(0.5, 1);
      this.image.y = 0;
      this.image.rotation = 0;
    }

    this.sway.target = 0;
    this.squash.target = 0;
    if (mode === "walk") {
      const phase = (creature.stride % 1) * Math.PI;
      if (species === "bunny") {
        this.image.y = -Math.sin(phase) * 0.075;
        this.squash.target = Math.sin(phase) * 0.12 - 0.05;
        this.sway.target = Math.cos(phase) * (this.facingLeft ? 0.1 : -0.1);
      } else {
        this.image.y = -Math.abs(Math.sin(phase * 2)) * 0.008;
        this.sway.target = Math.sin(phase * 2) * 0.07;
      }
    } else if (sleeping) {
      this.squash.target = -0.13 + Math.sin(time * 1.5 + creature.id) * 0.035;
      this.snore(dt);
    } else if (mode === "eat") {
      this.squash.target = Math.sin(time * 19) * 0.09;
    } else if (mode === "sniff") {
      this.sway.target = (this.facingLeft ? -1 : 1) * 0.12;
      this.squash.target = Math.sin(time * 11) * 0.03;
    } else if (mode === "held") {
      this.sway.target = Math.sin(time * 7) * 0.16;
      this.squash.target = 0.1;
    } else if (mode === "greet") {
      this.sway.target = Math.sin(time * 8 + creature.id) * 0.12;
    } else {
      this.squash.target = Math.sin(time * 2.4 + creature.id) * 0.018;
    }

    if (mode === "swim") {
      // Only the top half shows above the water.
      const { width, height } = this.image.frame;
      this.image.setCrop(0, 0, width, height * 0.62);
      this.image.y = heightOf(this.pose) * 0.36 + Math.sin(time * 5) * 0.008;
      this.ripple -= dt;
      if (this.ripple <= 0) {
        this.ripple = 0.5;
        this.makeWaves(this);
      }
    } else if (this.image.isCropped) {
      this.image.setCrop();
      this.image.isCropped = false;
    }

    if (this.hop > 0 || this.hopSpeed > 0) {
      this.hopSpeed -= 5.2 * dt;
      this.hop += this.hopSpeed * dt;
      if (this.hop <= 0) {
        this.squash.kick(this.hopSpeed * 2.6);
        this.hop = 0;
        this.hopSpeed = 0;
      }
      this.image.y -= this.hop;
    }
  }

  private leap(speed: number): void {
    this.hopSpeed = speed;
    this.squash.kick(4);
  }

  private snore(dt: number): void {
    this.zzz -= dt;
    if (this.zzz > 0 || this.at.facing < 0) return;
    this.zzz = 1.7;
    const { x, y } = this.pointAt(0.2);
    this.frame.particles.burst(x, y, {
      sprite: "environment/sleep",
      count: 1,
      angle: 0.5,
      spread: 0.2,
      speed: [0.09, 0.12],
      life: [1.6, 2],
      flutter: 0.06,
      alpha: 0.85,
      tint: 0xd9d4ff,
    });
  }

  private emote(sprite: SpriteName, count: number): void {
    if (this.at.facing < 0) return;
    const { x, y } = this.pointAt(0.27);
    this.frame.particles.burst(x, y, {
      sprite,
      count,
      spread: 0.8,
      speed: [0.2, 0.4],
      life: [0.8, 1.2],
      gravity: -0.05,
      drag: 1.8,
      flutter: 0.1,
      scatter: 0.04,
      tint: sprite === "environment/heart" ? 0xffffff : accents.sparkle,
    });
  }

  private dust(count: number): void {
    if (this.at.facing < 0) return;
    this.frame.particles.burst(this.at.x, this.at.y, {
      sprite: "environment/dot",
      count,
      spread: 1.6,
      speed: [0.12, 0.3],
      life: [0.3, 0.6],
      drag: 2,
      gravity: 0.2,
      size: [0.4, 0.9],
      tint: 0xe8efb8,
      alpha: 0.8,
    });
  }

  private splash(count: number): void {
    const { x, y } = this.pointAt(0.05);
    this.frame.particles.burst(x, y, {
      sprite: "environment/drop",
      count,
      spread: 1.3,
      speed: [0.35, 0.8],
      life: [0.4, 0.75],
      gravity: 2.2,
      size: [0.45, 0.8],
      aligned: true,
    });
    this.makeWaves(this);
  }
}

export class WhaleView extends EntityView<Whale> {
  public readonly reach = { height: 0.12, radius: 0.22 };
  protected override readonly levelling = 0.8;
  private readonly image: Phaser.GameObjects.Image;
  private readonly foam: Phaser.GameObjects.Image;
  private readonly blink = new Blink();
  private spouting = 0;

  public constructor(frame: Frame) {
    super(frame, 0.5);
    this.image = this.addArt("animals/whale");
    this.foam = this.addArt("environment/dot");
    this.foam.setOrigin(0.5, 0.5).setDisplaySize(0.46, 0.035).setAlpha(0.75);
  }

  public react(event: WorldEvent): void {
    if (event.type === "spouted") {
      this.spouting = 0.75;
      this.squash.kick(-4);
    } else if (event.type === "nudged") {
      this.squash.kick(-2.5);
    }
  }

  protected animate(whale: Whale): void {
    const { dt, time, particles } = this.frame;
    this.face(whale.heading);
    const happy = this.spouting > 0 || this.blink.shut(dt);
    this.show(this.image, happy ? "animals/whale:shut" : "animals/whale");
    this.image.y = 0.012 + Math.sin(time * 1.1) * 0.01;
    this.sway.target = Math.sin(time * 0.8) * 0.035;
    this.foam.setDisplaySize(0.45 + Math.sin(time * 1.7) * 0.02, 0.034);
    if (this.spouting <= 0) return;
    this.spouting -= dt;
    if (this.at.facing < 0) return;
    const { x, y } = this.pointAt(0.27);
    particles.burst(x, y, {
      sprite: "environment/drop",
      count: 2,
      angle: this.at.angle,
      spread: 0.34,
      speed: [0.95, 1.35],
      life: [0.8, 1.15],
      gravity: 2.1,
      size: [0.5, 1],
      aligned: true,
    });
  }
}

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

/** Height of the clouds above the ground, in planet radii. */
export const CLOUD_ALTITUDE = 0.66;

export class CloudView extends EntityView<Cloud> {
  public readonly reach = { height: 0.12, radius: 0.22 };
  private readonly image: Phaser.GameObjects.Image;
  protected override readonly levelling = 0.65;
  private gloom = 0;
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
      case "lifted":
        this.squash.kick(3);
        break;
      default:
    }
  }

  protected animate(cloud: Cloud): void {
    const { dt, time, particles, camera } = this.frame;
    const raining = cloud.rain > 0;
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
      particles.burst(
        x + Math.cos(this.at.angle) * side,
        y + Math.sin(this.at.angle) * side,
        {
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
        },
      );
    }
  }

  protected override baseTint(): number {
    return mixColor(0xffffff, palette.sprite.rainCloud, this.gloom);
  }

  protected override depth(lift: number): number {
    return super.depth(lift) + 1;
  }
}
