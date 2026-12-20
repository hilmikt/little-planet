import { fromLatLon, tangentTowards } from "../math/vec3.js";
import type {
  CreatureSpecies,
  FlowerSpecies,
  TreeSpecies,
} from "./entities.js";
import { World, type Random } from "./world.js";

type Place = readonly [lat: number, lon: number];

/** A hand-composed starting planet; longitude 0 faces the player first. */
const FLOWERS: readonly (readonly [FlowerSpecies, number, ...Place])[] = [
  ["tulip", 2, 9, -2],
  ["daisy", 1, 1, -17],
  ["poppy", 0, 28, 12],
  ["tulip", 0, 13, 13],
  ["daisy", 2, 45, 4],
  ["moonbell", 1, 46, -42],
  ["poppy", 1, 4, -56],
  ["daisy", 0, 24, 62],
  ["tulip", 1, 34, 78],
  ["poppy", 2, 12, 96],
  ["moonbell", 0, 40, 118],
  ["daisy", 1, 12, 178],
  ["tulip", 0, 44, 190],
  ["poppy", 0, 24, -76],
  ["moonbell", 2, 36, -100],
];

const TREES: readonly (readonly [TreeSpecies, number, ...Place])[] = [
  ["round", 2, 30, 38],
  ["blossom", 2, 18, -42],
  ["pine", 2, 62, -14],
  ["pine", 1, 56, 24],
  ["round", 0, 50, 92],
  ["blossom", 2, 20, 118],
  ["pine", 2, 52, 170],
  ["round", 2, 28, -150],
];

const CREATURES: readonly (readonly [CreatureSpecies, ...Place])[] = [
  ["bunny", 38, 14],
  ["hedgehog", 5, -32],
  ["bunny", 38, 100],
];

const CLOUDS: readonly Place[] = [
  [34, -22],
  [16, 74],
  [40, -160],
];

export function createWorld(random: Random = Math.random): World {
  const world = new World(random);
  for (const [species, growth, lat, lon] of FLOWERS) {
    world.add({ kind: "flower", species, growth, pos: fromLatLon(lat, lon) });
  }
  for (const [species, growth, lat, lon] of TREES) {
    world.add({
      kind: "tree",
      species,
      growth,
      pos: fromLatLon(lat, lon),
      fruit: growth >= 2 ? 2 : 0,
      sap: 0,
    });
  }
  for (const [species, lat, lon] of CREATURES) {
    const pos = fromLatLon(lat, lon);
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
  CLOUDS.forEach(([lat, lon], index) => {
    world.add({
      kind: "cloud",
      shape: (index % 3) as 0 | 1 | 2,
      pos: fromLatLon(lat, lon),
      fill: 1,
      rain: 0,
      shower: 0,
      held: false,
    });
  });
  const bay = fromLatLon(-15, 33);
  world.add({
    kind: "whale",
    pos: bay,
    heading: tangentTowards(bay, fromLatLon(-20, 10)),
    breath: 0,
  });
  return world;
}
