import Phaser from "phaser";

import { ATLAS } from "../art/atlas.js";
import { heightOf } from "../art/sprites.js";
import { palette } from "../config/palette.js";
import { PlanetCamera } from "../core/math/planet-camera.js";
import { angleBetween, offset, type Vec3 } from "../core/math/vec3.js";
import type { Entity } from "../core/world/entities.js";
import type { WorldEvent } from "../core/world/events.js";
import type { World } from "../core/world/world.js";
import { COLD_REACH } from "../core/world/biomes.js";
import { CloudView } from "./cloud-view.js";
import { CreatureView, WhaleView } from "./creature-views.js";
import { Decor } from "./decor.js";
import { Depth } from "./depth.js";
import type { EntityView, Frame } from "./entity-view.js";
import { BirdView, ButterflyView } from "./flier-views.js";
import { BoulderView, KeepsakeView } from "./object-views.js";
import { Particles } from "./particles.js";
import {
  FlowerView,
  FruitView,
  MushroomView,
  TreeView,
} from "./plant-views.js";
import { PlanetSurface } from "./planet-surface.js";
import { Sky } from "./sky.js";
import { Spring } from "./spring.js";
import { Wonders } from "./wonders.js";

export type Touched =
  | { readonly kind: "entity"; readonly id: number }
  | { readonly kind: "ground"; readonly at: Vec3 }
  | { readonly kind: "light" }
  | { readonly kind: "moonlet" }
  | { readonly kind: "sky" };

const DUSK_SECONDS = 2.6;
export const MAX_ZOOM = 1.9;

/** Draws the whole world and works out what a pointer is touching. */
export class PlanetStage {
  public readonly camera = new PlanetCamera();
  private readonly frame: Frame;
  private readonly sky: Sky;
  private readonly surface: PlanetSurface;
  private readonly decor: Decor;
  private readonly halo: Phaser.GameObjects.Image;
  private readonly particles: Particles;
  private readonly wonders: Wonders;
  private readonly bolt: Phaser.GameObjects.Image;
  private boltLife = 0;
  private frost = 0;
  private seaLight = 0;
  private readonly views = new Map<number, EntityView>();
  /** The planet swells into view when it appears. */
  private readonly entrance = new Spring(0.4, 1, 42, 8);
  private readonly zoom = new Spring(1, 1, 90, 18);
  private lush = 0;
  private baseRadius = 100;
  private homeX = 0;
  private homeY = 0;
  private pixelRatio = 1;

  public constructor(scene: Phaser.Scene) {
    this.sky = new Sky(scene);
    this.halo = scene.add
      .image(0, 0, ATLAS, "environment/glow")
      .setDepth(Depth.Halo)
      .setTint(0xf3e6ff);
    this.surface = new PlanetSurface(scene);
    this.surface.shader.setDepth(Depth.Planet);
    this.particles = new Particles(
      scene,
      Depth.Particles,
      () => this.camera.radius,
    );
    this.frame = {
      scene,
      camera: this.camera,
      particles: this.particles,
      dt: 0,
      time: 0,
      night: 0,
      calm: false,
      snowAt: (pos) => {
        if (this.frost < 0.02) return 0;
        const line = Math.cos(this.frost * COLD_REACH);
        return Math.max(0, Math.min(1, (pos.y - line) / 0.03));
      },
    };
    this.decor = new Decor(this.frame);
    this.wonders = new Wonders(this.frame);
    this.bolt = scene.add
      .image(0, 0, ATLAS, "environment/bolt")
      .setOrigin(0.5, 0)
      .setDepth(Depth.Particles)
      .setVisible(false);
  }

  /** Sizes everything from the canvas; there are no fixed coordinates. */
  public layout(width: number, height: number, pixelRatio: number): void {
    const portrait = height > width;
    this.baseRadius = portrait
      ? Math.min(width * 0.365, height * 0.3)
      : Math.min(width * 0.3, height * 0.325);
    this.homeX = width / 2;
    this.homeY = height * (portrait ? 0.52 : 0.55);
    this.pixelRatio = pixelRatio;
    this.sky.layout(width, height, this.baseRadius);
    this.wonders.layout(width);
  }

