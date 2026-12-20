import Phaser from "phaser";

import { ATLAS } from "../art/atlas.js";
import { heightOf } from "../art/sprites.js";
import { palette } from "../config/palette.js";
import type { ChangeId } from "../core/world/changes.js";
import { Depth } from "./depth.js";
import type { Frame } from "./entity-view.js";
import { Spring } from "./spring.js";

const PETALS = 54;
const PETAL_TINTS = Object.values(palette.accents.petals);
const AURORA_WIDTH = 1024;
const AURORA_HEIGHT = 256;

interface Petal {
  readonly image: Phaser.GameObjects.Image;
  readonly angle: number;
  readonly distance: number;
  readonly phase: number;
}

/**
 * What a planet earns around itself rather than on its surface: the ring of
 * petals, the little moon and the northern lights. Each fades in when the
 * world changes and simply stays from then on.
 */
export class Wonders {
  private readonly petals: Petal[] = [];
  private readonly moonlet: Phaser.GameObjects.Image;
  private readonly moonlight: Phaser.GameObjects.Image;
  private readonly moonHop = new Spring(1, 1, 180, 8);
  private readonly curtains: readonly Phaser.GameObjects.Image[];
  private ring = 0;
  private moon = 0;
  private aurora = 0;
  private spin = 0;
  private halfWidth = 100;

  public constructor(private readonly frame: Frame) {
    const { scene } = frame;
    paintAurora(scene);
    this.curtains = palette.aurora.map((hex, i) =>
      scene.add
        .image(0, 0, "aurora")
        .setFlipX(i === 1)
        .setOrigin(0.5, 1)
        .setDepth(Depth.Halo - 3 + i)
        .setTint(Number.parseInt(hex.slice(1), 16))
        .setBlendMode(Phaser.BlendModes.ADD)
        .setVisible(false),
    );
    for (let i = 0; i < PETALS; i += 1) {
      const image = scene.add
        .image(0, 0, ATLAS, "environment/petal")
        .setTint(PETAL_TINTS[i % PETAL_TINTS.length] ?? 0xffffff)
        .setVisible(false);
      this.petals.push({
        image,
        angle: (i / PETALS) * Math.PI * 2 + Math.sin(i * 7.3) * 0.08,
        distance: 1 + Math.sin(i * 4.7) * 0.055,
        phase: i * 1.9,
      });
    }
    this.moonlight = scene.add
      .image(0, 0, ATLAS, "environment/glow")
      .setTint(palette.accents.moon)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);
    this.moonlet = scene.add
      .image(0, 0, ATLAS, "environment/moonlet")
      .setVisible(false);
  }

  public layout(width: number): void {
    this.halfWidth = width / 2;
  }

  /** Shows what this planet already has, without fading it in. */
  public settle(changes: ReadonlySet<ChangeId>): void {
    this.ring = changes.has("ring") ? 1 : 0;
    this.moon = changes.has("moon") ? 1 : 0;
    this.aurora = 0;
  }

  public pokeMoon(): void {
    this.moonHop.kick(6);
    this.frame.particles.burst(this.moonlet.x, this.moonlet.y, {
      sprite: "environment/star",
      count: 9,
      speed: [0.2, 0.6],
      life: [0.6, 1],
      drag: 2,
      size: [0.4, 0.8],
      tint: palette.accents.sparkle,
      spin: 2,
    });
  }

  /** Screen circle of the little moon, or null while it is out of sight. */
  public moonCircle(): { x: number; y: number; radius: number } | null {
    const { moonlet } = this;
    const { camera } = this.frame;
    if (this.moon < 0.5) return null;
    const hidden =
      moonlet.depth < Depth.Planet && camera.contains(moonlet.x, moonlet.y);
    if (hidden) return null;
    return { x: moonlet.x, y: moonlet.y, radius: moonlet.displayWidth / 2 };
  }

  public update(changes: ReadonlySet<ChangeId>): void {
    const { dt, time, night, calm } = this.frame;
    const fade = (now: number, shown: boolean, seconds: number): number =>
      Phaser.Math.Clamp(now + (shown ? dt : -dt) / seconds, 0, 1);
    this.ring = fade(this.ring, changes.has("ring"), 4);
    this.moon = fade(this.moon, changes.has("moon"), 3);
    this.aurora = fade(
      this.aurora,
      changes.has("aurora") && night > 0.6,
      night > 0.6 ? 4 : 1.2,
    );
    this.spin += dt * (calm ? 0.02 : 0.075);
    this.drawRing(time);
    this.drawMoon(time);
    this.drawAurora(time);
  }

  private drawRing(time: number): void {
    const { camera, night } = this.frame;
    const { radius, centerX, centerY } = camera;
    // Narrow screens get a tighter ring instead of one that leaves the screen.
    const reach = Math.min(
      radius * 1.5,
      Math.max(radius * 1.2, this.halfWidth * 0.97),
    );
    const visible = this.ring > 0.01;
    for (const { image, angle, distance, phase } of this.petals) {
      image.setVisible(visible);
      if (!visible) continue;
      const a = angle + this.spin;
      const x = Math.cos(a) * reach * distance;
      const depth = Math.sin(a);
      const y =
        depth * reach * distance * 0.2 +
        Math.sin(time + phase) * radius * 0.012;
      const size =
        (0.85 + depth * 0.25) * radius * heightOf("environment/petal");
      image
        // The ring leans a little, like the planet does.
        .setPosition(centerX + x - y * 0.2, centerY + y - x * 0.17)
        .setScale((size * 1.15) / image.frame.height)
        .setRotation(a * 2 + phase)
        .setDepth(depth < 0 ? Depth.Back - 1 : Depth.Particles - 1)
        .setAlpha(this.ring * (0.62 + depth * 0.33) * (1 - night * 0.25));
    }
  }

  private drawMoon(time: number): void {
    const { camera, dt, night } = this.frame;
    const { radius, centerX, centerY } = camera;
    const visible = this.moon > 0.01;
    this.moonlet.setVisible(visible);
    this.moonlight.setVisible(visible);
    if (!visible) return;
    const reach = Math.min(
      radius * 1.62,
      Math.max(radius * 1.15, this.halfWidth * 0.86),
    );
    const angle = time * 0.11 - 1.1;
    const depth = Math.sin(angle);
    const x = Math.cos(angle) * reach;
    // Up and over in front, down behind the planet on the way back, so that it
    // never hangs between the player and the ground.
    const y = -radius * (0.55 + depth * 0.78) + x * 0.14;
    const scale = this.moon * this.moonHop.step(dt) * (0.9 + depth * 0.14);
    const height = heightOf("environment/moonlet") * radius * scale;
    const blink = time % 4.3 < 0.14 || this.moonHop.value > 1.08;
    this.moonlet
      .setFrame(blink ? "environment/moonlet:shut" : "environment/moonlet")
      .setPosition(centerX + x, centerY + y)
      .setScale(height / this.moonlet.frame.height)
      .setRotation(Math.sin(time * 0.7) * 0.12)
      .setDepth(depth < 0 ? Depth.Back - 0.5 : Depth.Particles - 0.5)
      .setTint(night > 0.5 ? 0xe4e0ff : 0xffffff);
    this.moonlight
      .setPosition(centerX + x, centerY + y)
      .setDisplaySize(height * 2.8, height * 2.8)
      .setDepth(this.moonlet.depth - 0.1)
      .setAlpha(this.moon * (0.12 + night * 0.45));
  }

  private drawAurora(time: number): void {
    const { camera, calm } = this.frame;
    const visible = this.aurora > 0.01;
    const pace = calm ? 0.2 : 1;
    this.curtains.forEach((curtain, i) => {
      curtain.setVisible(visible);
      if (!visible) return;
      // Curtains that drift and stretch past each other look like folds moving.
      const sway = Math.sin(time * 0.13 * pace + i * 2.1);
      const breath = Math.sin(time * 0.19 * pace + i * 1.3);
      curtain
        .setDisplaySize(
          camera.radius * (4 + i * 0.5 + breath * 0.3),
          camera.radius * (1.05 - i * 0.12),
        )
        .setPosition(
          camera.centerX + sway * camera.radius * 0.35,
          camera.centerY - camera.radius * (0.6 + i * 0.17),
        )
        .setAlpha(
          this.aurora * (0.66 + 0.24 * Math.sin(time * 0.5 * pace + i * 1.7)),
        );
    });
  }
}

