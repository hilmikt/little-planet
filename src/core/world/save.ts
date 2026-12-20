import { anyTangent, normalize, vec3, type Vec3 } from "../math/vec3.js";
import { isDiscoveryId } from "./discoveries.js";
import {
  CREATURE_SPECIES,
  FLOWER_SPECIES,
  TREE_SPECIES,
  type Entity,
} from "./entities.js";
import { isDeepWater, isLand } from "./terrain.js";
import { World, type Random } from "./world.js";

export const SAVE_VERSION = 3;
const MAX_ENTITIES = 200;

export interface SavedView {
  readonly yaw: number;
  readonly pitch: number;
}

export interface SavedPlanet {
  readonly version: number;
  readonly night: boolean;
  readonly view: SavedView;
  readonly discoveries: readonly string[];
  readonly entities: readonly Entity[];
}

export function savePlanet(world: World, view: SavedView): SavedPlanet {
  return {
    version: SAVE_VERSION,
    night: world.night,
    view: { yaw: view.yaw, pitch: view.pitch },
    discoveries: [...world.discoveries],
    // Copied, because storage may hold on to the value while play goes on.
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
  if (!isRecord(data) || data.version !== SAVE_VERSION) return null;
  const { entities, discoveries } = data;
  if (!Array.isArray(entities) || entities.length > MAX_ENTITIES) return null;

  const world = new World(random);
  for (const raw of entities as unknown[]) {
    if (isRecord(raw)) restoreEntity(raw, world);
  }
  const hasLife = (["flower", "cloud", "creature", "whale"] as const).every(
    (kind) => world.all(kind).length > 0,
  );
  if (!hasLife) return null;

  world.night = data.night === true;
  if (Array.isArray(discoveries)) {
    for (const id of discoveries as unknown[]) {
      if (isDiscoveryId(id)) world.discoveries.add(id);
    }
  }
  const view = isRecord(data.view) ? data.view : {};
  return {
    world,
    view: { yaw: number(view.yaw, 0), pitch: number(view.pitch, 0.4) },
  };
}

function restoreEntity(raw: Record<string, unknown>, world: World): void {
  const pos = direction(raw.pos);
  if (pos === null) return;
  switch (raw.kind) {
    case "flower": {
      const species = oneOf(raw.species, FLOWER_SPECIES);
      if (species === null || !isLand(pos)) return;
      const growth = number(raw.growth, 0, 0, 3);
      world.add({ kind: "flower", species, pos, growth });
      return;
    }
    case "tree": {
      const species = oneOf(raw.species, TREE_SPECIES);
      if (species === null || !isLand(pos)) return;
      world.add({
        kind: "tree",
        species,
        pos,
        growth: number(raw.growth, 0, 0, 2),
        fruit: Math.round(number(raw.fruit, 0, 0, 3)),
        sap: number(raw.sap, 0, 0, 10),
      });
      return;
    }
    case "mushroom":
      if (isLand(pos)) world.add({ kind: "mushroom", pos });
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
    case "cloud":
      world.add({
        kind: "cloud",
        shape: oneOf(raw.shape, [0, 1, 2] as const) ?? 0,
        pos,
        fill: number(raw.fill, 1, 0, 1),
        rain: 0,
        shower: 0,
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
      if (!isDeepWater(pos)) return;
      world.add({ kind: "whale", pos, heading: anyTangent(pos), breath: 0 });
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
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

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
