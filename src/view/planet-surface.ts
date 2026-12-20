import Phaser from "phaser";

import { palette } from "../config/palette.js";
import type { Frame } from "./entity-view.js";
import { fromLatLon, type Vec3 } from "../core/math/vec3.js";
import { COLD_REACH } from "../core/world/biomes.js";
import { climateOf } from "../core/world/climates.js";
import type { Terrain } from "../core/world/terrain.js";

const TERRAIN_TEXTURE = "terrain";
const MAP_WIDTH = 384;
const MAP_HEIGHT = 192;
/** Terrain heights in this range survive the trip through an 8-bit texture. */
const HEIGHT_RANGE = 0.8;
/** The quad is slightly larger than the planet to leave room for smooth edges. */
const MARGIN = 1.03;
const MAX_RIPPLES = 4;
const MAX_CLOUD_SHADOWS = 4;

/** The channels of a #rrggbb colour, each from 0 to 1. */
function channels(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  const channel = (shift: number): number => ((value >> shift) & 0xff) / 255;
  return [channel(16), channel(8), channel(0)];
}

/** Writes a #rrggbb colour as a GLSL vec3 literal. */
const glsl = (hex: string): string =>
  `vec3(${channels(hex)
    .map((value) => value.toFixed(4))
    .join(", ")})`;

const { terrain, light } = palette;
const indices = (count: number): number[] => [...Array(count).keys()];

/**
 * Draws the planet by tracing the sphere for each pixel and looking up a small
 * smooth height map. Coastlines come from thresholds on that smooth data, which
 * keeps them crisp at any size without a large texture.
 */
