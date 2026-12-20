import { stageOf, type Tree } from "../entities.js";
import type { World } from "../world.js";
import type { Behavior } from "./behavior.js";

export const GROWN = 2;
export const OLD = 3;
export const MAX_FRUIT = 3;
const WATER_PER_FRUIT = 2.2;
/** Seconds of rain that turn a full-grown tree into an old one. */
const RAIN_TO_AGE = 15;

function grow(tree: Tree, amount: number, limit: number, world: World): void {
  if (tree.growth >= limit) return;
  const before = stageOf(tree);
  tree.growth = Math.min(limit, tree.growth + amount);
  const stage = stageOf(tree);
  if (stage === before) return;
  if (stage === GROWN) tree.fruit = 1;
  world.emit({ type: "grew", id: tree.id, stage });
}

export function shake(tree: Tree, strength: number, world: World): void {
  world.emit({ type: "shaken", id: tree.id, strength });
  if (tree.growth < GROWN || tree.fruit < 1) return;
  const spot = world.findGround(tree.pos, 0.13, 0.24);
  if (spot === null) return;
  tree.fruit -= 1;
  const fruit = world.add({
    kind: "fruit",
    species: tree.species,
    pos: spot,
    age: 0,
    held: false,
  });
  world.emit({ type: "fruit-fell", id: fruit.id, from: tree.id });
}

export const treeBehavior: Behavior<Tree> = {
  tap(tree, world) {
    grow(tree, 0.5, GROWN, world);
    shake(tree, 1, world);
  },
  tick(tree, dt, world) {
    grow(tree, dt / 200, GROWN, world);
  },
  drink(tree, amount, world) {
    world.emit({ type: "drank", id: tree.id });
    if (tree.growth < GROWN) {
      grow(tree, amount * 0.35, GROWN, world);
      return;
    }
    if (world.mayGrowOld(tree)) grow(tree, amount / RAIN_TO_AGE, OLD, world);
    if (tree.fruit >= MAX_FRUIT) return;
    tree.sap += amount;
    if (tree.sap < WATER_PER_FRUIT) return;
    tree.sap = 0;
    tree.fruit += 1;
    world.emit({ type: "nudged", id: tree.id, strength: 0.4 });
  },
};
