import { angleBetween, tangentTowards, travel } from "../../math/vec3.js";
import type { Boulder, Fruit, Keepsake, Mushroom } from "../entities.js";
import type { World } from "../world.js";
import type { Behavior } from "./behavior.js";

const FRUIT_LIFETIME = 75;

export const mushroomBehavior: Behavior<Mushroom> = {
  tap(mushroom, world) {
    world.emit({ type: "bounced", id: mushroom.id });
  },
};

export const boulderBehavior: Behavior<Boulder> = {
  tap(boulder, world) {
    // Too heavy to move, but something glitters in the cracks.
    world.emit({ type: "nudged", id: boulder.id, strength: 1 });
  },
};

/** Puts something down; what falls in the water drifts ashore. */
function setDown(self: Fruit | Keepsake, world: World): void {
  self.held = false;
  const water = world.terrain.isWater(self.pos);
  if (water) {
    world.emit({
      type: "ground-touched",
      at: self.pos,
      water: true,
      strength: 1,
    });
  }
  // Told before it drifts, so that reactions know where it fell in.
  world.emit({ type: "landed", id: self.id, water });
  if (world.get(self.id) === undefined) return;
  self.pos = world.nearestLand(self.pos);
}

export const fruitBehavior: Behavior<Fruit> = {
  tap(fruit, world) {
    world.emit({ type: "bounced", id: fruit.id });
  },
  tick(fruit, dt, world) {
    if (fruit.held) return;
    fruit.age += dt;
    if (fruit.age < FRUIT_LIFETIME) return;
    // Nobody wanted it, so it becomes a tree instead.
    world.remove(fruit.id);
    world.plantSapling(fruit.pos, fruit.species);
  },
  carry: {
    lift(fruit, world) {
      fruit.held = true;
      world.emit({ type: "lifted", id: fruit.id });
    },
    drop: setDown,
  },
};

/** These change when touched; the others simply answer. */
const SWITCHES: readonly string[] = ["lantern", "cottage", "crystal"];

export const keepsakeBehavior: Behavior<Keepsake> = {
  tap(self, world) {
    if (SWITCHES.includes(self.species)) self.lit = !self.lit;
    const { id, species, lit } = self;
    world.emit({ type: "used", id, species, lit });
  },
  carry: {
    lift(self, world) {
      self.held = true;
      world.emit({ type: "lifted", id: self.id });
    },
    drop: setDown,
  },
};

/** Moves something in the air towards a point; returns the distance left. */
export function flyTowards(
  self: { pos: Fruit["pos"] },
  goal: Fruit["pos"],
  step: number,
): number {
  const distance = angleBetween(self.pos, goal);
  if (distance < 0.02) return 0;
  const heading = tangentTowards(self.pos, goal);
  self.pos = travel(self.pos, heading, Math.min(distance, step)).pos;
  return distance;
}
