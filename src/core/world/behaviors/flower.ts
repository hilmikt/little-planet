import { angleBetween } from "../../math/vec3.js";
import { stageOf, type Flower } from "../entities.js";
import type { World } from "../world.js";
import type { Behavior } from "./behavior.js";

export const BLOOM = 2;
export const RADIANT = 3;
const CHOIR_REACH = 0.62;

function grow(
  flower: Flower,
  amount: number,
  limit: number,
  world: World,
): void {
  if (flower.growth >= limit) return;
  const before = stageOf(flower);
  flower.growth = Math.min(limit, flower.growth + amount);
  const after = stageOf(flower);
  if (after > before) {
    world.emit({ type: "grew", id: flower.id, stage: after });
  }
}

/** The touched flower sings, and every bloom nearby joins in, nearest first. */
function sing(flower: Flower, world: World): void {
  world.emit({ type: "chimed", id: flower.id, delay: 0 });
  const choir = world
    .near(flower.pos, CHOIR_REACH, "flower")
    .filter((other) => other !== flower && other.growth >= BLOOM);
  for (const other of choir) {
    const delay = 0.1 + angleBetween(flower.pos, other.pos) * 1.1;
    world.emit({ type: "chimed", id: other.id, delay });
  }
  world.emit({
    type: "sang-together",
    id: flower.id,
    size: choir.length + 1,
  });
}

export const flowerBehavior: Behavior<Flower> = {
  tap(flower, world) {
    if (flower.growth < BLOOM) grow(flower, 1, BLOOM, world);
    else sing(flower, world);
  },
  tick(flower, dt, world) {
    // Left alone, the garden still slowly comes up on its own.
    grow(flower, dt / 160, BLOOM, world);
  },
  drink(flower, amount, world) {
    world.emit({ type: "drank", id: flower.id });
    grow(flower, amount * 0.36, RADIANT, world);
  },
};