const FRAGMENT = `
precision highp float;
uniform vec2 resolution;
uniform sampler2D iChannel0;
uniform float uYaw;
uniform float uPitch;
uniform float uTime;
uniform float uNight;
uniform float uLush;
uniform vec3 uGrassDeep;
uniform vec3 uGrassMid;
uniform vec3 uGrassLight;
uniform vec3 uGrassPale;
uniform float uFrost;
uniform float uSeaLight;
uniform float uFlash;
${indices(MAX_RIPPLES)
  .map((i) => `uniform vec4 uRipple${i};`)
  .join("\n")}
${indices(MAX_CLOUD_SHADOWS)
  .map((i) => `uniform vec4 uCloud${i};`)
  .join("\n")}
varying vec2 fragCoord;

vec3 toPlanet(vec3 v) {
  float cp = cos(uPitch), sp = sin(uPitch);
  float y = v.y * cp + v.z * sp;
  float z = v.z * cp - v.y * sp;
  float cy = cos(uYaw), sy = sin(uYaw);
  return vec3(v.x * cy - z * sy, y, z * cy + v.x * sy);
}

vec3 lookUp(vec3 q) {
  float u = atan(q.x, q.z) / 6.2831853 + 0.5;
  float v = 0.5 - asin(clamp(q.y, -1.0, 1.0)) / 3.14159265;
  // One spare column on each side hides the seam.
  u = (u * ${MAP_WIDTH}.0 + 1.0) / ${MAP_WIDTH + 2}.0;
  return texture2D(iChannel0, vec2(u, v)).rgb;
}

vec3 ripple(vec3 color, vec3 q, vec4 r, float water) {
  if (r.w <= 0.0) return color;
  float age = 1.0 - r.w;
  float d = length(q - r.xyz);
  float reach = mix(0.26, 0.4, water);
  float ring = smoothstep(0.03, 0.0, abs(d - age * reach));
  ring += water * 0.7 * smoothstep(0.02, 0.0, abs(d - age * reach * 0.55));
  vec3 lit = mix(color * 1.18 + 0.05, vec3(1.0), water * 0.7);
  return mix(color, lit, clamp(ring, 0.0, 1.0) * r.w * 0.85);
}

float cloudShade(vec3 q, vec4 c) {
  return c.w * smoothstep(0.34, 0.16, length(q - c.xyz));
}

void main() {
  vec2 p = (fragCoord / resolution * 2.0 - 1.0) * ${MARGIN.toFixed(3)};
  float r2 = dot(p, p);
  float edge = 2.0 * ${MARGIN.toFixed(3)} / resolution.y;
  float alpha = 1.0 - smoothstep(1.0 - edge * 1.5, 1.0, sqrt(r2));
  if (alpha <= 0.0) {
    gl_FragColor = vec4(0.0);
    return;
  }
  vec3 n = vec3(p, sqrt(max(0.0, 1.0 - r2)));
  vec3 q = toPlanet(n);
  vec3 sunView = normalize(vec3(-0.5, 0.62, 0.62));
  vec3 sun = toPlanet(sunView);
  vec3 map = lookUp(q);
  float h = (map.r - 0.5) * ${HEIGHT_RANGE.toFixed(2)};

  // Meadow: three flat greens with soft-edged patches, like cut paper.
  vec3 grass = mix(uGrassDeep, uGrassMid, smoothstep(0.36, 0.385, map.g));
  grass = mix(grass, uGrassLight, smoothstep(0.6, 0.625, map.g));
  grass = mix(grass, uGrassLight, 0.35 * smoothstep(0.66, 0.68, map.b));
  grass = mix(mix(grass, uGrassPale, 0.42), grass, uLush);
  grass *= mix(0.9, 1.0, smoothstep(0.05, 0.09, h));
  // Snow settles from the pole down, with an edge as ragged as a coastline.
  float snowLine = cos(uFrost * ${COLD_REACH.toFixed(3)}) + (map.b - 0.5) * 0.05;
  float snow = smoothstep(0.0, 0.012, q.y - snowLine) * step(0.02, uFrost);
  vec3 snowColor = mix(${glsl(terrain.snowShade)}, ${glsl(terrain.snow)}, smoothstep(0.38, 0.44, map.g));
  // Slopes facing the sun catch it.
  float slope = h - (lookUp(normalize(q + sun * 0.035)).r - 0.5) * ${HEIGHT_RANGE.toFixed(2)};
  vec3 sand = mix(${glsl(terrain.sandWet)}, ${glsl(terrain.sand)}, smoothstep(0.004, 0.018, h));
  vec3 land = mix(sand, grass, smoothstep(0.044, 0.052, h));
  land = mix(land, snowColor, snow * smoothstep(0.02, 0.03, h));
  land *= 1.0 + clamp(slope * 1.6, -0.1, 0.12);

  // Water: shelves of deepening blue, foam that breathes along the shore.
  float swell = sin(uTime * 0.9 + q.x * 13.0 + q.z * 9.0) * 0.5
    + sin(uTime * 0.6 - q.y * 17.0 + q.x * 7.0) * 0.5;
  float depth = -h + swell * 0.006;
  vec3 sea = mix(${glsl(terrain.waterShallow)}, ${glsl(terrain.water)}, smoothstep(0.04, 0.06, depth));
  sea = mix(sea, ${glsl(terrain.waterDeep)}, smoothstep(0.12, 0.32, depth) * 0.85);
  float foam = smoothstep(0.011, 0.005, abs(depth - 0.012));
  foam += 0.45 * smoothstep(0.006, 0.0, abs(depth - 0.052 - swell * 0.006));
  sea = mix(sea, ${glsl(terrain.foam)}, clamp(foam, 0.0, 1.0) * 0.8);
  // Short horizontal strokes of reflected light that come and go.
  vec2 stroke = vec2(q.x * 15.0 + q.z * 6.0 + sin(q.y * 23.0) * 1.7, q.y * 64.0);
  float glint = sin(stroke.x + uTime * 0.25) * sin(stroke.y)
    * (0.6 + 0.4 * sin(uTime * 0.8 + q.x * 9.0 + q.y * 31.0));
  sea += 0.2 * smoothstep(0.62, 0.7, glint) * smoothstep(0.06, 0.12, depth);

  float water = smoothstep(0.002, -0.002, h);
  vec3 color = mix(land, sea, water);
${indices(MAX_RIPPLES)
  .map((i) => `  color = ripple(color, q, uRipple${i}, water);`)
  .join("\n")}

  // Light wraps softly around the ball and falls off towards violet.
  float lit = dot(n, sunView) * 0.5 + 0.5;
  vec3 shade = mix(${glsl(light.shade)}, ${glsl(light.sun)} * 1.04, smoothstep(0.08, 0.72, lit));
  float clouds = 0.0;
${indices(MAX_CLOUD_SHADOWS)
  .map((i) => `  clouds = max(clouds, cloudShade(q, uCloud${i}));`)
  .join("\n")}
  color *= shade * mix(vec3(1.0), vec3(0.8, 0.8, 0.96), clouds);

  // Moonlight cools the colours without draining them.
  vec3 dark = color * ${glsl(light.moonlight)} * 1.12 + vec3(0.01, 0.015, 0.06);
  color = mix(color, dark, uNight);
  // The light a star left in the sea: along the shore, and in drifting bands.
  float bands = smoothstep(0.72, 1.0, sin(q.y * 34.0 + swell * 1.6 + q.x * 5.0) * 0.5 + 0.5);
  float seaGlow = clamp(foam, 0.0, 1.0) * 0.95 + bands * 0.3 * smoothstep(0.03, 0.1, depth);
  seaGlow += 0.8 * smoothstep(0.62, 0.7, glint) * smoothstep(0.06, 0.12, depth);
  color = mix(color, ${glsl(terrain.seaLight)}, clamp(seaGlow, 0.0, 1.0) * water * uSeaLight * uNight * 0.85);
  color += uFlash * vec3(0.2, 0.2, 0.26);

  float rim = pow(1.0 - n.z, 2.6);
  vec3 rimColor = mix(${glsl(light.rimDay)}, ${glsl(light.rimNight)}, uNight);
  color = mix(color, rimColor, rim * mix(0.3, 0.62, smoothstep(0.3, 0.9, lit)));

  gl_FragColor = vec4(color * alpha, alpha);
}
`;