  /** Less movement, for players who prefer it. */
  public set calm(calm: boolean) {
    this.frame.calm = calm;
  }

  /** Replaces whatever is on stage with a (new or restored) world. */
  public show(world: World, arriving: boolean): void {
    for (const view of this.views.values()) view.destroy();
    this.views.clear();
    this.particles.clear();
    this.sky.hideRainbow();
    this.frame.night = world.night ? 1 : 0;
    this.lush = vitality(world);
    this.frost = world.frost;
    this.seaLight = world.changes.has("sea-light") ? 1 : 0;
    this.surface.setTerrain(world.terrain);
    this.decor.plant(world.terrain);
    this.wonders.settle(world.changes);
    this.syncViews(world);
    for (const view of this.views.values()) view.settle();
    if (arriving) this.entrance.value = 0.4;
  }

  public zoomBy(factor: number): void {
    const next = this.zoom.target * factor;
    this.zoom.target = Math.max(1, Math.min(MAX_ZOOM, next));
  }

  public press(id: number): void {
    this.views.get(id)?.press();
  }

  /** Where an entity is held when picked up, and how high above ground. */
  public gripOf(id: number): { x: number; y: number; height: number } {
    const view = this.views.get(id);
    if (view === undefined) return { x: 0, y: 0, height: 0 };
    const { x, y } = view.pointAt(view.reach.height);
    return { x, y, height: view.reach.height + view.carryHeight };
  }

  /** Makes something in plain sight stir, as an invitation to touch it. */
  public beckon(world: World): void {
    const inView = [...world.values()].filter(
      ({ id, kind }) =>
        (kind === "cloud" || kind === "flower" || kind === "boulder") &&
        (this.views.get(id)?.at.facing ?? -1) > 0.35,
    );
    const chosen = inView[Math.floor(Math.random() * inView.length)];
    if (chosen === undefined) return;
    const nudge = { type: "nudged", id: chosen.id, strength: 1.3 } as const;
    this.forward(chosen.id, nudge, world);
    this.surface.addRipple(chosen.pos, 1.6);
  }

  public update(dt: number, world: World): void {
    const { frame, camera } = this;
    frame.dt = dt;
    frame.time += dt;
    const dusk = dt / DUSK_SECONDS;
    frame.night = world.night
      ? Math.min(1, frame.night + dusk)
      : Math.max(0, frame.night - dusk);
    const ease = Math.min(1, dt * 0.6);
    this.lush += (vitality(world) - this.lush) * ease;
    this.frost += (world.frost - this.frost) * ease;
    const glowing = world.changes.has("sea-light") ? 1 : 0;
    this.seaLight += (glowing - this.seaLight) * ease;

    camera.radius =
      this.baseRadius * this.entrance.step(dt) * this.zoom.step(dt);
    camera.centerX = this.homeX;
    const bob = frame.calm ? 0 : Math.sin(frame.time * 0.75) * 0.014;
    camera.centerY = this.homeY + bob * this.baseRadius;
    this.sky.update(dt, frame.time, frame.night, camera.yaw, {
      x: camera.centerX,
      y: camera.centerY,
      radius: camera.radius,
    });
    const haloSize = camera.radius * 3.5;
    this.halo
      .setPosition(camera.centerX, camera.centerY)
      .setDisplaySize(haloSize, haloSize)
      .setAlpha(0.62 - frame.night * 0.34);

    const { lush, frost, seaLight } = this;
    this.surface.update(frame, { lush, frost, seaLight }, world.all("cloud"));
    this.wonders.update(world.changes);
    this.boltLife = Math.max(0, this.boltLife - dt);
    this.bolt.setVisible(this.boltLife > 0).setAlpha(this.boltLife * 4);
    this.decor.update(this.lush);
    this.syncViews(world);
    for (const entity of world.values()) {
      this.views.get(entity.id)?.update(entity);
    }
    this.drizzle(dt, world);
    this.particles.update(dt);
  }

