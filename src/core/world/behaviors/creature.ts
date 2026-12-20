import {
  angleBetween,
  dot,
  tangentTowards,
  travel,
  turn,
  type Vec3,
} from "../../math/vec3.js";
import type { Creature, CreatureMode, CreatureSpecies } from "../entities.js";
import { isLand, isWater } from "../terrain.js";
import type { World } from "../world.js";
import type { Behavior } from "./behavior.js";
import { BLOOM } from "./flower.js";
import { shake } from "./tree.js";

interface Temperament {
  readonly speed: number;
  /** Strides per second while walking. */
  readonly gait: number;
  /** Seconds of standing around between ideas. */
  readonly patience: readonly [number, number];
  /** How far away it notices fruit, in radians. */
  readonly nose: number;
}

const TEMPERAMENTS: Record<CreatureSpecies, Temperament> = {
  bunny: { speed: 0.2, gait: 2.1, patience: [1.2, 3.2], nose: 1.2 },
  hedgehog: { speed: 0.085, gait: 3.2, patience: [2.2, 5], nose: 1.5 },
};

const ROLL_SECONDS = 2.1;
const FRIEND_REACH = 0.2;
const SOCIABLE: readonly CreatureMode[] = ["idle", "walk", "sniff"];

function enter(self: Creature, mode: CreatureMode, seconds: number): void {
  self.mode = mode;
  self.timer = seconds;
  self.target = null;
  self.goal = null;
}

function walkTo(self: Creature, target: Vec3, goal: number | null): void {
  enter(self, "walk", 14);
  self.target = target;
  self.goal = goal;
}

/** Steps forward; returns false when the shore is in the way. */
function step(self: Creature, distance: number): boolean {
  const next = travel(self.pos, self.heading, distance);
  if (!isLand(next.pos)) return false;
  self.pos = next.pos;
  self.heading = next.heading;
  return true;
}

function rest(self: Creature, world: World): void {
  const [min, max] = TEMPERAMENTS[self.species].patience;
  enter(self, "idle", world.between(min, max));
}

/** Picks the next thing to do: sleep, eat, visit, sniff, stroll or linger. */
function decide(self: Creature, world: World): void {
  if (world.night) {
    enter(self, "sleep", Infinity);
    world.emit({ type: "fell-asleep", id: self.id });
    return;
  }
  const fruit = world
    .near(self.pos, TEMPERAMENTS[self.species].nose, "fruit")
    .find((candidate) => !candidate.held && candidate.age > 0.8);
  if (fruit !== undefined) {
    walkTo(self, fruit.pos, fruit.id);
    return;
  }
  if (self.social <= 0 && world.random() < 0.3) {
    const friend = world
      .near(self.pos, 1.1, "creature")
      .find((other) => other !== self && SOCIABLE.includes(other.mode));
    if (friend !== undefined) {
      walkTo(self, friend.pos, friend.id);
      return;
    }
  }
  if (world.random() < 0.4) {
    const blooms = world
      .near(self.pos, 0.9, "flower")
      .filter(
        (flower) =>
          flower.growth >= BLOOM && angleBetween(flower.pos, self.pos) > 0.15,
      );
    const flower = blooms[Math.floor(world.random() * blooms.length)];
    if (flower !== undefined) {
      walkTo(self, flower.pos, flower.id);
      return;
    }
  }
  const stroll = world.findGround(self.pos, 0.2, 0.65);
  if (stroll !== null && world.random() < 0.75) walkTo(self, stroll, null);
  else rest(self, world);
}

function walk(self: Creature, dt: number, world: World): void {
  const { speed, gait } = TEMPERAMENTS[self.species];
  const goal = self.goal === null ? undefined : world.get(self.goal);
  const target = self.goal === null ? self.target : goal?.pos;
  if (target === null || target === undefined) {
    // Somebody else got there first.
    enter(self, "idle", 0.5);
    return;
  }
  const remaining = angleBetween(self.pos, target);
  if (remaining <= (goal === undefined ? 0.02 : 0.11)) {
    arrive(self, world);
    return;
  }
  self.heading = tangentTowards(self.pos, target);
  self.stride += dt * gait;
  const pace = goal?.kind === "fruit" ? speed * 1.5 : speed;
  if (!step(self, Math.min(remaining, pace * dt))) rest(self, world);
}

