import { anyTangent, normalize, vec3, type Vec3 } from "../math/vec3.js";
import { isChangeId } from "./changes.js";
import { isDiscoveryId } from "./discoveries.js";
import {
  CREATURE_SPECIES,
  FLOWER_SPECIES,
  FLOWER_VARIANTS,
  KEEPSAKES,
  TREE_SPECIES,
  type Entity,
} from "./entities.js";
import { placeBoulders } from "./new-world.js";
import { Terrain } from "./terrain.js";
import { templateOf, type Wish } from "./wishes.js";
import { World, type Random } from "./world.js";

export const SAVE_VERSION = 4;
/** The oldest version that can still be brought up to date. */
const OLDEST_VERSION = 3;
const MAX_ENTITIES = 200;

export interface SavedView {
  readonly yaw: number;
  readonly pitch: number;
}

export interface SavedPlanet {
  readonly version: number;
  /** Which coastline, see `Terrain`. */
  readonly shape: number;
  readonly night: boolean;
  readonly frost: number;
  readonly view: SavedView;
  readonly discoveries: readonly string[];
  readonly changes: readonly string[];
  readonly wishes: {
    readonly active: readonly Wish[];
    readonly granted: readonly string[];
  };
  readonly entities: readonly Entity[];
}

export function savePlanet(world: World, view: SavedView): SavedPlanet {
  // Copied, because storage may hold on to the value while play goes on.
  return {
    version: SAVE_VERSION,
    shape: world.terrain.shape,
    night: world.night,
    frost: world.frost,
    view: { yaw: view.yaw, pitch: view.pitch },
    discoveries: [...world.discoveries],
    changes: [...world.changes],
    wishes: {
      active: world.wishes.active.map((wish) => ({ ...wish })),
      granted: [...world.wishes.granted],
    },
    entities: [...world.values()].map((entity) => ({ ...entity })),
  };
}

/**
 * Rebuilds a planet from whatever storage returned. Entities that no longer
 * make sense are dropped one by one; if too little survives to be a planet,
 * returns null and the caller starts a fresh one.
 */
export function restorePlanet(
  data: unknown,
  random: Random = Math.random,
): { readonly world: World; readonly view: SavedView } | null {
  if (!isRecord(data)) return null;
  const version = number(data.version, 0);
  if (version < OLDEST_VERSION || version > SAVE_VERSION) return null;
  const { entities } = data;
  if (!Array.isArray(entities) || entities.length > MAX_ENTITIES) return null;

  const terrain = new Terrain(number(data.shape, 0, 0, 99_999));
  const world = new World(random, terrain);
  for (const raw of entities as unknown[]) {
    if (isRecord(raw)) restoreEntity(raw, world);
  }
  const hasLife = (["cloud", "creature", "whale"] as const).every(
    (kind) => world.all(kind).length > 0,
  );
  if (!hasLife) return null;
  // Version 3 had no boulders; everything else it lacked has a sound default.
  if (version < 4) placeBoulders(world);

  world.night = data.night === true;
  world.frost = number(data.frost, 0, 0, 1);
  for (const id of list(data.discoveries)) {
    if (isDiscoveryId(id)) world.discoveries.add(id);
  }
  for (const id of list(data.changes)) {
    if (isChangeId(id)) world.changes.add(id);
  }
  restoreWishes(data.wishes, world);
  const view = isRecord(data.view) ? data.view : {};
  return {
    world,
    view: { yaw: number(view.yaw, 0), pitch: number(view.pitch, 0.4) },
  };
}

function restoreWishes(data: unknown, world: World): void {
  if (!isRecord(data)) return;
  for (const key of list(data.granted)) {
    if (typeof key === "string") world.wishes.granted.add(key);
  }
  for (const raw of list(data.active).slice(0, 3)) {
    if (!isRecord(raw)) continue;
    const { template, variant } = raw;
    if (typeof template !== "string" || typeof variant !== "string") continue;
    const wish = { template, variant, count: number(raw.count, 0, 0, 99) };
    if (templateOf(wish) !== undefined) world.wishes.active.push(wish);
  }
  world.wishes.refresh(world);
}