/** The lasting state of the ground, each from 0 to 1. */
export interface SurfaceLook {
  /** How fresh the meadow is. */
  readonly lush: number;
  /** How far the snow has spread. */
  readonly frost: number;
  /** How brightly the sea glows at night. */
  readonly seaLight: number;
}

interface Ripple {
  at: Vec3;
  /** 1 when fresh, 0 when gone. */
  life: number;
  seconds: number;
}

export class PlanetSurface {
  public readonly shader: Phaser.GameObjects.Shader;
  private readonly ripples: Ripple[] = indices(MAX_RIPPLES).map(() => ({
    at: { x: 0, y: 1, z: 0 },
    life: 0,
    seconds: 1,
  }));
  private nextRipple = 0;

  /** Seconds of brightness left after a flash of lightning. */
  private flash = 0;
  private shape = -1;

  public constructor(private readonly scene: Phaser.Scene) {
    // Only reserves the texture; `setTerrain` draws on it.
    if (!scene.textures.exists(TERRAIN_TEXTURE)) {
      scene.textures.createCanvas(TERRAIN_TEXTURE, MAP_WIDTH + 2, MAP_HEIGHT);
    }
    const float = { type: "1f", value: 0 };
    const color = () => ({ type: "3f", value: { x: 0, y: 0, z: 0 } });
    const vector = () => ({ type: "4f", value: { x: 0, y: 1, z: 0, w: 0 } });
    const base = new Phaser.Display.BaseShader("planet", FRAGMENT, undefined, {
      uYaw: { ...float },
      uPitch: { ...float },
      uTime: { ...float },
      uNight: { ...float },
      uLush: { ...float },
      uGrassDeep: color(),
      uGrassMid: color(),
      uGrassLight: color(),
      uGrassPale: color(),
      uFrost: { ...float },
      uSeaLight: { ...float },
      uFlash: { ...float },
      ...Object.fromEntries(
        indices(MAX_RIPPLES).map((i) => [`uRipple${i}`, vector()]),
      ),
      ...Object.fromEntries(
        indices(MAX_CLOUD_SHADOWS).map((i) => [`uCloud${i}`, vector()]),
      ),
    });
    this.shader = scene.add.shader(
      base,
      0,
      0,
      16,
      16,
      [TERRAIN_TEXTURE],
      // Phaser defaults to repeating, which this texture size does not support.
      { wrapS: "clamp_to_edge", wrapT: "clamp_to_edge" },
    );
  }

  /** Draws another coastline; does nothing if it is the same one. */
  public setTerrain(terrain: Terrain): void {
    if (terrain.shape === this.shape) return;
    this.shape = terrain.shape;
    bakeTerrain(this.scene.textures, terrain);
    const { deep, mid, light, pale } =
      palette.climates[climateOf(terrain.shape)];
    this.setColor("uGrassDeep", deep);
    this.setColor("uGrassMid", mid);
    this.setColor("uGrassLight", light);
    this.setColor("uGrassPale", pale);
  }

