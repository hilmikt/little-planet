import type Phaser from "phaser";

import { heightOf, type SpriteFile } from "../art/sprites.js";
import { palette } from "../config/palette.js";
import type {
  Boulder,
  Keepsake,
  KeepsakeSpecies,
} from "../core/world/entities.js";
import type { WorldEvent } from "../core/world/events.js";
import { CARRY_HEIGHT, EntityView, type Frame } from "./entity-view.js";

const { accents } = palette;

export class BoulderView extends EntityView<Boulder> {
  public readonly reach = { height: 0.09, radius: 0.13 };
  private readonly glow: Phaser.GameObjects.Image;

  public constructor(frame: Frame) {
    super(frame, 0.34);
    this.addArt("objects/boulder");
    this.glow = this.addGlow(accents.crystal, -0.02, 1);
  }

  public react(event: WorldEvent): void {
    if (event.type !== "nudged") return;
    // It gives a little, which says that it could be opened.
    this.sway.kick(Math.random() < 0.5 ? -1.2 : 1.2);
    this.glint(4);
  }

  protected animate(boulder: Boulder): void {
    const { dt, time, night } = this.frame;
    const pulse = 0.6 + 0.4 * Math.sin(time * 1.4 + boulder.id);
    this.glow.setAlpha((0.1 + night * 0.35) * pulse);
    if (Math.random() < dt * 0.3) this.glint(1);
  }

  private glint(count: number): void {
    if (this.at.facing < 0) return;
    const { x, y } = this.pointAt(0.1);
    this.frame.particles.burst(x, y, {
      sprite: "environment/star",
      count,
      speed: [0.05, 0.3],
      life: [0.5, 0.9],
      drag: 2,
      size: [0.3, 0.6],
      scatter: 0.05,
      tint: accents.crystal,
      spin: 2,
    });
  }
}

interface Look {
  readonly shadow: number;
  /** Centre and radius of the area that answers to touch. */
  readonly reach: { readonly height: number; readonly radius: number };
  /** Laid over the art while it is lit. */
  readonly light?: SpriteFile;
  readonly glow?: {
    readonly tint: number;
    readonly height: number;
    readonly size: number;
  };
  readonly sparkle: number;
}

const LOOKS: Record<KeepsakeSpecies, Look> = {
  crystal: {
    shadow: 0.2,
    reach: { height: 0.1, radius: 0.12 },
    glow: { tint: accents.crystal, height: 0.1, size: 1.6 },
    sparkle: accents.crystal,
  },
  shell: {
    shadow: 0.15,
    reach: { height: 0.06, radius: 0.1 },
    sparkle: 0xffd3c2,
  },
  snowman: {
    shadow: 0.2,
    reach: { height: 0.13, radius: 0.13 },
    sparkle: 0xffffff,
  },
  star: {
    shadow: 0.13,
    reach: { height: 0.07, radius: 0.12 },
    glow: { tint: accents.sun, height: 0.07, size: 1.5 },
    sparkle: accents.sparkle,
  },
  lantern: {
    shadow: 0.12,
    reach: { height: 0.16, radius: 0.13 },
    light: "objects/lantern-light",
    glow: { tint: accents.lamp, height: 0.17, size: 1.9 },
    sparkle: accents.sun,
  },
  windmill: {
    shadow: 0.24,
    reach: { height: 0.2, radius: 0.18 },
    sparkle: 0xfff6ea,
  },
  cottage: {
    shadow: 0.36,
    reach: { height: 0.14, radius: 0.17 },
    light: "objects/cottage-light",
    glow: { tint: accents.lamp, height: 0.07, size: 1.5 },
    sparkle: accents.sun,
  },
};

/** Where a falling star comes from, in planet radii above the ground. */
const FALL_HEIGHT = 2.6;
const FALL_SECONDS = 0.85;

/** Things to find, keep and arrange. */
export class KeepsakeView extends EntityView<Keepsake> {
  public readonly reach: Look["reach"];
  private readonly look: Look;
  private readonly image: Phaser.GameObjects.Image;
  private readonly light: Phaser.GameObjects.Image | null;
  private readonly glow: Phaser.GameObjects.Image | null;
  private readonly sails: Phaser.GameObjects.Image | null;
  private spin = 0.5;
  private shine: number;
  private smoke = 0;
  /** Seconds left of falling from the sky. */
  private falling = 0;

  public constructor(frame: Frame, keepsake: Keepsake) {
    const look = LOOKS[keepsake.species];
    super(frame, look.shadow);
    this.look = look;
    this.reach = look.reach;
    this.shine = keepsake.lit ? 1 : 0;
    this.image = this.addArt(`objects/${keepsake.species}`);
    this.light = look.light === undefined ? null : this.addArt(look.light);
    this.glow =
      look.glow === undefined
        ? null
        : this.addGlow(look.glow.tint, 0, look.glow.size).setOrigin(0.5);
    if (look.glow !== undefined) this.glow?.setY(-look.glow.height);
    this.sails =
      keepsake.species === "windmill"
        ? this.addArt("objects/windmill-sails", 0, -0.335).setOrigin(0.5)
        : null;
  }

