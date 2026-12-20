import Phaser from "phaser";

import { ATLAS } from "../art/atlas.js";
import { heightOf, type SpriteName } from "../art/sprites.js";
import { mixColor, multiply, palette } from "../config/palette.js";
import type { Projection } from "../core/math/planet-camera.js";
import { angleBetween, normalize, type Vec3 } from "../core/math/vec3.js";
import { climateOf } from "../core/world/climates.js";
import type { Terrain } from "../core/world/terrain.js";
import { Depth } from "./depth.js";
import { windAt, type Frame } from "./entity-view.js";
import { Spring } from "./spring.js";

interface Tuft {
  readonly image: Phaser.GameObjects.Image;
  readonly pos: Vec3;
  readonly sway: Spring;
  readonly scale: number;
  readonly name: SpriteName;
  /** How lush the planet must be before this one comes up. */
  readonly from: number;
  shown: number;
}

const GRASS = ["environment/grass-0", "environment/grass-1"] as const;
const SPECKS = [
  "environment/speck-0",
  "environment/speck-1",
  "environment/speck-2",
] as const;
const COUNT = 110;

/**
 * Grass, wildflowers, pebbles and reeds: scenery that is not simulated but
 * still bends when touched. More of it comes up as the planet gets livelier.
 */
export class Decor {
  private tufts: Tuft[] = [];
  private shape = -1;
  private blades = 0xffffff;
  private readonly at: Projection = {
    x: 0,
    y: 0,
    facing: 0,
    angle: 0,
    scale: 1,
  };

  public constructor(private readonly frame: Frame) {}

  /** Lays everything out for a coastline. */
  public plant(terrain: Terrain): void {
    if (terrain.shape === this.shape) return;
    this.shape = terrain.shape;
    this.blades = palette.climates[climateOf(terrain.shape)].blades;
    for (const { image } of this.tufts) image.destroy();
    this.tufts = [];
    const { frame } = this;
    // Always the same layout, so a planet looks the same on every visit.
    const random = new Phaser.Math.RandomDataGenerator([
      `little-planet-${terrain.shape}`,
    ]);
    for (let tries = 0; this.tufts.length < COUNT && tries < 2000; tries += 1) {
      const pos = normalize({
        x: random.normal(),
        y: random.realInRange(-0.55, 1),
        z: random.normal(),
      });
      const name = this.choose(terrain.heightAt(pos), random);
      if (name === null) continue;
      if (this.tufts.some((other) => angleBetween(other.pos, pos) < 0.11)) {
        continue;
      }
      const image = frame.scene.add.image(0, 0, ATLAS, name).setOrigin(0.5, 1);
      image.setFlipX(random.frac() < 0.5);
      const wildflower = name.startsWith("environment/speck");
      this.tufts.push({
        image,
        name,
        pos,
        sway: new Spring(0, 0, 110, 6),
        scale: random.realInRange(0.85, 1.25),
        from: wildflower ? random.realInRange(0.1, 0.95) : random.frac() * 0.4,
        shown: 0,
      });
    }
  }

  /** Bends everything within reach of a touch. */
  public disturb(at: Vec3, strength: number): void {
    for (const tuft of this.tufts) {
      const distance = angleBetween(tuft.pos, at);
      if (distance > 0.35) continue;
      const push = (1 - distance / 0.35) * strength * 5;
      tuft.sway.kick(tuft.image.flipX ? push : -push);
    }
  }

  public update(lush: number): void {
    const { camera, dt, night, snowAt } = this.frame;
    const tint = mixColor(palette.sprite.day, palette.sprite.night, night);
    const grass = multiply(tint, this.blades);
    for (const tuft of this.tufts) {
      const { image } = tuft;
      // Whatever grows in the north ends up as a small heap of snow.
      const name =
        snowAt(tuft.pos) > 0.5 ? "environment/snow-mound" : tuft.name;
      if (image.frame.name !== name) image.setFrame(name);
      const goal = lush >= tuft.from ? 1 : 0;
      tuft.shown += (goal - tuft.shown) * Math.min(1, dt * 2);
      tuft.sway.target = windAt(tuft.pos, this.frame) * 1.6;
      tuft.sway.step(dt);
      const at = camera.project(tuft.pos, 0, this.at);
      const visible = at.facing > -0.25 && tuft.shown > 0.02;
      image.setVisible(visible);
      if (!visible) continue;
      const height = heightOf(name) * tuft.scale;
      const row = (at.y - camera.centerY) / camera.radius;
      image
        .setPosition(at.x, at.y)
        .setRotation(at.angle + tuft.sway.value)
        .setScale(
          ((height * camera.radius * at.scale) / image.frame.height) *
            tuft.shown,
        )
        .setDepth(at.facing < 0 ? Depth.Back : Depth.Front + row * 2 - 0.02)
        .setTint(name.startsWith("environment/grass") ? grass : tint);
    }
  }

  private choose(
    height: number,
    random: Phaser.Math.RandomDataGenerator,
  ): SpriteName | null {
    if (height < 0.06) return null;
    const roll = random.frac();
    if (height < 0.1) return roll < 0.4 ? "environment/reed" : null;
    if (roll < 0.5) return random.pick([...GRASS]);
    if (roll < 0.9) return random.pick([...SPECKS]);
    return "environment/pebble";
  }
}