  /** Plays the visible side of something that happened in the world. */
  public react(event: WorldEvent, world: World): void {
    this.syncViews(world);
    switch (event.type) {
      case "ground-touched":
        this.touchSurface(event.at, event.water, event.strength, world);
        return;
      case "rainbow":
        this.sky.showRainbow();
        return;
      case "thunder":
        this.strike(event.at);
        return;
      case "moon-touched":
        this.wonders.pokeMoon();
        for (const ocean of world.all("whale")) {
          this.surface.addRipple(ocean.pos, 2.4);
        }
        return;
      case "changed":
        this.rejoice();
        return;
      case "star-faded":
        this.scatterStar(event.at);
        return;
      case "day-changed":
        this.sky.poke();
        return;
      case "greeted":
        this.forward(event.a, event, world);
        this.forward(event.b, event, world);
        return;
      case "spouted": {
        this.forward(event.id, event, world);
        const whale = world.get(event.id);
        if (whale !== undefined) this.surface.addRipple(whale.pos, 1.8);
        return;
      }
      case "bonked":
      case "grew":
      case "planted": {
        this.forward(event.id, event, world);
        const entity = world.get(event.id);
        if (entity !== undefined) this.decor.disturb(entity.pos, 0.6);
        return;
      }
      case "discovered":
      case "wish-granted":
        return;
      default:
        this.forward(event.id, event, world);
    }
  }

  /** What is under the pointer; generous with small things on small screens. */
  public pick(x: number, y: number, world: World): Touched {
    const { camera, pixelRatio } = this;
    const fingertip = 24 * pixelRatio;
    let best: { id: number; score: number } | null = null;
    for (const entity of world.values()) {
      const view = this.views.get(entity.id);
      if (view === undefined || view.at.facing < -0.12) continue;
      const centre = view.pointAt(view.reach.height);
      const reach = Math.max(view.reach.radius * camera.radius, fingertip);
      const score = Math.hypot(x - centre.x, y - centre.y) / reach;
      if (score < 1 && (best === null || score < best.score)) {
        best = { id: entity.id, score };
      }
    }
    const moon = this.wonders.moonCircle();
    if (
      moon !== null &&
      Math.hypot(x - moon.x, y - moon.y) < Math.max(moon.radius, fingertip)
    ) {
      return { kind: "moonlet" };
    }
    if (best !== null) return { kind: "entity", id: best.id };
    if (camera.contains(x, y)) return { kind: "ground", at: camera.pick(x, y) };
    const light = this.sky.lightCircle();
    const nearLight =
      Math.hypot(x - light.x, y - light.y) <
      Math.max(light.radius, fingertip * 1.2);
    return { kind: nearLight ? "light" : "sky" };
  }

  private forward(id: number, event: WorldEvent, world: World): void {
    const entity = world.get(id);
    if (entity !== undefined) this.views.get(id)?.react(event, entity);
  }

  private syncViews(world: World): void {
    for (const entity of world.values()) {
      if (!this.views.has(entity.id)) {
        this.views.set(entity.id, this.createView(entity));
      }
    }
    if (this.views.size === 0) return;
    for (const [id, view] of this.views) {
      if (world.get(id) !== undefined) continue;
      view.destroy();
      this.views.delete(id);
    }
  }

  private createView(entity: Entity): EntityView {
    const { frame } = this;
    const build = (): unknown => {
      switch (entity.kind) {
        case "flower":
          return new FlowerView(frame, entity);
        case "tree":
          return new TreeView(frame, entity);
        case "mushroom":
          return new MushroomView(frame);
        case "fruit":
          return new FruitView(frame, entity);
        case "cloud":
          return new CloudView(frame, entity);
        case "creature":
          return new CreatureView(frame, entity, () =>
            this.surface.addRipple(entity.pos, 1),
          );
        case "whale":
          return new WhaleView(frame);
        case "butterfly":
          return new ButterflyView(frame, entity);
        case "bird":
          return new BirdView(frame, entity);
        case "boulder":
          return new BoulderView(frame);
        case "keepsake":
          return new KeepsakeView(frame, entity);
      }
    };
    // Each view is only ever handed the entity it was made for.
    return build() as EntityView;
  }

  private strike(at: Vec3): void {
    if (this.frame.calm) return;
    const { x, y, facing } = this.camera.project(at, 0.66);
    this.surface.lightUp();
    if (facing < -0.1) return;
    this.boltLife = 0.42;
    const height = heightOf("environment/bolt") * this.camera.radius;
    this.bolt.setPosition(x, y).setScale(height / this.bolt.frame.height);
  }

