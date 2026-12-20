import type {
  CreatureSpecies,
  FlowerSpecies,
  FlowerVariant,
} from "../core/world/entities.js";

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
  "plants/sunflower-bud": 0.24,
  "plants/sunflower": 0.36,
  "plants/snowdrop-bud": 0.17,
  "plants/snowdrop": 0.23,
  "plants/lily-pad": 0.06,
  "plants/lily-bud": 0.11,
  "plants/lily": 0.15,
  "plants/starflower-bud": 0.2,
  "plants/starflower": 0.3,
  "plants/sapling": 0.25,
  "plants/tree-round": 0.54,
  "plants/tree-blossom": 0.52,
  "plants/tree-pine": 0.6,
  // Same shape as the trees themselves, which they are laid over.
  "plants/tree-round-snow": 0.54,
  "plants/tree-blossom-snow": 0.52,
  "plants/tree-pine-snow": 0.6,
  "plants/door": 0.1,
  "plants/window": 0.06,
  "plants/mushroom": 0.15,
  "objects/apple": 0.085,
  "objects/cherry": 0.09,
  "objects/pinecone": 0.09,
  "objects/boulder": 0.2,
  "objects/crystal": 0.21,
  "objects/shell": 0.12,
  "objects/snowman": 0.27,
  "objects/star": 0.13,
  "objects/lantern": 0.3,
  "objects/lantern-light": 0.3,
  "objects/windmill": 0.42,
  "objects/windmill-sails": 0.32,
  "objects/cottage": 0.31,
  "objects/cottage-light": 0.31,
  "animals/bunny": 0.28,
  "animals/kit": 0.17,
  "animals/frog": 0.17,
  "animals/fox": 0.27,
  "animals/bird-0": 0.12,
  "animals/bird-1": 0.12,
  "animals/bird-wing-0": 0.065,
  "animals/bird-wing-1": 0.065,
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
  "environment/snow-mound": 0.05,
  "environment/speck-0": 0.08,
  "environment/speck-1": 0.08,
  "environment/speck-2": 0.08,
  "environment/reed": 0.15,
  "environment/leaf": 0.045,
  "environment/petal": 0.04,
  "environment/drop": 0.05,
  "environment/snowflake": 0.045,
  "environment/bolt": 0.42,
  "environment/note": 0.07,
  "environment/heart": 0.06,
  "environment/sleep": 0.05,
  "environment/star": 0.07,
  "environment/dot": 0.045,
  "environment/glow": 0.24,
  "environment/shadow": 0.16,
  "environment/sun": 0.36,
  "environment/moon": 0.32,
  "environment/moonlet": 0.19,
  "environment/far-planet": 0.2,
} as const;

export type SpriteFile = keyof typeof HEIGHTS;
type WithEyes =
  | `animals/${CreatureSpecies}`
  | "animals/whale"
  | "animals/bird-0"
  | "animals/bird-1"
  | "environment/moonlet";
type Variant = Exclude<FlowerVariant, "plain">;
/**
 * Besides the files themselves, the atlas holds a `:shut` frame for everything
 * with eyes, and recoloured frames of every flower in bloom.
 */
export type SpriteName =
  SpriteFile | `${WithEyes}:shut` | `plants/${FlowerSpecies}:${Variant}`;

export const SPRITE_FILES = Object.keys(HEIGHTS) as SpriteFile[];

export const heightOf = (name: SpriteName): number =>
  HEIGHTS[name.replace(/:.+/, "") as SpriteFile];