/** Upright streaks of light that fade out at the top and at both ends. */
function paintAurora(scene: Phaser.Scene): void {
  if (scene.textures.exists("aurora")) return;
  const texture = scene.textures.createCanvas(
    "aurora",
    AURORA_WIDTH,
    AURORA_HEIGHT,
  );
  if (texture === null) throw new Error("Could not create the aurora.");
  const { context } = texture;
  for (let x = 0; x < AURORA_WIDTH; x += 2) {
    const a = (x / AURORA_WIDTH) * Math.PI * 2;
    const fold = 0.5 + 0.5 * Math.sin(a * 3 + Math.sin(a * 2) * 1.5);
    const fine = 0.5 + 0.5 * Math.sin(a * 31 + Math.sin(a * 5) * 4);
    const foot = AURORA_HEIGHT - 12 - fold * 46;
    const height = 90 + fold * 70 + fine * 34;
    const strength = 0.2 + fold * 0.34 + fine * 0.16;
    const light = context.createLinearGradient(0, foot - height, 0, foot + 12);
    light.addColorStop(0, "rgba(255,255,255,0)");
    light.addColorStop(0.75, `rgba(255,255,255,${strength})`);
    light.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = light;
    context.fillRect(x, foot - height, 2, height + 12);
  }
  // Melt both ends into the sky.
  const ends = context.createLinearGradient(0, 0, AURORA_WIDTH, 0);
  ends.addColorStop(0, "#0000");
  ends.addColorStop(0.3, "#000");
  ends.addColorStop(0.7, "#000");
  ends.addColorStop(1, "#0000");
  context.globalCompositeOperation = "destination-in";
  context.fillStyle = ends;
  context.fillRect(0, 0, AURORA_WIDTH, AURORA_HEIGHT);
  texture.refresh();
}
