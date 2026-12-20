import { stageOf, type Tree } from "../entities.js";
import type { World } from "../world.js";
import type { Behavior } from "./behavior.js";

export const GROWN = 2;
export const MAX_FRUIT = 3;
const WATER_PER_FRUIT = 2.2;

function grow(tree: Tree, amount: number, world: World): void {
  if (tree.growth >= GROWN) return;
  const before = stageOf(tree);
  tree.growth = Math.min(GROWN, tree.growth + amount);
  if (stageOf(tree) === before) return;
  world.emit({ type: "grew", id: tree.id, stage: stageOf(tree) });
  if (tree.growth >= GROWN) tree.fruit = 1;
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
  world.discover("fruit");
}

export const treeBehavior: Behavior<Tree> = {
  tap(tree, world) {
    grow(tree, 0.5, world);
    shake(tree, 1, world);
  },
  tick(tree, dt, world) {
    grow(tree, dt / 150, world);
  },
  drink(tree, amount, world) {
    world.emit({ type: "drank", id: tree.id });
    grow(tree, amount * 0.35, world);
    if (tree.growth < GROWN || tree.fruit >= MAX_FRUIT) return;
    tree.sap += amount;
    if (tree.sap < WATER_PER_FRUIT) return;
    tree.sap = 0;
    tree.fruit += 1;
    world.emit({ type: "grew", id: tree.id, stage: GROWN });
  },
};
