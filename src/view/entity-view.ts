import Phaser from "phaser";

import { ATLAS } from "../art/atlas.js";
import { heightOf, type SpriteName } from "../art/sprites.js";
import { mixColor, palette } from "../config/palette.js";
import type { PlanetCamera, Projection } from "../core/math/planet-camera.js";
import type { Vec3 } from "../core/math/vec3.js";
import type { Entity } from "../core/world/entities.js";
import type { WorldEvent } from "../core/world/events.js";
import { Depth } from "./depth.js";
import type { Particles } from "./particles.js";
import { Spring } from "./spring.js";

/** What every view needs to know about the current frame. */
export interface Frame {
  readonly scene: Phaser.Scene;
  readonly camera: PlanetCamera;
  readonly particles: Particles;
  dt: number;
  time: number;
  /** 0 by day, 1 by night, in between at dusk and dawn. */
  night: number;
  /** The player asked for less movement: no wind, flashes or bobbing. */
  calm: boolean;
  /** How deep the snow lies at a place, from 0 to 1. */
  snowAt: (pos: Vec3) => number;
}

export const CARRY_HEIGHT = 0.16;

/** Occasional gusts that cross the planet; calm most of the time. */
export function windAt(pos: Vec3, { time, calm }: Frame): number {
  if (calm) return 0;
  const gust = Math.max(0, Math.sin(time * 0.4 + pos.x * 1.6 + pos.y * 1.2));
  return gust * gust * Math.sin(time * 2.3 + pos.x * 5 + pos.z * 4) * 0.06;
}

/**
 * Base for the on-screen form of an entity. `root` sits on the surface and is
 * scaled so that one unit inside it equals one planet radius; `figure` holds
 * the artwork and is what squashes, sways and leaves the ground.
 */
export abstract class EntityView<E extends Entity = Entity> {
  public readonly root: Phaser.GameObjects.Container;
  public readonly at: Projection = {
    x: 0,
    y: 0,
    facing: 0,
    angle: 0,
    scale: 1,
  };
  protected readonly figure: Phaser.GameObjects.Container;
  protected readonly shadow: Phaser.GameObjects.Image;
  /** 1 is full size. Underdamped, so things pop into place. */
  protected readonly size = new Spring(0.01, 1, 130, 11);
  /** Positive is taller and thinner, negative flatter and wider. */
  protected readonly squash = new Spring(0, 0, 260, 12);
  protected readonly sway = new Spring(0, 0, 120, 5);
  /** Height above the ground in planet radii. */
  protected readonly lift = new Spring(0, 0, 150, 15);
  protected facingLeft = false;
  /** 0 stands straight out of the planet, 1 stays level with the screen. */
  protected readonly levelling: number = 0;
  private readonly art: Phaser.GameObjects.Image[] = [];
  private tint = -1;

  /** Touch circle: centre height above the ground, and radius. */
  public abstract readonly reach: {
    readonly height: number;
    readonly radius: number;
  };

  /** How high it floats while being carried. */
  public get carryHeight(): number {
    return CARRY_HEIGHT;
  }

  public constructor(
    protected readonly frame: Frame,
    shadowWidth: number,
  ) {
    const { scene } = frame;
    this.shadow = scene.add.image(0, 0, ATLAS, "environment/shadow");
    this.shadow.setDisplaySize(shadowWidth, shadowWidth * 0.34).setAlpha(0.3);
    this.figure = scene.add.container(0, 0);
    this.root = scene.add.container(0, 0, [this.shadow, this.figure]);
  }

  /** Reacts to something that happened to this entity. */
  public abstract react(event: WorldEvent, entity: E): void;
  /** Per-frame behaviour specific to this kind of entity. */
  protected abstract animate(entity: E): void;

  /** Shows the full-grown state immediately, without the pop-in. */
  public settle(): void {
    this.size.value = this.size.target;
  }

  /** A quick dip under the finger, before we know if it is a tap or a drag. */
  public press(): void {
    this.squash.kick(-1.6);
  }