function arrive(self: Creature, world: World): void {
  const goal = self.goal === null ? undefined : world.get(self.goal);
  if (goal?.kind === "fruit" && !goal.held) {
    world.remove(goal.id);
    enter(self, "eat", 1.9);
    world.emit({ type: "ate", id: self.id, at: goal.pos });
    world.discover("snack");
    // The seed stays behind, so every snack leaves the garden a bit fuller.
    world.plantSprout(goal.pos);
  } else if (goal?.kind === "flower") {
    enter(self, "sniff", 1.6);
    world.emit({ type: "sniffed", id: self.id, flower: goal.id });
  } else {
    enter(self, "idle", world.between(0.6, 2));
  }
}

function roll(self: Creature, dt: number, world: World): void {
  const pace = 0.95 * Math.max(0.25, self.timer / ROLL_SECONDS);
  self.stride += dt * pace * 2.2;
  if (!step(self, pace * dt)) {
    self.heading = turn(self.heading, self.pos, Math.PI * 0.8);
    return;
  }
  for (const flower of world.near(self.pos, 0.09, "flower")) {
    world.emit({ type: "nudged", id: flower.id, strength: 0.35 });
  }
  const tree = world.near(self.pos, 0.1, "tree")[0];
  if (tree === undefined) return;
  const away = tangentTowards(tree.pos, self.pos);
  if (dot(away, self.heading) >= 0) return;
  self.heading = away;
  self.timer = Math.min(self.timer, 0.7);
  world.emit({ type: "bonked", id: self.id, tree: tree.id });
  world.discover("bonk");
  shake(tree, 1.6, world);
}

function swim(self: Creature, dt: number, world: World): void {
  self.target ??= world.nearestLand(self.pos);
  self.heading = tangentTowards(self.pos, self.target);
  self.stride += dt * 2.5;
  const next = travel(self.pos, self.heading, 0.16 * dt);
  self.pos = next.pos;
  self.heading = next.heading;
  const ashore = isLand(self.pos);
  if (!ashore && angleBetween(self.pos, self.target) > 0.02) return;
  if (!ashore) self.pos = self.target;
  enter(self, "idle", 1.6);
  world.emit({ type: "shook-dry", id: self.id });
}

function greetFriends(self: Creature, world: World): void {
  if (self.social > 0 || !SOCIABLE.includes(self.mode)) return;
  const friend = world
    .near(self.pos, FRIEND_REACH, "creature")
    .find(
      (other) =>
        other !== self && other.social <= 0 && SOCIABLE.includes(other.mode),
    );
  if (friend === undefined) return;
  self.heading = tangentTowards(self.pos, friend.pos);
  friend.heading = tangentTowards(friend.pos, self.pos);
  for (const one of [self, friend]) {
    enter(one, "greet", 2.2);
    one.social = 24;
  }
  world.emit({ type: "greeted", a: self.id, b: friend.id });
  world.discover("friends");
}

export const creatureBehavior: Behavior<Creature> = {
  tap(self, world) {
    if (self.mode === "swim" || self.mode === "held") {
      world.emit({ type: "nudged", id: self.id, strength: 0.6 });
      return;
    }
    if (self.mode === "sleep") world.emit({ type: "woke", id: self.id });
    if (self.species === "hedgehog") {
      self.heading = turn(self.heading, self.pos, world.between(-0.5, 0.5));
      enter(self, "roll", ROLL_SECONDS);
      world.emit({ type: "rolled", id: self.id });
      world.discover("roll");
    } else {
      enter(self, "idle", 1.1);
      world.emit({ type: "hopped", id: self.id });
    }
  },
  tick(self, dt, world) {
    self.social = Math.max(0, self.social - dt);
    if (self.mode === "held") return;
    if (self.mode === "swim") {
      swim(self, dt, world);
      return;
    }
    self.timer -= dt;
    if (self.mode === "walk") walk(self, dt, world);
    else if (self.mode === "roll") roll(self, dt, world);
    else if (self.mode === "sleep" && !world.night) {
      enter(self, "idle", world.between(0.4, 1.6));
      world.emit({ type: "woke", id: self.id });
    }
    if (self.timer <= 0) decide(self, world);
    greetFriends(self, world);
  },
  carry: {
    lift(self, world) {
      if (self.mode === "sleep") world.emit({ type: "woke", id: self.id });
      enter(self, "held", Infinity);
      world.emit({ type: "lifted", id: self.id });
    },
    drop(self, world) {
      if (isWater(self.pos)) {
        enter(self, "swim", Infinity);
        world.emit({ type: "splashed", id: self.id });
        world.discover("swim");
        return;
      }
      if (!isLand(self.pos)) self.pos = world.nearestLand(self.pos);
      enter(self, "idle", 0.9);
      // Being carried to someone counts as an introduction.
      self.social = 0;
      for (const other of world.near(self.pos, FRIEND_REACH, "creature")) {
        other.social = 0;
      }
      world.emit({ type: "landed", id: self.id });
    },
  },
};