  public react(event: WorldEvent, keepsake: Keepsake): void {
    switch (event.type) {
      case "star-fell":
        this.settle();
        this.falling = FALL_SECONDS;
        break;
      case "planted":
      case "given":
        this.sparkle(event.type === "given" ? 14 : 8);
        break;
      case "used":
        this.squash.kick(keepsake.species === "windmill" ? 2 : 4);
        this.sway.kick(Math.random() < 0.5 ? -1.4 : 1.4);
        this.sparkle(5);
        if (keepsake.species === "windmill") this.spin = 13;
        if (keepsake.species === "shell") this.song();
        break;
      case "lifted":
        this.lift.target = CARRY_HEIGHT;
        this.squash.kick(3);
        break;
      case "landed":
        this.lift.target = 0;
        this.squash.kick(-3.5);
        break;
      case "nudged":
        this.squash.kick(-2 * event.strength);
        break;
      default:
    }
  }

  protected animate(keepsake: Keepsake): void {
    const { dt, time, night, calm } = this.frame;
    const { species } = keepsake;
    this.shine += ((keepsake.lit ? 1 : 0) - this.shine) * Math.min(1, dt * 5);
    this.light?.setAlpha(this.shine);
    const flicker = 0.9 + 0.1 * Math.sin(time * 6 + keepsake.id);
    // Stars shine by themselves; everything else only once it is switched on.
    const strength = species === "star" ? 1 : this.shine;
    this.glow?.setAlpha(strength * flicker * (0.2 + night * 0.7));
    this.sway.target = keepsake.held ? Math.sin(time * 6) * 0.08 : 0;

    if (this.sails !== null) {
      const breeze = calm ? 0 : 0.5;
      this.spin += (breeze - this.spin) * Math.min(1, dt * 0.5);
      this.sails.rotation += this.spin * dt;
    }
    if (species === "cottage" && keepsake.lit) this.puffSmoke(dt);
    if (species === "star" && !keepsake.held) {
      this.image.y = -Math.abs(Math.sin(time * 2)) * 0.01;
      if (Math.random() < dt * 1.2) this.sparkle(1);
    }
    if (this.falling > 0) this.fall(dt);
  }

  private fall(dt: number): void {
    this.falling = Math.max(0, this.falling - dt);
    const height = FALL_HEIGHT * (this.falling / FALL_SECONDS);
    this.figure.setAlpha(Math.min(1, (FALL_SECONDS - this.falling) * 6));
    this.image.y = -height;
    this.image.rotation = height * 3;
    if (this.at.facing < -0.2) return;
    const { x, y } = this.pointAt(height + 0.07);
    this.frame.particles.burst(x, y, {
      sprite: "environment/star",
      count: this.falling > 0 ? 2 : 16,
      speed: this.falling > 0 ? [0.02, 0.12] : [0.3, 0.8],
      life: [0.5, 1],
      drag: 2,
      size: [0.4, 0.9],
      tint: accents.sparkle,
      spin: 3,
    });
    if (this.falling > 0) return;
    this.image.setPosition(0, 0).setRotation(0);
    this.squash.kick(-6);
  }

  private puffSmoke(dt: number): void {
    this.smoke -= dt;
    if (this.smoke > 0 || this.at.facing < 0) return;
    this.smoke = 0.7;
    const { x, y } = this.pointAt(heightOf("objects/cottage"));
    const side = this.frame.camera.radius * 0.08;
    this.frame.particles.burst(x + side, y, {
      sprite: "environment/dot",
      count: 1,
      spread: 0.2,
      speed: [0.08, 0.12],
      life: [1.8, 2.4],
      gravity: -0.03,
      flutter: 0.06,
      size: [0.6, 1.1],
      alpha: 0.55,
      tint: 0xf3ecff,
    });
  }

  private song(): void {
    if (this.at.facing < 0) return;
    const { x, y } = this.pointAt(0.1);
    this.frame.particles.burst(x, y, {
      sprite: "environment/note",
      count: 4,
      spread: 0.9,
      speed: [0.2, 0.4],
      life: [1, 1.6],
      drag: 1,
      flutter: 0.14,
      tint: 0xbfe6ff,
    });
  }

  private sparkle(count: number): void {
    if (this.at.facing < 0) return;
    const { x, y } = this.pointAt(this.look.reach.height);
    this.frame.particles.burst(x, y, {
      sprite: "environment/star",
      count,
      speed: [0.1, 0.45],
      life: [0.5, 1],
      drag: 2,
      size: [0.35, 0.75],
      scatter: 0.06,
      tint: this.look.sparkle,
      spin: 2,
    });
  }
}
