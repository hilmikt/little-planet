import type { Vec3 } from "../math/vec3.js";
import type { FlowerSpecies } from "./entities.js";
import type { World } from "./world.js";

export type BiomeId = "meadow" | "snow" | "pond" | "beach" | "sea";

/**
 * What a part of the planet is like. Behaviour asks the biome instead of
 * checking for snow or sand itself, so a new environment is a new entry here
 * plus a case in `biomeAt`.
 */
export interface Biome {
  readonly id: BiomeId;
  readonly name: string;
  /** What may come up here, depending on what the planet has learned to grow. */
  readonly seeds: (world: World) => readonly FlowerSpecies[];
}

const none = (): readonly FlowerSpecies[] => [];

export const BIOMES: Readonly<Record<BiomeId, Biome>> = {
  meadow: {
    id: "meadow",
    name: "Meadow",
    seeds: (world) =>
      world.changes.has("meadow")
        ? ["tulip", "daisy", "poppy", "moonbell", "sunflower", "sunflower"]
        : ["tulip", "daisy", "poppy", "moonbell"],
  },
  snow: { id: "snow", name: "Snowy north", seeds: () => ["snowdrop"] },
  pond: { id: "pond", name: "Still water", seeds: () => ["lily"] },
  beach: { id: "beach", name: "Beach", seeds: none },
  sea: { id: "sea", name: "Sea", seeds: none },
};

/** Angle from the north pole within which it is cold enough to snow. */
export const COLD_REACH = 0.62;

export const isCold = (pos: Vec3): boolean => pos.y > Math.cos(COLD_REACH);

/** Snow settles from the pole outwards as more of it falls. */
export const isSnowy = (world: World, pos: Vec3): boolean =>
  world.frost > 0.02 &&
  pos.y > Math.cos(world.frost * COLD_REACH) &&
  world.terrain.isLand(pos);

export function biomeAt(world: World, pos: Vec3): Biome {
  const { terrain } = world;
  if (terrain.isPond(pos)) return BIOMES.pond;
  if (terrain.isWater(pos)) return BIOMES.sea;
  if (isSnowy(world, pos)) return BIOMES.snow;
  if (terrain.isBeach(pos)) return BIOMES.beach;
  return BIOMES.meadow;
}
