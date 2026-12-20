import Phaser from "phaser";

import { ATLAS } from "../art/atlas.js";
import { heightOf, type SpriteName } from "../art/sprites.js";
import { mixColor, palette } from "../config/palette.js";
import { Depth } from "./depth.js";

interface Star {
  readonly image: Phaser.GameObjects.Image;
  readonly u: number;
  readonly v: number;
  readonly size: number;
  readonly phase: number;
  readonly parallax: number;
}

interface FarCloud {
  readonly image: Phaser.GameObjects.Image;
  readonly v: number;
  readonly size: number;
  readonly speed: number;
  u: number;
}

const wrap = (value: number): number => value - Math.floor(value);
const ease = (t: number): number => t * t * (3 - 2 * t);

/**
 * Everything behind the planet: gradient, stars, sun and moon, drifting
 * clouds, and the bank of cloud below that catches the planet's shadow.
 * `turn` (the planet's yaw) gives it all a little parallax.
 */
export class Sky {
  private readonly day: Phaser.GameObjects.Image;
  private readonly nightSky: Phaser.GameObjects.Image;
  private readonly stars: Star[] = [];
  private readonly farClouds: FarCloud[] = [];
  private readonly farPlanet: Phaser.GameObjects.Image;
  private readonly sun: Phaser.GameObjects.Image;
  private readonly sunGlow: Phaser.GameObjects.Image;
  private readonly moon: Phaser.GameObjects.Image;
  private readonly moonGlow: Phaser.GameObjects.Image;
  private readonly banks: readonly Phaser.GameObjects.TileSprite[];
  private readonly nightBanks: readonly Phaser.GameObjects.TileSprite[];
  private readonly planetShadow: Phaser.GameObjects.Image;
  private readonly rainbow: Phaser.GameObjects.Image;
  private rainbowAge = Infinity;
  private shootingStar = 8;
  private pulse = 0;
  private width = 1;
  private height = 1;
  private unit = 100;

  public constructor(private readonly scene: Phaser.Scene) {
    paintGradient(scene, "sky-day", palette.sky.day);
    paintGradient(scene, "sky-night", palette.sky.night);
    paintBank(scene, "bank-day", palette.cloudBank.day);
    paintBank(scene, "bank-night", palette.cloudBank.night);
    paintRainbow(scene);

    this.day = scene.add.image(0, 0, "sky-day").setOrigin(0);
    this.nightSky = scene.add.image(0, 0, "sky-night").setOrigin(0);
    this.day.setDepth(Depth.Sky);
    this.nightSky.setDepth(Depth.Sky + 1);
    for (let i = 0; i < 90; i += 1) {
      const bright = i % 9 === 0;
      this.stars.push({
        image: this.sprite(bright ? "environment/star" : "environment/dot", 2),
        // Golden-ratio spacing scatters them evenly without looking like a grid.
        u: wrap(i * 0.618034 + (i % 7) * 0.013),
        v: wrap(i * 0.754877) * 0.86,
        size: bright ? 0.55 + (i % 4) * 0.12 : 0.1 + (i % 5) * 0.035,
        phase: i * 2.4,
        parallax: 0.01 + (i % 3) * 0.008,
      });
    }
    this.farPlanet = this.sprite("environment/far-planet", 3);
    this.sunGlow = this.sprite("environment/glow", 4);
    this.sunGlow
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(palette.accents.sun);
    this.sun = this.sprite("environment/sun", 5);
    this.moonGlow = this.sprite("environment/glow", 4);
    this.moonGlow
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(palette.accents.moon);
    this.moon = this.sprite("environment/moon", 5);
    const drifters = [
      ["environment/cloud-0", 0.2, 0.9, 0.0035, 0.08],
      ["environment/cloud-2", 0.34, 0.6, 0.0022, 0.86],
      ["environment/cloud-1", 0.1, 0.5, 0.0016, 0.6],
      ["environment/cloud-1", 0.62, 0.75, 0.0028, 0.97],
      ["environment/cloud-0", 0.56, 0.55, 0.002, 0.3],
    ] as const;
    for (const [name, v, size, speed, u] of drifters) {
      this.farClouds.push({ image: this.sprite(name, 6), v, size, speed, u });
    }
    this.rainbow = scene.add
      .image(0, 0, "rainbow")
      .setOrigin(0.5, 1)
      .setDepth(Depth.Sky + 7)
      .setVisible(false);
    const bank = (texture: string, depth: number) =>
      scene.add
        .tileSprite(0, 0, 1024, 256, texture)
        .setOrigin(0, 1)
        .setDepth(Depth.Sky + depth);
    this.banks = [bank("bank-day", 8), bank("bank-day", 10)];
    this.nightBanks = [bank("bank-night", 9), bank("bank-night", 11)];
    this.planetShadow = this.sprite("environment/shadow", 12);
  }

