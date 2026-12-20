import {
  angleBetween,
  dot,
  tangentTowards,
  travel,
  turn,
  type Vec3,
} from "../../math/vec3.js";
import { isSnowy } from "../biomes.js";
import type {
  Creature,
  CreatureMode,
  CreatureSpecies,
  Entity,
} from "../entities.js";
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
  /** How far away it notices fruit, in radians; 0 does not care for it. */
  readonly nose: number;
  /** Crosses still water as easily as land. */
  readonly amphibious?: boolean;
  /** Somewhere it would rather be than where it is, if it knows of any. */
  readonly haunt?: (self: Creature, world: World) => Entity | Vec3 | null;
}

const TEMPERAMENTS: Record<CreatureSpecies, Temperament> = {
  bunny: { speed: 0.2, gait: 2.1, patience: [1.2, 3.2], nose: 1.2 },
  hedgehog: { speed: 0.085, gait: 3.2, patience: [2.2, 5], nose: 1.5 },
  frog: {
    speed: 0.26,
    gait: 1.5,
    patience: [2.5, 6],
    nose: 0,
    amphibious: true,
    haunt: (self, world) => {
      const lilies = world
        .near(self.pos, 1.3, "flower")
        .filter(
          ({ species, pos }) =>
            species === "lily" && angleBetween(pos, self.pos) > 0.05,
        );
      return lilies[Math.floor(world.random() * lilies.length)] ?? null;
    },
  },
  fox: {
    speed: 0.17,
    gait: 2.6,
    patience: [1.6, 4],
    nose: 0.9,
    haunt: (self, world) => {
      // Back to the snow when it has strayed, otherwise anywhere will do.
      if (isSnowy(world, self.pos)) return null;
      const north = { x: self.pos.x * 0.3, y: 1, z: self.pos.z * 0.3 };
      return travel(self.pos, tangentTowards(self.pos, north), 0.3).pos;
    },
  },
  kit: {
    speed: 0.23,
    gait: 2.9,
    patience: [0.5, 1.6],
    nose: 0.6,
    haunt: (self, world) =>
      // Never far from a grown-up.
      world
        .near(self.pos, Math.PI, "creature")
        .find(
          ({ species, pos }) =>
            species === "bunny" && angleBetween(pos, self.pos) > 0.22,
        ) ?? null,
  },
};

const ROLL_SECONDS = 2.1;
const POUNCE_SECONDS = 0.85;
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

const isAmphibious = ({ species }: Creature): boolean =>
  TEMPERAMENTS[species].amphibious === true;

function canStand(self: Creature, pos: Vec3, world: World): boolean {
  return (
    world.terrain.isLand(pos) || (isAmphibious(self) && !isSea(pos, world))
  );
}

const isSea = (pos: Vec3, { terrain }: World): boolean =>
  terrain.isWater(pos) && !terrain.isPond(pos);

