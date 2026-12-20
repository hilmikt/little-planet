import type Phaser from "phaser";

import { heightOf, type SpriteName } from "../art/sprites.js";
import { palette } from "../config/palette.js";
import { GROWN, OLD } from "../core/world/behaviors/tree.js";
import {
  stageOf,
  type Flower,
  type Fruit,
  type Mushroom,
  type Tree,
  type TreeSpecies,
} from "../core/world/entities.js";
import type { WorldEvent } from "../core/world/events.js";
import { CARRY_HEIGHT, EntityView, windAt, type Frame } from "./entity-view.js";

const { accents } = palette;

export const FRUIT_ART: Record<TreeSpecies, SpriteName> = {
  round: "objects/apple",
  blossom: "objects/cherry",
  pine: "objects/pinecone",
};

const flowerArt = (flower: Flower): SpriteName => {
  const { species, variant } = flower;
  const stage = stageOf(flower);
  if (stage < 1)
    return species === "lily" ? "plants/lily-pad" : "plants/sprout";
  if (stage < 2) return `plants/${species}-bud`;
  return variant === "plain"
    ? `plants/${species}`
    : `plants/${species}:${variant}`;
};

const RAINBOW = palette.rainbow.map((hex) => Number.parseInt(hex.slice(1), 16));

/** Light given off after dark, by species or by how the flower came to be. */
function glowOf({ species, variant }: Flower): number | null {
  if (variant === "moonlit") return accents.moon;
  if (species === "moonbell") return accents.moonbell;
  return species === "starflower" ? accents.sun : null;
}

/** Drinking makes plants quiver now and then rather than continuously. */
const sips = (dt: number): boolean => Math.random() < dt * 5;

export class FlowerView extends EntityView<Flower> {
  public readonly reach = { height: 0.12, radius: 0.12 };
  private readonly image: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Image;
  /** Seconds until it answers in the choir, if it is waiting to. */
  private singIn = Infinity;

  public constructor(frame: Frame, flower: Flower) {
    super(frame, 0.16);
    this.glow = this.addGlow(
      0xffffff,
      -heightOf(`plants/${flower.species}`) * 0.65,
      1.5,
    );
    this.image = this.addArt(flowerArt(flower));
  }

  public react(event: WorldEvent, flower: Flower): void {
    switch (event.type) {
      case "grew":
        this.show(this.image, flowerArt(flower));
        this.size.value *= 0.55;
        this.size.kick(5);
        this.sway.kick(Math.random() < 0.5 ? -1.2 : 1.2);
        this.celebrate(flower, event.stage);
        break;
      case "varied":
        this.show(this.image, flowerArt(flower));
        this.size.value *= 0.7;
        this.size.kick(5);
        this.celebrate(flower, 3);
        break;
      case "chimed":
        this.singIn = event.delay;
        break;
      case "drank":
        if (sips(this.frame.dt)) this.squash.kick(1.4);
        break;
      case "nudged":
        this.squash.kick(-2 * event.strength);
        this.sway.kick(event.strength * 3);
        break;
      case "planted":
        this.puff(flower.species === "lily");
        break;
      default:
    }
  }

  protected animate(flower: Flower): void {
    const { dt, time, night, particles } = this.frame;
    const stage = stageOf(flower);
    const progress = flower.growth - stage;
    this.size.target = stage >= 3 ? 1.24 : 0.94 + progress * 0.14;
    if (flower.species === "lily") {
      // Rides the water instead of bending in the wind.
      this.sway.target = Math.sin(time * 1.1 + flower.id) * 0.03;
      this.image.y = 0.02 + Math.sin(time * 1.4 + flower.id) * 0.004;
    } else {
      this.sway.target = windAt(flower.pos, this.frame);
    }
    const glow = stage >= 2 ? glowOf(flower) : null;
    const pulse = 0.75 + 0.25 * Math.sin(time * 1.6 + flower.id);
    this.glow
      .setTint(glow ?? 0xffffff)
      .setAlpha(glow === null ? 0 : (0.08 + night * 0.67) * pulse);
    this.singIn -= dt;
    if (this.singIn <= 0) {
      this.singIn = Infinity;
      this.sing(flower);
    }
    // Flowers in full glory shimmer once in a while.
    const special = flower.variant !== "plain" && stage >= 2;
    const shimmer = special ? 0.9 : stage >= 3 ? 0.35 : 0;
    if (this.at.facing > 0.1 && Math.random() < dt * shimmer) {
      const { x, y } = this.pointAt(0.24);
      particles.burst(x, y, {
        sprite: "environment/star",
        count: 1,
        speed: [0.02, 0.06],
        life: [0.7, 1.1],
        size: [0.4, 0.7],
        scatter: 0.09,
        tint: this.sparkleOf(flower),
        spin: 1.5,
      });
    }
  }

