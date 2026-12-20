import Phaser from "phaser";

import { ATLAS } from "../art/atlas.js";
import { heightOf, type SpriteName } from "../art/sprites.js";

const CAPACITY = 220;

/** Distances are in planet radii, so effects scale with the planet. */
export interface Burst {
  readonly sprite: SpriteName;
  readonly count: number;
  /** Direction in radians, clockwise from screen-up, and its spread. */
  readonly angle?: number;
  readonly spread?: number;
  readonly speed: readonly [number, number];
  readonly life: readonly [number, number];
  /** Downward pull; negative values float upwards. */
  readonly gravity?: number;
  readonly drag?: number;
  readonly size?: readonly [number, number];
  readonly tint?: number;
  readonly alpha?: number;
  readonly spin?: number;
  /** Sideways wobble, for things that flutter. */
  readonly flutter?: number;
  /** Random offset of the starting point. */
  readonly scatter?: number;
  /** Point the sprite along its motion instead of spinning it. */
  readonly aligned?: boolean;
  readonly glow?: boolean;
  readonly delay?: number;
}

interface Particle {
  readonly image: Phaser.GameObjects.Image;
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  gravity: number;
  drag: number;
  size: number;
  alpha: number;
  spin: number;
  flutter: number;
  phase: number;
  aligned: boolean;
}

const random = (min: number, max: number): number =>
  min + Math.random() * (max - min);

/** A fixed pool of sprites; when it runs dry, new particles are skipped. */
export class Particles {
  private readonly pool: Particle[] = [];
  private cursor = 0;

  public constructor(
    scene: Phaser.Scene,
    depth: number,
    private readonly radius: () => number,
  ) {
    for (let i = 0; i < CAPACITY; i += 1) {
      const image = scene.add
        .image(0, 0, ATLAS, "environment/dot")
        .setDepth(depth)
        .setVisible(false);
      this.pool.push({
        image,
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        age: 0,
        life: 1,
        gravity: 0,
        drag: 0,
        size: 1,
        alpha: 1,
        spin: 0,
        flutter: 0,
        phase: 0,
        aligned: false,
      });
    }
  }

  /** Emits from a screen position. */
  public burst(x: number, y: number, options: Burst): void {
    const unit = this.radius();
    const {
      angle = 0,
      spread = Math.PI,
      scatter = 0,
      size = [0.8, 1.1],
    } = options;
    for (let i = 0; i < options.count; i += 1) {
      const p = this.claim();
      if (p === undefined) return;
      const direction = angle + random(-spread, spread);
      const speed = random(...options.speed) * unit;
      p.x = x + random(-scatter, scatter) * unit;
      p.y = y + random(-scatter, scatter) * unit;
      p.vx = Math.sin(direction) * speed;
      p.vy = -Math.cos(direction) * speed;
      p.age = -(options.delay ?? 0);
      p.life = random(...options.life);
      p.gravity = (options.gravity ?? 0) * unit;
      p.drag = options.drag ?? 0;
      p.size = random(...size) * heightOf(options.sprite);
      p.alpha = options.alpha ?? 1;
      p.spin = random(-1, 1) * (options.spin ?? 0);
      p.flutter = options.flutter ?? 0;
      p.phase = Math.random() * Math.PI * 2;
      p.aligned = options.aligned ?? false;
      p.image
        .setFrame(options.sprite)
        .setTint(options.tint ?? 0xffffff)
        .setBlendMode(
          options.glow === true
            ? Phaser.BlendModes.ADD
            : Phaser.BlendModes.NORMAL,
        )
        .setRotation(options.spin === undefined ? 0 : p.phase);
    }
  }

  public update(dt: number): void {
    const unit = this.radius();
    for (const p of this.pool) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age < 0) continue;
      if (p.age >= p.life) {
        p.active = false;
        p.image.setVisible(false);
        continue;
      }
      const slow = Math.exp(-p.drag * dt);
      p.vx *= slow;
      p.vy = p.vy * slow + p.gravity * dt;
      const sway = Math.cos(p.phase + p.age * 5) * p.flutter * unit;
      p.x += (p.vx + sway) * dt;
      p.y += p.vy * dt;
      const t = p.age / p.life;
      const appear = Math.min(1, p.age / 0.08);
      const fade = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
      p.image
        .setVisible(true)
        .setPosition(p.x, p.y)
        .setAlpha(p.alpha * fade)
        .setScale(
          ((p.size * unit) / p.image.frame.height) *
            (0.4 + 0.6 * appear) *
            (0.7 + 0.3 * fade),
        );
      if (p.aligned) p.image.rotation = Math.atan2(p.vx, -p.vy) + Math.PI;
      else p.image.rotation += p.spin * dt;
    }
  }

  public clear(): void {
    for (const p of this.pool) {
      p.active = false;
      p.image.setVisible(false);
    }
  }

  private claim(): Particle | undefined {
    for (let i = 0; i < CAPACITY; i += 1) {
      const p = this.pool[(this.cursor + i) % CAPACITY];
      if (p === undefined || p.active) continue;
      this.cursor = (this.cursor + i + 1) % CAPACITY;
      p.active = true;
      return p;
    }
    return undefined;
  }
}
