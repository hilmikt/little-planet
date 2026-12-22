import type Phaser from "phaser";

import { heightOf, type SpriteFile, type SpriteName } from "../art/sprites.js";
import { palette } from "../config/palette.js";
import type {
  Creature,
  CreatureSpecies,
  Whale,
} from "../core/world/entities.js";
import type { WorldEvent } from "../core/world/events.js";
import { CARRY_HEIGHT, EntityView, type Frame } from "./entity-view.js";

const { accents } = palette;
const GRAVITY = 5.2;

/** Opens and closes eyes at irregular, natural intervals. */
export class Blink {
  private timer = 1 + Math.random() * 3;

  public shut(dt: number): boolean {
    this.timer -= dt;
    if (this.timer < -0.13) this.timer = 1.8 + Math.random() * 4;
    return this.timer < 0;
  }
}

/** How wide a shadow each animal casts, and how high it goes with each step. */
const BUILD: Record<
  CreatureSpecies,
  { readonly shadow: number; readonly bounce: number; readonly top: number }
> = {
  bunny: { shadow: 0.22, bounce: 0.075, top: 0.27 },
  hedgehog: { shadow: 0.24, bounce: 0, top: 0.2 },
  frog: { shadow: 0.2, bounce: 0.12, top: 0.18 },
  fox: { shadow: 0.28, bounce: 0.025, top: 0.28 },
  kit: { shadow: 0.14, bounce: 0.055, top: 0.17 },
};

export class CreatureView extends EntityView<Creature> {
  public readonly reach = { height: 0.1, radius: 0.13 };
  private readonly image: Phaser.GameObjects.Image;
  private readonly pose: SpriteFile;
  private readonly build: (typeof BUILD)[CreatureSpecies];
  private readonly blink = new Blink();
  private zzz = 1;
  private ripple = 0;
  private hop = 0;
  private hopSpeed = 0;
  private gravity = GRAVITY;

  public constructor(
    frame: Frame,
    creature: Creature,
    private readonly makeWaves: (view: CreatureView) => void,
  ) {
    super(frame, BUILD[creature.species].shadow);
    this.build = BUILD[creature.species];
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
      case "launched":
        if (event.by === "moon") {
          // A slow, floaty hop; tapping the moon again does not lift it higher.
          if (this.leap(1.1)) this.gravity = 1.7;
        } else {
          this.leap(2);
          this.emote("environment/star", 4);
        }
        break;
      case "arrived":
        this.leap(1.2);
        this.emote("environment/heart", 4);
        break;
      case "perched":
        this.leap(0.5);
        this.emote("environment/note", 1);
        break;
      case "pounced":
        this.squash.kick(-4);
        this.dig(this.frame.snowAt(event.at) > 0.5);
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
      if (species !== "hedgehog") {
        this.image.y = -Math.sin(phase) * this.build.bounce;
        this.squash.target = Math.sin(phase) * 0.12 - 0.05;
        this.sway.target = Math.cos(phase) * (this.facingLeft ? 0.1 : -0.1);
      } else {
        this.image.y = -Math.abs(Math.sin(phase * 2)) * 0.008;
        this.sway.target = Math.sin(phase * 2) * 0.07;
      }
    } else if (mode === "pounce") {
      // Up, over, and down with the nose first.
      const t = 1 - Math.max(0, creature.timer) / 0.85;
      this.image.y = -Math.sin(t * Math.PI) * 0.2;
      this.sway.target = (this.facingLeft ? -1 : 1) * (t * 1.5 - 0.4);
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
      this.hopSpeed -= this.gravity * dt;
      this.hop += this.hopSpeed * dt;
      if (this.hop <= 0) {
        this.squash.kick(this.hopSpeed * 2.6);
        this.hop = 0;
        this.hopSpeed = 0;
        this.gravity = GRAVITY;
      }
      this.image.y -= this.hop;
    }
  }

  /** Jumps, unless already in the air: taps in a row must not climb higher. */
  private leap(speed: number): boolean {
    if (this.hop > 0) return false;
    this.hopSpeed = speed;
    this.squash.kick(4);
    return true;
  }

  private snore(dt: number): void {
    this.zzz -= dt;
    if (this.zzz > 0 || this.at.facing < 0) return;
    this.zzz = 1.7;
    const { x, y } = this.pointAt(this.build.top * 0.75);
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
    const { x, y } = this.pointAt(this.build.top);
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

  /** Snow or grass flies where a fox goes in head first. */
  private dig(snowy: boolean): void {
    if (this.at.facing < 0) return;
    this.frame.particles.burst(this.at.x, this.at.y, {
      sprite: snowy ? "environment/dot" : "environment/leaf",
      count: 12,
      spread: 1.1,
      speed: [0.3, 0.7],
      life: [0.5, 0.9],
      gravity: 1.6,
      size: [0.5, 1],
      spin: 4,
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
    } else if (event.type === "fed" || event.type === "answered") {
      this.spouting = event.type === "fed" ? 0.2 : 0.5;
      this.squash.kick(5);
      const { x, y } = this.pointAt(0.3);
      this.frame.particles.burst(x, y, {
        sprite: "environment/heart",
        count: 6,
        spread: 1,
        speed: [0.2, 0.45],
        life: [1, 1.5],
        gravity: -0.05,
        drag: 1.6,
        flutter: 0.1,
      });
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