  private sparkleOf({ variant }: Flower): number {
    if (variant === "frosted") return 0xe4f6ff;
    if (variant !== "rainbow") return accents.sparkle;
    return (
      RAINBOW[Math.floor(Math.random() * RAINBOW.length)] ?? accents.sparkle
    );
  }

  private sing(flower: Flower): void {
    this.squash.kick(4);
    this.sway.kick(Math.random() < 0.5 ? -2 : 2);
    if (this.at.facing < 0) return;
    const { x, y } = this.pointAt(0.26);
    const tint = accents.petals[flower.species];
    this.frame.particles.burst(x, y, {
      sprite: "environment/note",
      count: 1,
      spread: 0.35,
      speed: [0.22, 0.3],
      life: [0.9, 1.2],
      drag: 1.2,
      flutter: 0.12,
      tint,
    });
    this.frame.particles.burst(x, y, {
      sprite: "environment/petal",
      count: 4,
      spread: 1.5,
      speed: [0.18, 0.4],
      life: [0.9, 1.5],
      gravity: 0.35,
      drag: 1.6,
      flutter: 0.1,
      spin: 4,
      tint,
    });
  }

  private celebrate(flower: Flower, stage: number): void {
    if (this.at.facing < 0) return;
    const { particles } = this.frame;
    const { x, y } = this.pointAt(stage >= 2 ? 0.22 : 0.1);
    if (stage >= 2) {
      particles.burst(x, y, {
        sprite: "environment/petal",
        count: stage >= 3 ? 14 : 9,
        speed: [0.3, 0.75],
        life: [0.9, 1.6],
        gravity: 0.4,
        drag: 2.2,
        flutter: 0.14,
        spin: 5,
        tint: accents.petals[flower.species],
      });
    } else {
      particles.burst(x, y, {
        sprite: "environment/leaf",
        count: 5,
        spread: 1.4,
        speed: [0.2, 0.45],
        life: [0.6, 1],
        gravity: 0.6,
        drag: 1.5,
        spin: 5,
      });
    }
    particles.burst(x, y, {
      sprite: "environment/star",
      count: stage >= 3 ? 7 : 3,
      speed: [0.15, 0.5],
      life: [0.5, 0.9],
      drag: 2,
      size: [0.4, 0.8],
      tint: accents.sparkle,
      spin: 2,
    });
  }

  private puff(wet: boolean): void {
    if (this.at.facing < 0) return;
    this.frame.particles.burst(this.at.x, this.at.y, {
      sprite: wet ? "environment/drop" : "environment/dot",
      count: 6,
      spread: 1.5,
      speed: [0.1, 0.3],
      life: [0.35, 0.6],
      gravity: 0.5,
      size: [0.4, 0.8],
      tint: wet ? 0xffffff : 0xb48a6e,
    });
  }
}

/** Where fruit hangs in each crown, in planet radii from the foot. */
const FRUIT_SPOTS: Record<TreeSpecies, readonly (readonly [number, number])[]> =
  {
    round: [
      [-0.11, -0.22],
      [0.12, -0.27],
      [0.0, -0.36],
    ],
    blossom: [
      [-0.13, -0.24],
      [0.14, -0.23],
      [0.03, -0.33],
    ],
    pine: [
      [-0.08, -0.14],
      [0.09, -0.17],
      [0.01, -0.29],
    ],
  };

export class TreeView extends EntityView<Tree> {
  public readonly reach = { height: 0.26, radius: 0.2 };
  private readonly image: Phaser.GameObjects.Image;
  private readonly fruit: Phaser.GameObjects.Image[];
  private readonly snow: Phaser.GameObjects.Image;
  /** An old tree gets a door, a window, and a light on at night. */
  private readonly home: Phaser.GameObjects.Image[];
  private readonly lamp: Phaser.GameObjects.Image;

  public constructor(frame: Frame, tree: Tree) {
    super(frame, 0.34);
    this.image = this.addArt(this.artFor(tree));
    this.snow = this.addArt(`plants/tree-${tree.species}-snow`).setAlpha(0);
    const windowHeight = tree.species === "pine" ? -0.24 : -0.27;
    this.home = [
      this.addArt("plants/door", 0, 0.004),
      this.addArt("plants/window", 0.03, windowHeight),
    ];
    this.lamp = this.addGlow(accents.lamp, -0.08, 1.2);
    this.fruit = FRUIT_SPOTS[tree.species].map(([x, y]) =>
      this.addArt(FRUIT_ART[tree.species], x, y, 0.8).setVisible(false),
    );
  }