  public layout(width: number, height: number, unit: number): void {
    this.width = width;
    this.height = height;
    this.unit = unit;
    // A little oversized: at its very edge the gradient blends with its far end.
    const bleed = Math.ceil(height * 0.005);
    for (const gradient of [this.day, this.nightSky]) {
      gradient.setY(-bleed).setDisplaySize(width, height + bleed * 2);
    }
    [this.banks, this.nightBanks].forEach((banks) =>
      banks.forEach((bank, i) => {
        const tileScale = (unit / 330) * (i === 0 ? 0.85 : 1.1);
        bank
          .setPosition(0, height + 1)
          // Stay clear of the tile's edges, where its ends would bleed together.
          .setSize(width, 250 * tileScale)
          .setTileScale(tileScale);
        bank.tilePositionY = 3;
      }),
    );
  }

  public showRainbow(): void {
    this.rainbowAge = 0;
  }

  public hideRainbow(): void {
    this.rainbowAge = Infinity;
  }

  /** Makes the sun or moon react to a touch. */
  public poke(): void {
    this.pulse = 1;
  }

  /** Screen circle of whichever light is up, for pointer picking. */
  public lightCircle(): { x: number; y: number; radius: number } {
    const light = this.sun.y < this.moon.y ? this.sun : this.moon;
    return { x: light.x, y: light.y, radius: light.displayHeight * 0.62 };
  }

  public update(
    dt: number,
    time: number,
    night: number,
    turn: number,
    planet: { readonly x: number; readonly y: number; readonly radius: number },
  ): void {
    const { width, height, unit } = this;
    this.nightSky.setAlpha(night);
    const shift = Math.sin(turn) * 0.5;

    for (const star of this.stars) {
      const twinkle = 0.65 + 0.35 * Math.sin(time * 1.3 + star.phase);
      star.image
        .setPosition(
          wrap(star.u + shift * star.parallax) * width,
          star.v * height,
        )
        .setAlpha((0.12 + 0.88 * night) * twinkle);
      this.resize(star.image, star.size);
    }

    this.pulse = Math.max(0, this.pulse - dt * 2.2);
    this.placeLights(night, time);
    this.farPlanet
      .setPosition(
        width * (0.84 - shift * 0.025),
        height * (width > height ? 0.36 : 0.2) + Math.sin(time * 0.2) * 4,
      )
      .setAlpha(0.55 + 0.35 * night)
      .setTint(mixColor(0xffffff, 0xa9a0e8, night));
    this.resize(this.farPlanet, width > height ? 1.15 : 0.8);

    const cloudTint = mixColor(0xffffff, 0x6f6bb8, night);
    for (const cloud of this.farClouds) {
      cloud.u = wrap(cloud.u + cloud.speed * dt);
      cloud.image
        .setPosition(
          (wrap(cloud.u + shift * 0.04) * 1.5 - 0.25) * width,
          cloud.v * height,
        )
        .setAlpha(0.5 - 0.22 * night)
        .setTint(cloudTint);
      this.resize(cloud.image, cloud.size);
    }

    [this.banks, this.nightBanks].forEach((banks, dark) =>
      banks.forEach((bank, i) => {
        bank.tilePositionX = time * (4 + i * 5) + shift * (60 + i * 90);
        bank.setAlpha(dark === 1 ? night : 1);
      }),
    );

    // The higher the planet bobs, the softer its shadow on the clouds.
    const lift = (height - planet.y) / unit;
    const shadowWidth = planet.radius * 1.5;
    this.planetShadow
      .setPosition(planet.x, height - unit * 0.13)
      .setDisplaySize(shadowWidth, shadowWidth * 0.15)
      .setAlpha(Math.max(0.1, 0.42 - lift * 0.08));

    this.updateRainbow(dt, night, planet);
    this.updateShootingStar(dt, night);
  }

  private placeLights(night: number, time: number): void {
    const { width, height } = this;
    const portrait = height > width;
    const homeX = width * (portrait ? 0.19 : 0.17);
    const homeY = height * (portrait ? 0.13 : 0.2);
    const travel = height * 1.15;
    const bob = Math.sin(time * 0.5) * this.unit * 0.015;
    const swell = 1 + Math.sin(this.pulse * Math.PI) * 0.16;
    const lights = [
      [this.sun, this.sunGlow, ease(Math.min(1, night * 1.6)), 0.5],
      [this.moon, this.moonGlow, ease(Math.min(1, (1 - night) * 1.6)), 0.34],
    ] as const;
    for (const [light, glow, down, strength] of lights) {
      light.setPosition(
        homeX - down * width * 0.1,
        homeY + bob + down * travel,
      );
      this.resize(light, swell * (portrait ? 0.95 : 1.05));
      glow.setPosition(light.x, light.y).setAlpha(strength * (1 - down));
      this.resize(glow, 6.2 + Math.sin(time * 0.8) * 0.2);
    }
  }