  public lightUp(): void {
    this.flash = 0.4;
  }

  public addRipple(at: Vec3, seconds = 1.3): void {
    const ripple = this.ripples[this.nextRipple];
    this.nextRipple = (this.nextRipple + 1) % MAX_RIPPLES;
    if (ripple === undefined) return;
    ripple.at = at;
    ripple.life = 1;
    ripple.seconds = seconds;
  }

  public update(
    { dt, time, camera, night }: Frame,
    look: SurfaceLook,
    clouds: readonly { readonly pos: Vec3; readonly fill: number }[],
  ): void {
    const { shader } = this;
    const size = camera.radius * 2 * MARGIN;
    if (Math.abs(shader.width - size) > 0.01) {
      shader.setSize(size, size).setOrigin(0.5);
    }
    shader.setPosition(camera.centerX, camera.centerY);
    shader.setUniform("uYaw.value", camera.yaw);
    shader.setUniform("uPitch.value", camera.pitch);
    shader.setUniform("uTime.value", time);
    shader.setUniform("uNight.value", night);
    shader.setUniform("uLush.value", look.lush);
    shader.setUniform("uFrost.value", look.frost);
    shader.setUniform("uSeaLight.value", look.seaLight);
    this.flash = Math.max(0, this.flash - dt);
    shader.setUniform("uFlash.value", this.flash / 0.4);
    this.ripples.forEach((ripple, i) => {
      ripple.life = Math.max(0, ripple.life - dt / ripple.seconds);
      this.setVector(`uRipple${i}`, ripple.at, ripple.life);
    });
    for (let i = 0; i < MAX_CLOUD_SHADOWS; i += 1) {
      const cloud = clouds[i];
      if (cloud === undefined) continue;
      this.setVector(`uCloud${i}`, cloud.pos, 0.4 + cloud.fill * 0.45);
    }
  }

  private setColor(name: string, hex: string): void {
    const [x, y, z] = channels(hex);
    this.shader.setUniform(`${name}.value`, { x, y, z });
  }

  private setVector(name: string, { x, y, z }: Vec3, w: number): void {
    this.shader.setUniform(`${name}.value`, { x, y, z, w });
  }
}

/**
 * Bakes the terrain into a small map: red is height, green and blue are two
 * scales of variation for the meadow.
 */
function bakeTerrain(
  textures: Phaser.Textures.TextureManager,
  terrain: Terrain,
): void {
  const width = MAP_WIDTH + 2;
  const texture = textures.get(TERRAIN_TEXTURE);
  if (!(texture instanceof Phaser.Textures.CanvasTexture)) {
    throw new Error("Could not create the terrain map.");
  }
  const image = texture.context.createImageData(width, MAP_HEIGHT);
  for (let row = 0; row < MAP_HEIGHT; row += 1) {
    const lat = 90 - ((row + 0.5) / MAP_HEIGHT) * 180;
    for (let column = 0; column < width; column += 1) {
      const lon = ((column - 0.5) / MAP_WIDTH) * 360 - 180;
      const p = fromLatLon(lat, lon);
      const i = (row * width + column) * 4;
      image.data[i] = (terrain.heightAt(p) / HEIGHT_RANGE + 0.5) * 255;
      image.data[i + 1] = patches(p, 2.7) * 255;
      image.data[i + 2] = patches(p, 6.3) * 255;
      image.data[i + 3] = 255;
    }
  }
  texture.context.putImageData(image, 0, 0);
  texture.refresh();
}

/** Smooth, seamless blotches between 0 and 1. */
function patches(p: Vec3, scale: number): number {
  const x = p.x * scale;
  const y = p.y * scale;
  const z = p.z * scale;
  const warp = Math.sin(y * 1.3 + z * 0.9) * 0.8;
  const value =
    Math.sin(x * 1.7 + warp + 0.4) * Math.cos(z * 1.5 - warp) +
    Math.sin(y * 2.1 + x * 1.1 + 2.2) * Math.cos(z * 1.9 + y) * 0.7;
  return Math.max(0, Math.min(1, 0.5 + value * 0.3));
}
