import { fromLatLon, tangentTowards, type Vec3 } from "../math/vec3.js";
import type {
  CreatureSpecies,
  FlowerSpecies,
  TreeSpecies,
} from "./entities.js";
import { CLIMATES, climateOf } from "./climates.js";
import { diceOf, Terrain } from "./terrain.js";
import { World, type Random } from "./world.js";

type Place = readonly [lat: number, lon: number];

/**
 * A hand-composed starting planet; longitude 0 faces the player first. It is
 * deliberately a little bare: what it becomes is up to the player.
 */
const FLOWERS: readonly (readonly [FlowerSpecies, number, ...Place])[] = [
  ["tulip", 2, 9, -2],
  ["daisy", 1, 1, -17],
  ["poppy", 0, 28, 12],
  ["tulip", 0, 13, 13],
  ["moonbell", 1, 46, -42],
  ["lily", 0, 29, -19],
  ["poppy", 1, 4, -56],
  ["daisy", 1, 24, 62],
  ["tulip", 1, 34, 78],
  ["moonbell", 0, 40, 118],
  ["daisy", 1, 12, 178],
  ["poppy", 0, 36, -100],
];

const TREES: readonly (readonly [TreeSpecies, number, ...Place])[] = [
  ["round", 2, 30, 38],
  ["blossom", 2, 18, -42],
  ["pine", 2, 62, -14],
  ["round", 0, 50, 92],
  ["blossom", 1, 20, 118],
  ["pine", 2, 52, 170],
];

const CREATURES: readonly (readonly [CreatureSpecies, ...Place])[] = [
  ["bunny", 38, 14],
  ["hedgehog", 5, -32],
];

const BOULDERS: readonly Place[] = [
  [16, 24],
  [38, -78],
  [22, 100],
];

const CLOUDS: readonly Place[] = [
  [34, -22],
  [22, 74],
  [40, -160],
];

const WHALE: Place = [-15, 33];

/** The planet everyone starts on, or with a `shape`, one of many others. */
export function createWorld(random: Random = Math.random, shape = 0): World {
  const terrain = new Terrain(shape);
  const world = new World(random, terrain);
  const dice = diceOf(terrain.shape);
  let rolls = 100;
  const jitter = (reach: number): number =>
    (dice((rolls += 1)) * 2 - 1) * reach;
  // Other planets start from the same amount of everything, scattered
  // differently, and each thing looks for the nearest place that suits it.
  const scatter = ([lat, lon]: Place): Place =>
    shape === 0
      ? [lat, lon]
      : [Math.max(-5, Math.min(70, lat + jitter(16))), -lon + jitter(34)];
  const { trees, flowers } = CLIMATES[climateOf(terrain.shape)];
  const settle = (
    place: Place,
    suits: (pos: Vec3) => boolean = (pos) => terrain.isLand(pos),
  ): Vec3 | null => {
    const home = fromLatLon(...scatter(place));
    const free = (pos: Vec3): boolean => suits(pos) && world.isClear(pos, 0.1);
    if (shape === 0) return home;
    for (let reach = 0.05; reach < Math.PI; reach *= 1.5) {
      const spot = world.findSpot(home, 0, reach, free);
      if (spot !== null) return spot;
    }
    return null;
  };

  for (const [i, [first, growth, ...place]] of TREES.entries()) {
    const species = shape === 0 ? first : (trees[i % trees.length] ?? first);
    const pos = settle(place);
    if (pos === null) continue;
    const fruit = growth >= 2 ? 2 : 0;
    world.add({ kind: "tree", species, growth, pos, fruit, sap: 0 });
  }
  for (const [i, [first, growth, ...place]] of FLOWERS.entries()) {
    const species =
      shape === 0 || first === "lily"
        ? first
        : (flowers[i % flowers.length] ?? first);
    const pos = settle(
      place,
      species === "lily" ? (at) => terrain.isPond(at) : undefined,
    );
    if (pos === null) continue;
    world.add({ kind: "flower", species, variant: "plain", growth, pos });
  }
  placeBoulders(world, settle);
  for (const [species, ...place] of CREATURES) {
    const pos = settle(place) ?? world.nearestLand(fromLatLon(...place));
    const [lat, lon] = place;
    world.add({
      kind: "creature",
      species,
      pos,
      heading: tangentTowards(pos, fromLatLon(lat - 4, lon + 20)),
      mode: "idle",
      timer: 2.5,
      target: null,
      goal: null,
      stride: 0,
      social: 12,
    });
  }
  CLOUDS.forEach((place, index) => {
    world.add({
      kind: "cloud",
      shape: (index % 3) as 0 | 1 | 2,
      pos: fromLatLon(...scatter(place)),
      fill: 1,
      rain: 0,
      shower: 0,
      snowing: false,
      held: false,
    });
  });
  const bay = settle(WHALE, (pos) => terrain.isDeepWater(pos));
  if (bay !== null) {
    world.add({
      kind: "whale",
      pos: bay,
      heading: tangentTowards(bay, fromLatLon(-20, 10)),
      breath: 0,
      call: null,
      listening: 0,
    });
  }
  return world;
}

/** Also used for planets from before there were boulders. */
export function placeBoulders(
  world: World,
  settle: (place: Place) => Vec3 | null = ([lat, lon]) =>
    world.findGround(fromLatLon(lat, lon), 0, 0.25),
): void {
  for (const place of BOULDERS) {
    const pos = settle(place);
    if (pos !== null) world.add({ kind: "boulder", pos });
  }
}