  public react(event: WorldEvent, tree: Tree): void {
    switch (event.type) {
      case "grew":
        this.show(this.image, this.artFor(tree));
        this.squash.kick(3.4);
        this.rustle(tree, 8);
        break;
      case "shaken":
        this.squash.kick(-1.6 * event.strength);
        this.sway.kick((Math.random() < 0.5 ? -1 : 1) * 2.6 * event.strength);
        this.rustle(tree, Math.round(7 * event.strength));
        break;
      case "drank":
        if (sips(this.frame.dt)) this.squash.kick(0.5);
        break;
      case "planted":
        this.squash.kick(3);
        break;
      default:
    }
  }

  protected animate(tree: Tree): void {
    const stage = stageOf(tree);
    const { night, time, snowAt } = this.frame;
    const old = Math.max(0, tree.growth - GROWN);
    this.size.target =
      stage < GROWN ? 0.82 + (tree.growth - stage) * 0.18 : 1 + old * 0.34;
    this.sway.target = windAt(tree.pos, this.frame) * (0.6 - old * 0.3);
    this.fruit.forEach((image, i) =>
      image.setVisible(stage >= GROWN && i < tree.fruit),
    );
    this.snow.setAlpha(stage > 0 ? snowAt(tree.pos) : 0);
    for (const image of this.home) image.setVisible(stage >= OLD);
    this.lamp.setAlpha(
      stage >= OLD ? night * (0.75 + 0.1 * Math.sin(time * 5)) : 0,
    );
  }

  private artFor(tree: Tree): SpriteName {
    return stageOf(tree) === 0
      ? "plants/sapling"
      : `plants/tree-${tree.species}`;
  }

  private rustle(tree: Tree, count: number): void {
    if (this.at.facing < -0.1) return;
    const grown = stageOf(tree) > 0;
    const { x, y } = this.pointAt(grown ? 0.34 : 0.16);
    this.frame.particles.burst(x, y, {
      sprite:
        tree.species === "blossom" ? "environment/petal" : "environment/leaf",
      count,
      speed: [0.08, 0.35],
      life: [1.2, 2.2],
      gravity: 0.22,
      drag: 1.8,
      flutter: 0.2,
      spin: 3,
      scatter: grown ? 0.16 : 0.06,
      tint: accents.leaves[tree.species],
    });
  }
}

export class MushroomView extends EntityView<Mushroom> {
  public readonly reach = { height: 0.07, radius: 0.09 };
  private readonly glow: Phaser.GameObjects.Image;

  public constructor(frame: Frame) {
    super(frame, 0.17);
    this.glow = this.addGlow(accents.mushroom, -0.09, 1.3);
    this.addArt("plants/mushroom");
  }

  public react(event: WorldEvent): void {
    if (event.type !== "bounced" && event.type !== "planted") return;
    this.squash.kick(-5.5);
    if (this.at.facing < 0) return;
    const { x, y } = this.pointAt(0.13);
    this.frame.particles.burst(x, y, {
      sprite: "environment/dot",
      count: 8,
      spread: 1.1,
      speed: [0.15, 0.4],
      life: [1, 1.8],
      gravity: -0.05,
      drag: 1.8,
      flutter: 0.12,
      size: [0.25, 0.5],
      tint: accents.mushroom,
      glow: this.frame.night > 0.5,
    });
  }

  protected animate(mushroom: Mushroom): void {
    const { night, time } = this.frame;
    const pulse = 0.7 + 0.3 * Math.sin(time * 1.2 + mushroom.id * 2);
    this.glow.setAlpha(night * 0.8 * pulse);
  }
}

export class FruitView extends EntityView<Fruit> {
  public readonly reach = { height: 0.05, radius: 0.08 };
  private readonly image: Phaser.GameObjects.Image;
  /** Height and speed while dropping from the tree. */
  private drop = 0;
  private fall = 0;

  public constructor(frame: Frame, fruit: Fruit) {
    super(frame, 0.1);
    this.image = this.addArt(FRUIT_ART[fruit.species]);
  }

  public react(event: WorldEvent): void {
    switch (event.type) {
      case "fruit-fell":
        this.settle();
        this.drop = 0.3;
        break;
      case "lifted":
        this.lift.target = CARRY_HEIGHT;
        this.squash.kick(3);
        break;
      case "landed":
        this.lift.target = 0;
        this.squash.kick(-3);
        break;
      case "bounced":
        this.fall = 0.75;
        this.drop = 0.01;
        this.sway.kick(4);
        break;
      default:
    }
  }

  protected animate(): void {
    const { dt } = this.frame;
    if (this.drop > 0) {
      this.fall -= 3.6 * dt;
      this.drop += this.fall * dt;
      if (this.drop <= 0) {
        const bounce = -this.fall * 0.42;
        this.squash.kick(this.fall * 3.5);
        this.fall = bounce > 0.18 ? bounce : 0;
        this.drop = bounce > 0.18 ? 0.001 : 0;
      }
    }
    this.image.y = -this.drop;
  }
}
