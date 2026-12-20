import type { Bird, Butterfly } from "../entities.js";
import type { World } from "../world.js";
import type { Behavior } from "./behavior.js";
import { BLOOM } from "./flower.js";
import { flyTowards } from "./small-things.js";
import { GROWN } from "./tree.js";

function pick<T>(from: readonly T[], world: World): T | undefined {
  return from[Math.floor(world.random() * from.length)];
}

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
      const next = pick(
        world
          .all("flower")
          .filter(
            ({ growth, species }) => growth >= BLOOM && species !== "lily",
          ),
        world,
      );
      butterfly.goal = next?.id ?? null;
      if (next === undefined) butterfly.rest = 1;
      return;
    }
    if (flyTowards(butterfly, goal.pos, 0.17 * dt) > 0) return;
    butterfly.rest = world.between(2.5, 6);
    // A little pollen goes a long way.
    if (world.night || goal.kind !== "flower" || world.random() > 0.2) return;
    const spot = world.findGround(goal.pos, 0.14, 0.3);
    if (spot !== null) world.plantSprout(spot, "seed");
  },
};

export const birdBehavior: Behavior<Bird> = {
  tap(bird, world) {
    world.emit({ type: "sang", id: bird.id });
    // Pleased with itself, it finishes the song and then moves on.
    if (!world.night) bird.rest = Math.min(bird.rest, 1.6);
  },
  tick(bird, dt, world) {
    if (world.night && bird.rest > 0) return;
    if (bird.rest > 0) {
      bird.rest -= dt;
      if (bird.rest <= 0) bird.goal = null;
      return;
    }
    const goal = bird.goal === null ? undefined : world.get(bird.goal);
    if (goal === undefined) {
      const trees = world.all("tree").filter(({ growth }) => growth >= GROWN);
      const taken = world.all("bird").map((other) => other.goal);
      const free = trees.filter(({ id }) => !taken.includes(id));
      bird.goal = pick(free.length > 0 ? free : trees, world)?.id ?? null;
      if (bird.goal === null) bird.rest = 1;
      return;
    }
    if (flyTowards(bird, goal.pos, 0.42 * dt) > 0) return;
    bird.rest = world.between(6, 16);
    if (goal.kind === "tree") {
      world.emit({ type: "perched", id: bird.id, on: goal.id });
    }
  },
};