  private updateRainbow(
    dt: number,
    night: number,
    planet: { readonly x: number; readonly y: number; readonly radius: number },
  ): void {
    this.rainbowAge += dt;
    const age = this.rainbowAge;
    const visible = age < 11;
    this.rainbow.setVisible(visible);
    if (!visible) return;
    const strength = Math.min(1, age / 1.6) * Math.min(1, (11 - age) / 3);
    const size = planet.radius * 3.3;
    this.rainbow
      .setPosition(planet.x, planet.y + planet.radius * 0.15)
      .setDisplaySize(size, size / 2)
      .setAlpha(strength * 0.75 * (1 - night));
  }

  private updateShootingStar(dt: number, night: number): void {
    this.shootingStar -= dt;
    if (this.shootingStar > 0) return;
    this.shootingStar = 9 + Math.random() * 14;
    if (night < 0.9) return;
    const star = this.sprite("environment/star", 3);
    this.resize(star, 0.9);
    const x = this.width * (0.35 + Math.random() * 0.55);
    star.setPosition(x, this.height * 0.06 * (1 + Math.random() * 2));
    this.scene.tweens.add({
      targets: star,
      x: x - this.width * 0.28,
      y: star.y + this.height * 0.22,
      angle: -220,
      alpha: { from: 1, to: 0 },
      duration: 1100,
      ease: "Sine.easeIn",
      onComplete: () => star.destroy(),
    });
  }

  private sprite(name: SpriteName, depth: number): Phaser.GameObjects.Image {
    return this.scene.add.image(0, 0, ATLAS, name).setDepth(Depth.Sky + depth);
  }

  private resize(image: Phaser.GameObjects.Image, scale: number): void {
    const height = heightOf(image.frame.name as SpriteName) * this.unit;
    image.setScale((height * scale) / image.frame.height);
  }
}

function createCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
): Phaser.Textures.CanvasTexture {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const texture = scene.textures.createCanvas(key, width, height);
  if (texture === null) throw new Error(`Could not create texture ${key}.`);
  return texture;
}

function paintGradient(
  scene: Phaser.Scene,
  key: string,
  colors: readonly string[],
): void {
  const texture = createCanvas(scene, key, 8, 512);
  const gradient = texture.context.createLinearGradient(0, 0, 0, 512);
  colors.forEach((color, i) =>
    gradient.addColorStop(i / (colors.length - 1), color),
  );
  texture.context.fillStyle = gradient;
  texture.context.fillRect(0, 0, 8, 512);
  texture.refresh();
}

/** A seamlessly tiling strip of rounded cloud tops. */
function paintBank(
  scene: Phaser.Scene,
  key: string,
  [edge, fill]: readonly [string, string],
): void {
  const texture = createCanvas(scene, key, 1024, 256);
  const { context } = texture;
  const puffs = [
    [40, 170, 70],
    [150, 150, 84],
    [270, 182, 66],
    [372, 158, 88],
    [500, 186, 62],
    [604, 148, 92],
    [730, 176, 72],
    [840, 154, 80],
    [950, 180, 66],
  ] as const;
  const paint = (color: string, dy: number, grow: number): void => {
    context.fillStyle = color;
    context.beginPath();
    for (const [x, y, r] of puffs) {
      for (const wrapX of [-1024, 0, 1024]) {
        context.moveTo(x + wrapX + r + grow, y + dy);
        context.arc(x + wrapX, y + dy, r + grow, 0, Math.PI * 2);
      }
    }
    context.rect(0, 190 + dy, 1024, 256);
    context.fill();
  };
  paint(edge, 0, 0);
  const gradient = context.createLinearGradient(0, 60, 0, 256);
  gradient.addColorStop(0, fill);
  gradient.addColorStop(1, edge);
  context.globalAlpha = 0.85;
  context.fillStyle = gradient;
  paint(fill, 16, -5);
  context.globalAlpha = 1;
  texture.refresh();
}

function paintRainbow(scene: Phaser.Scene): void {
  const texture = createCanvas(scene, "rainbow", 1024, 512);
  const { context } = texture;
  const band = 15;
  context.lineWidth = band + 1;
  palette.rainbow.forEach((color, i) => {
    context.strokeStyle = color;
    context.beginPath();
    context.arc(512, 512, 500 - i * band, Math.PI, Math.PI * 2);
    context.stroke();
  });
  // Fade the feet so the arc melts into the air.
  context.globalCompositeOperation = "destination-in";
  const fade = context.createLinearGradient(0, 0, 0, 512);
  fade.addColorStop(0, "rgba(0,0,0,1)");
  fade.addColorStop(0.45, "rgba(0,0,0,0.85)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = fade;
  context.fillRect(0, 0, 1024, 512);
  texture.refresh();
}