function restoreEntity(raw: Record<string, unknown>, world: World): void {
  const { terrain } = world;
  const pos = direction(raw.pos);
  if (pos === null) return;
  switch (raw.kind) {
    case "flower": {
      const species = oneOf(raw.species, FLOWER_SPECIES);
      if (species === null) return;
      const suits =
        species === "lily" ? terrain.isPond(pos) : terrain.isLand(pos);
      if (!suits) return;
      world.add({
        kind: "flower",
        species,
        variant: oneOf(raw.variant, FLOWER_VARIANTS) ?? "plain",
        pos,
        growth: number(raw.growth, 0, 0, 3),
      });
      return;
    }
    case "tree": {
      const species = oneOf(raw.species, TREE_SPECIES);
      if (species === null || !terrain.isLand(pos)) return;
      world.add({
        kind: "tree",
        species,
        pos,
        growth: number(raw.growth, 0, 0, 3),
        fruit: Math.round(number(raw.fruit, 0, 0, 3)),
        sap: number(raw.sap, 0, 0, 10),
      });
      return;
    }
    case "mushroom":
    case "boulder":
      if (terrain.isLand(pos)) world.add({ kind: raw.kind, pos });
      return;
    case "fruit": {
      const species = oneOf(raw.species, TREE_SPECIES);
      if (species === null) return;
      world.add({
        kind: "fruit",
        species,
        pos: world.nearestLand(pos),
        age: number(raw.age, 0, 0, 1000),
        held: false,
      });
      return;
    }
    case "keepsake": {
      const species = oneOf(raw.species, KEEPSAKES);
      if (species === null) return;
      world.add({
        kind: "keepsake",
        species,
        pos: world.nearestLand(pos),
        lit: raw.lit === true,
        held: false,
      });
      return;
    }
    case "cloud":
      world.add({
        kind: "cloud",
        shape: oneOf(raw.shape, [0, 1, 2] as const) ?? 0,
        pos,
        fill: number(raw.fill, 1, 0, 1),
        rain: 0,
        shower: 0,
        snowing: false,
        held: false,
      });
      return;
    case "creature": {
      const species = oneOf(raw.species, CREATURE_SPECIES);
      if (species === null) return;
      const home = world.nearestLand(pos);
      // Whatever it was busy with is forgotten; it simply looks around again.
      world.add({
        kind: "creature",
        species,
        pos: home,
        heading: anyTangent(home),
        mode: "idle",
        timer: world.between(0.5, 2.5),
        target: null,
        goal: null,
        stride: 0,
        social: 6,
      });
      return;
    }
    case "whale":
      if (!terrain.isDeepWater(pos)) return;
      world.add({
        kind: "whale",
        pos,
        heading: anyTangent(pos),
        breath: 0,
        call: null,
        listening: 0,
      });
      return;
    case "butterfly":
      world.add({
        kind: "butterfly",
        hue: oneOf(raw.hue, [0, 1, 2] as const) ?? 0,
        pos,
        goal: null,
        rest: 0,
      });
      return;
    case "bird":
      world.add({
        kind: "bird",
        hue: oneOf(raw.hue, [0, 1] as const) ?? 0,
        pos,
        goal: null,
        rest: 0,
      });
      return;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const list = (value: unknown): readonly unknown[] =>
  Array.isArray(value) ? (value as unknown[]) : [];

const oneOf = <T extends string | number>(
  value: unknown,
  options: readonly T[],
): T | null => options.find((option) => option === value) ?? null;

function number(
  value: unknown,
  fallback: number,
  min = -Infinity,
  max = Infinity,
): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(min, Math.min(max, value))
    : fallback;
}

function direction(value: unknown): Vec3 | null {
  if (!isRecord(value)) return null;
  const x = number(value.x, NaN);
  const y = number(value.y, NaN);
  const z = number(value.z, NaN);
  // Written so that NaN fails the test too.
  if (!(Math.hypot(x, y, z) > 0.5)) return null;
  return normalize(vec3(x, y, z));
}
