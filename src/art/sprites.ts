/**
 * The sprite catalogue: which SVG is drawn how large. Heights are in planet
 * radii, so a value of 0.5 is half as tall as the planet is wide from centre
 * to edge. This is the one place to tune the size of things in the world.
 */
const HEIGHTS = {
  "plants/sprout": 0.13,
  "plants/tulip-bud": 0.2,
  "plants/tulip": 0.27,
  "plants/daisy-bud": 0.19,
  "plants/daisy": 0.26,
  "plants/poppy-bud": 0.2,
  "plants/poppy": 0.26,
  "plants/moonbell-bud": 0.2,
  "plants/moonbell": 0.28,
  "plants/sapling": 0.25,
  "plants/tree-round": 0.54,
  "plants/tree-blossom": 0.52,
  "plants/tree-pine": 0.6,
  "plants/mushroom": 0.15,
  "objects/apple": 0.085,
  "objects/cherry": 0.09,
  "objects/pinecone": 0.09,
  "animals/bunny": 0.28,
  "animals/hedgehog": 0.19,
  "animals/hedgehog-ball": 0.18,
  "animals/whale": 0.31,
  "animals/wing-0": 0.1,
  "animals/wing-1": 0.1,
  "animals/wing-2": 0.1,
  "animals/butterfly-body": 0.085,
  "environment/cloud-0": 0.27,
  "environment/cloud-1": 0.24,
  "environment/cloud-2": 0.24,
  "environment/grass-0": 0.06,
  "environment/grass-1": 0.05,
  "environment/pebble": 0.05,
  "environment/speck-0": 0.08,
  "environment/speck-1": 0.08,
  "environment/speck-2": 0.08,
  "environment/reed": 0.15,
  "environment/leaf": 0.045,
  "environment/petal": 0.04,
  "environment/drop": 0.05,
  "environment/note": 0.07,
  "environment/heart": 0.06,
  "environment/sleep": 0.05,
  "environment/star": 0.07,
  "environment/dot": 0.045,
  "environment/glow": 0.24,
  "environment/shadow": 0.16,
  "environment/sun": 0.36,
  "environment/moon": 0.32,
  "environment/far-planet": 0.2,
} as const;

export type SpriteFile = keyof typeof HEIGHTS;
type WithEyes = "animals/bunny" | "animals/hedgehog" | "animals/whale";
/** Creatures with eyes also get a `:shut` frame, for blinking and sleeping. */
export type SpriteName = SpriteFile | `${WithEyes}:shut`;

export const SPRITE_FILES = Object.keys(HEIGHTS) as SpriteFile[];

export const heightOf = (name: SpriteName): number =>
  HEIGHTS[name.replace(":shut", "") as SpriteFile];
