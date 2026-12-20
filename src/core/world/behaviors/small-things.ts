import { angleBetween, tangentTowards, travel } from "../../math/vec3.js";
import type { Butterfly, Fruit, Mushroom } from "../entities.js";
import { isWater } from "../terrain.js";
import type { Behavior } from "./behavior.js";
import { BLOOM } from "./flower.js";

const FRUIT_LIFETIME = 75;

export const mushroomBehavior: Behavior<Mushroom> = {
  tap(mushroom, world) {
    world.emit({ type: "bounced", id: mushroom.id });
  },
};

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
    drop(fruit, world) {
      fruit.held = false;
      if (isWater(fruit.pos)) {
        world.emit({
          type: "ground-touched",
          at: fruit.pos,
          water: true,
          strength: 1,
        });
      }
      fruit.pos = world.nearestLand(fruit.pos);
      world.emit({ type: "landed", id: fruit.id });
    },
  },
};

export const butterflyBehavior: Behavior<Butterfly> = {
  tap(butterfly, world) {
    butterfly.goal = null;
    butterfly.rest = 0;
    world.emit({ type: "fluttered", id: butterfly.id });
  },
  tick(butterfly, dt, world) {
    if (butterfly.rest > 0) {
      butterfly.rest -= dt;
      if (butterfly.rest <= 0) butterfly.goal = null;
      return;
    }
    const goal =
      butterfly.goal === null ? undefined : world.get(butterfly.goal);
    if (goal === undefined) {
      const blooms = world
        .all("flower")
        .filter((flower) => flower.growth >= BLOOM);
      const next = blooms[Math.floor(world.random() * blooms.length)];
      butterfly.goal = next?.id ?? null;
      if (next === undefined) butterfly.rest = 1;
      return;
    }
    const distance = angleBetween(butterfly.pos, goal.pos);
    if (distance < 0.02) {
      butterfly.rest = world.between(2.5, 6);
      // A little pollen goes a long way.
      if (!world.night && world.random() < 0.22) {
        const spot = world.findGround(goal.pos, 0.14, 0.3);
        if (spot !== null) world.plantSprout(spot);
      }
      return;
    }
    const heading = tangentTowards(butterfly.pos, goal.pos);
    const stepLength = Math.min(distance, 0.17 * dt);
    butterfly.pos = travel(butterfly.pos, heading, stepLength).pos;
  },
};