/** Steps forward; returns false when the shore is in the way. */
function step(self: Creature, distance: number, world: World): boolean {
  const next = travel(self.pos, self.heading, distance);
  if (!canStand(self, next.pos, world)) return false;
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
  const { nose, haunt } = TEMPERAMENTS[self.species];
  const fruit = world
    .near(self.pos, nose, "fruit")
    .find((candidate) => !candidate.held && candidate.age > 0.8);
  if (fruit !== undefined) {
    walkTo(self, fruit.pos, fruit.id);
    return;
  }
  if (haunt !== undefined && world.random() < 0.65) {
    const place = haunt(self, world);
    if (place !== null) {
      if ("kind" in place) walkTo(self, place.pos, place.id);
      else walkTo(self, place, null);
      return;
    }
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
        ({ growth, species, pos }) =>
          growth >= BLOOM &&
          species !== "lily" &&
          angleBetween(pos, self.pos) > 0.15,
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
  // Frogs sit down on a lily; everyone else stops politely beside things.
  const onTop =
    goal === undefined || (goal.kind === "flower" && goal.species === "lily");
  if (remaining <= (onTop ? 0.02 : 0.11)) {
    arrive(self, world);
    return;
  }
  self.heading = tangentTowards(self.pos, target);
  self.stride += dt * gait;
  const pace = goal?.kind === "fruit" ? speed * 1.5 : speed;
  if (!step(self, Math.min(remaining, pace * dt), world)) rest(self, world);
}

function arrive(self: Creature, world: World): void {
  const goal = self.goal === null ? undefined : world.get(self.goal);
  if (goal?.kind === "fruit" && !goal.held) {
    world.remove(goal.id);
    enter(self, "eat", 1.9);
    world.emit({ type: "ate", id: self.id, at: goal.pos });
    // The seed stays behind, so every snack leaves the garden a bit fuller.
    world.plantSprout(goal.pos, "seed");
  } else if (goal?.kind === "flower" && goal.species === "lily") {
    rest(self, world);
    world.emit({ type: "perched", id: self.id, on: goal.id });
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
  if (!step(self, pace * dt, world)) {
    self.heading = turn(self.heading, self.pos, Math.PI * 0.8);
    return;
  }
  for (const flower of world.near(self.pos, 0.09, "flower")) {
    world.emit({ type: "nudged", id: flower.id, strength: 0.35 });
  }
  const tree = world.near(self.pos, 0.1, "tree")[0];
  if (tree !== undefined && reboundFrom(self, tree.pos)) {
    world.emit({ type: "bonked", id: self.id, tree: tree.id });
    shake(tree, 1.6, world);
    return;
  }
  const boulder = world.near(self.pos, 0.12, "boulder")[0];
  if (boulder !== undefined && reboundFrom(self, boulder.pos)) {
    world.emit({ type: "cracked", id: self.id, boulder: boulder.id });
  }
}

/** Bounces off something standing in the way, if it is in the way. */
function reboundFrom(self: Creature, obstacle: Vec3): boolean {
  const away = tangentTowards(obstacle, self.pos);
  if (dot(away, self.heading) >= 0) return false;
  self.heading = away;
  self.timer = Math.min(self.timer, 0.7);
  return true;
}

function startRolling(self: Creature, world: World): void {
  // A boulder close by is simply too tempting.
  const boulder = world.near(self.pos, 0.55, "boulder")[0];
  self.heading =
    boulder === undefined
      ? turn(self.heading, self.pos, world.between(-0.5, 0.5))
      : tangentTowards(self.pos, boulder.pos);
  enter(self, "roll", ROLL_SECONDS);
  world.emit({ type: "rolled", id: self.id });
}

function swim(self: Creature, dt: number, world: World): void {
  self.target ??= world.nearestLand(self.pos);
  self.heading = tangentTowards(self.pos, self.target);
  self.stride += dt * 2.5;
  const next = travel(self.pos, self.heading, 0.16 * dt);
  self.pos = next.pos;
  self.heading = next.heading;
  const ashore = world.terrain.isLand(self.pos);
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
}

export const creatureBehavior: Behavior<Creature> = {
  tap(self, world) {
    if (self.mode === "swim" || self.mode === "held") {
      world.emit({ type: "nudged", id: self.id, strength: 0.6 });
      return;
    }
    if (self.mode === "sleep") world.emit({ type: "woke", id: self.id });
    if (self.species === "hedgehog") {
      startRolling(self, world);
    } else if (self.species === "fox") {
      if (self.mode === "pounce") return;
      enter(self, "pounce", POUNCE_SECONDS);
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
    else if (self.mode === "pounce") {
      step(self, 0.2 * dt, world);
      if (self.timer <= 0) {
        enter(self, "sniff", 1.4);
        world.emit({ type: "pounced", id: self.id, at: self.pos });
      }
    } else if (self.mode === "sleep" && !world.night) {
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
      const { terrain } = world;
      if (terrain.isWater(self.pos)) {
        enter(self, "swim", Infinity);
        world.emit({ type: "splashed", id: self.id });
        return;
      }
      if (!terrain.isLand(self.pos)) self.pos = world.nearestLand(self.pos);
      enter(self, "idle", 0.9);
      // Being carried to someone counts as an introduction.
      self.social = 0;
      for (const other of world.near(self.pos, FRIEND_REACH, "creature")) {
        other.social = 0;
      }
      world.emit({ type: "landed", id: self.id, water: false });
    },
  },
};