  /** Petals burst from all around the horizon when the planet changes. */
  private rejoice(): void {
    const { camera, particles, frame } = this;
    this.entrance.kick(frame.calm ? 0 : 0.5);
    const tints = Object.values(palette.accents.petals);
    for (let i = 0; i < 26; i += 1) {
      const angle = (i / 26) * Math.PI * 2;
      particles.burst(
        camera.centerX + Math.sin(angle) * camera.radius,
        camera.centerY - Math.cos(angle) * camera.radius,
        {
          sprite: i % 3 === 0 ? "environment/star" : "environment/petal",
          count: 2,
          angle,
          spread: 0.5,
          speed: [0.4, 0.95],
          life: [1.2, 2.2],
          drag: 1.6,
          gravity: 0.12,
          flutter: 0.14,
          spin: 4,
          size: [0.7, 1.2],
          tint: tints[i % tints.length] ?? 0xffffff,
        },
      );
    }
  }

  private scatterStar(at: Vec3): void {
    this.surface.addRipple(at, 2.2);
    const { x, y, angle } = this.camera.project(at);
    this.particles.burst(x, y, {
      sprite: "environment/star",
      count: 18,
      angle,
      spread: 1.3,
      speed: [0.2, 0.9],
      life: [0.8, 1.6],
      drag: 1.8,
      flutter: 0.1,
      tint: palette.accents.sparkle,
      spin: 3,
    });
  }

  private touchSurface(
    at: Vec3,
    water: boolean,
    strength: number,
    world: World,
  ): void {
    this.surface.addRipple(at, water ? 1.5 : 0.9);
    const { x, y, angle } = this.camera.project(at);
    if (water) {
      this.particles.burst(x, y, {
        sprite: "environment/drop",
        count: 7,
        angle,
        spread: 0.8,
        speed: [0.35, 0.7],
        life: [0.4, 0.65],
        gravity: 2.2,
        size: [0.4, 0.7],
        aligned: true,
      });
      return;
    }
    this.decor.disturb(at, strength);
    for (const flower of world.near(at, 0.3, "flower")) {
      const push = 0.6 * (1 - angleBetween(flower.pos, at) / 0.3);
      const nudge = { type: "nudged", id: flower.id, strength: push } as const;
      this.forward(flower.id, nudge, world);
    }
    this.particles.burst(x, y, {
      sprite: "environment/leaf",
      count: 4,
      angle,
      spread: 1.1,
      speed: [0.2, 0.4],
      life: [0.5, 0.9],
      gravity: 0.9,
      drag: 1,
      size: [0.5, 0.8],
      spin: 5,
      tint: palette.sprite.day,
    });
  }

  /** Little splashes where rain lands. */
  private drizzle(dt: number, world: World): void {
    for (const cloud of world.all("cloud")) {
      if (cloud.rain <= 0) continue;
      if (cloud.snowing || Math.random() > dt * 16) continue;
      const spot = offset(
        cloud.pos,
        Math.random() * Math.PI * 2,
        Math.random() * 0.22,
      );
      const { x, y, facing, angle } = this.camera.project(spot);
      if (facing < 0.05) continue;
      this.particles.burst(x, y, {
        sprite: "environment/dot",
        count: 2,
        angle,
        spread: 0.9,
        speed: [0.12, 0.25],
        life: [0.2, 0.35],
        gravity: 1.4,
        size: [0.2, 0.35],
        tint: 0xdff5ff,
      });
      if (world.terrain.isWater(spot) && Math.random() < 0.2)
        this.surface.addRipple(spot, 0.8);
    }
  }
}

/** How alive the planet is, from 0 to 1. Drives colour and undergrowth. */
export function vitality(world: World): number {
  const growth = world
    .all("flower")
    .reduce((sum, flower) => sum + Math.max(0, flower.growth - 1), 0);
  // Once the meadow has woken up, it never looks quite as pale again.
  return Math.min(1, growth / 20 + (world.changes.has("meadow") ? 0.35 : 0));
}