  public update(entity: E): void {
    const { camera, dt } = this.frame;
    const at = camera.project(entity.pos, 0, this.at);
    const hidden = at.facing < -0.72;
    this.root.setVisible(!hidden);
    this.animate(entity);

    const size = this.size.step(dt);
    const squash = Math.max(-0.45, Math.min(0.6, this.squash.step(dt)));
    this.sway.step(dt);
    const lift = this.lift.step(dt);
    if (hidden) return;

    this.root
      .setPosition(at.x, at.y)
      .setRotation(at.angle)
      .setScale(camera.radius * at.scale)
      .setDepth(this.depth(lift));
    this.figure
      .setScale(
        size * (1 - squash * 0.6) * (this.facingLeft ? -1 : 1),
        size * (1 + squash),
      )
      .setRotation(this.sway.value - at.angle * this.levelling);
    this.figure.y = -lift / at.scale;
    const grounded = Math.max(0, 1 - lift * 3.5);
    this.shadow.setAlpha(0.3 * grounded * Math.min(1, at.facing * 4 + 0.3));
    this.applyLight();
  }

  /** Screen position of a point `height` above this entity's feet. */
  public pointAt(height: number): { x: number; y: number } {
    const { radius } = this.frame.camera;
    const up = (height + this.lift.value) * radius;
    return {
      x: this.at.x + Math.sin(this.at.angle) * up,
      y: this.at.y - Math.cos(this.at.angle) * up,
    };
  }

  public destroy(): void {
    this.root.destroy();
  }

  protected depth(lift: number): number {
    if (this.at.facing < 0) return Depth.Back;
    const { centerY, radius } = this.frame.camera;
    const row = (this.at.y - centerY) / radius;
    return Depth.Front + row * 2 + (lift > 0.3 ? Depth.Airborne : 0);
  }

  /** Adds artwork anchored at its bottom centre, in planet-radius units. */
  protected addArt(
    name: SpriteName,
    x = 0,
    y = 0,
    scale = 1,
  ): Phaser.GameObjects.Image {
    const image = this.frame.scene.add.image(x, y, ATLAS, name);
    image.setOrigin(0.5, 1);
    this.figure.add(image);
    this.art.push(image);
    this.show(image, name, scale);
    this.tint = -1;
    return image;
  }

  protected show(
    image: Phaser.GameObjects.Image,
    name: SpriteName,
    scale = 1,
  ): void {
    if (image.frame.name !== name) image.setFrame(name);
    image.setScale((heightOf(name) * scale) / image.frame.height);
  }

  protected addGlow(
    tint: number,
    y: number,
    scale: number,
  ): Phaser.GameObjects.Image {
    const glow = this.frame.scene.add.image(0, y, ATLAS, "environment/glow");
    glow.setTint(tint).setBlendMode(Phaser.BlendModes.ADD);
    this.show(glow, "environment/glow", scale);
    this.figure.add(glow);
    return glow;
  }

  /** Turns the figure to match a direction of travel across the surface. */
  protected face(heading: Vec3): void {
    const across = this.frame.camera.toView(heading).x;
    if (Math.abs(across) > 0.12) this.facingLeft = across < 0;
  }

  /** Colour multiplied into the artwork before light is taken into account. */
  protected baseTint(): number {
    return 0xffffff;
  }

  private applyLight(): void {
    const { camera, night } = this.frame;
    const { day, shade, night: dark, nightShade } = palette.sprite;
    // The same light as the planet shader: from the upper left.
    const x = (this.at.x - camera.centerX) / camera.radius;
    const y = (camera.centerY - this.at.y) / camera.radius;
    const away = Math.max(0, Math.min(1, 0.35 + x * 0.55 - y * 0.5));
    const lit = mixColor(day, shade, away);
    const unlit = mixColor(dark, nightShade, away);
    const base = this.baseTint();
    const tint = multiply(mixColor(lit, unlit, night), base);
    if (tint === this.tint) return;
    this.tint = tint;
    for (const image of this.art) image.setTint(tint);
  }
}

function multiply(a: number, b: number): number {
  if (b === 0xffffff) return a;
  const channel = (shift: number): number =>
    Math.round((((a >> shift) & 0xff) * ((b >> shift) & 0xff)) / 255) << shift;
  return channel(16) | channel(8) | channel(0);
}
