import { describe, expect, it } from "vitest";

import { fromLatLon, type Vec3 } from "../src/core/math/vec3.js";
import type { EntityKind, EntityOf } from "../src/core/world/entities.js";
import type { WorldEvent } from "../src/core/world/events.js";
import { createWorld } from "../src/core/world/new-world.js";
import { isDeepWater, isLand, isWater } from "../src/core/world/terrain.js";
import { LIMITS, World } from "../src/core/world/world.js";
import { seeded } from "./seeded.js";

const STEP = 1 / 60;

function run(world: World, seconds: number, until?: () => boolean): void {
  for (let t = 0; t < seconds; t += STEP) {
    world.tick(STEP);
    if (until?.() === true) return;
  }
}

function first<K extends EntityKind>(world: World, kind: K): EntityOf<K> {
  const found = world.all(kind)[0];
  if (found === undefined) throw new Error(`No ${kind} in this world.`);
  return found;
}

const types = (events: readonly WorldEvent[]): string[] =>
  events.map(({ type }) => type);

/** A spot of open meadow, and one out at sea. */
const MEADOW = fromLatLon(20, 8);
const SEA = fromLatLon(-15, 33);

const addFlower = (world: World, pos: Vec3, growth: number) =>
  world.add({ kind: "flower", species: "daisy", pos, growth });
const addTree = (world: World, pos: Vec3, fruit: number) =>
  world.add({ kind: "tree", species: "round", pos, growth: 2, fruit, sap: 0 });
const addCloud = (world: World, pos: Vec3, fill = 1) =>
  world.add({
    kind: "cloud",
    shape: 0,
    pos,
    fill,
    rain: 0,
    shower: 0,
    held: false,
  });
const addCreature = (
  world: World,
  species: "bunny" | "hedgehog",
  pos: Vec3,
  heading = fromLatLon(90, 0),
) =>
  world.add({
    kind: "creature",
    species,
    pos,
    heading,
    mode: "idle",
    timer: 0.1,
    target: null,
    goal: null,
    stride: 0,
    social: 99,
  });

describe("the starting planet", () => {
  it("puts everything where it can live", () => {
    const world = createWorld(seeded(1));
    for (const kind of ["flower", "tree", "creature"] as const) {
      for (const { pos } of world.all(kind)) expect(isLand(pos)).toBe(true);
    }
    expect(isDeepWater(first(world, "whale").pos)).toBe(true);
    expect(isLand(MEADOW)).toBe(true);
    expect(isWater(SEA)).toBe(true);
  });

  it.each([1, 2, 3])(
    "stays healthy through ten minutes of neglect (seed %i)",
    (seed) => {
      const world = createWorld(seeded(seed));
      for (let t = 0; t < 600; t += 1 / 10) world.tick(1 / 10);
      for (const { pos } of world.values()) {
        expect(Math.hypot(pos.x, pos.y, pos.z)).toBeCloseTo(1, 5);
      }
      expect(world.all("creature")).toHaveLength(3);
      for (const { pos } of world.all("creature")) {
        expect(isLand(pos)).toBe(true);
      }
      expect(isDeepWater(first(world, "whale").pos)).toBe(true);
      expect(world.all("flower").length).toBeLessThanOrEqual(LIMITS.flowers);
      expect(world.all("tree").length).toBeLessThanOrEqual(LIMITS.trees);
    },
  );
});

describe("flowers", () => {
  it("grow one stage per tap until they bloom, then sing", () => {
    const world = new World(seeded(1));
    const flower = addFlower(world, MEADOW, 0);
    world.tap(flower.id);
    expect(flower.growth).toBe(1);
    world.tap(flower.id);
    expect(flower.growth).toBe(2);
    expect(world.discoveries).toContain("bloom");
    world.drainEvents();
    world.tap(flower.id);
    expect(flower.growth).toBe(2);
    expect(types(world.drainEvents())).toEqual(["chimed"]);
  });

  it("pass the song on to blooms nearby, nearest first", () => {
    const world = new World(seeded(1));
    const lead = addFlower(world, MEADOW, 2);
    const far = addFlower(world, fromLatLon(20, 33), 2);
    const close = addFlower(world, fromLatLon(20, 16), 2);
    addFlower(world, fromLatLon(22, 12), 0);
    world.tap(lead.id);
    const singers = world
      .drainEvents()
      .flatMap((event) => (event.type === "chimed" ? [event.id] : []));
    expect(singers).toEqual([lead.id, close.id, far.id]);
    expect(world.discoveries).toContain("choir");
  });

  it("appear where the grass is patted three times, but not at sea", () => {
    const world = new World(seeded(1));
    for (let i = 0; i < 3; i += 1) world.touchGround(MEADOW);
    expect(world.all("flower")).toHaveLength(1);
    for (let i = 0; i < 6; i += 1) world.touchGround(SEA);
    expect(world.all("flower")).toHaveLength(1);
  });
});

describe("clouds", () => {
  it("rain when tapped and water what is underneath", () => {
    const world = new World(seeded(1));
    const under = addFlower(world, MEADOW, 2);
    const elsewhere = addFlower(world, fromLatLon(20, 120), 2);
    const cloud = addCloud(world, MEADOW);
    world.tap(cloud.id);
    run(world, 6);
    expect(under.growth).toBeGreaterThan(2.5);
    expect(elsewhere.growth).toBe(2);
    expect(cloud.fill).toBeLessThan(1);
  });

  it("leave a rainbow after a long shower, only by day", () => {
    for (const night of [false, true]) {
      const world = new World(seeded(1));
      world.night = night;
      world.tap(addCloud(world, MEADOW).id);
      run(world, 6);
      expect(types(world.drainEvents()).includes("rainbow")).toBe(!night);
    }
  });

  it("run dry, and fill up again over the sea", () => {
    const world = new World(seeded(1));
    const cloud = addCloud(world, MEADOW, 0);
    world.tap(cloud.id);
    expect(types(world.drainEvents())).toContain("cloud-empty");
    expect(cloud.rain).toBe(0);
    world.lift(cloud.id);
    world.carryTo(cloud.id, SEA);
    run(world, 5);
    expect(cloud.fill).toBeGreaterThan(0.9);
    expect(world.discoveries).toContain("refill");
  });
});

describe("trees and fruit", () => {
  it("drop fruit that a creature finds, eats and replants", () => {
    const world = new World(seeded(4));
    const tree = addTree(world, MEADOW, 2);
    addCreature(world, "bunny", fromLatLon(20, 30));
    world.tap(tree.id);
    expect(tree.fruit).toBe(1);
    expect(world.all("fruit")).toHaveLength(1);
    run(world, 30, () => world.all("fruit").length === 0);
    expect(world.discoveries).toContain("snack");
    expect(world.all("flower")).toHaveLength(1);
  });

  it("turn forgotten fruit into a sapling", () => {
    const world = new World(seeded(1));
    world.add({
      kind: "fruit",
      species: "pine",
      pos: MEADOW,
      age: 0,
      held: false,
    });
    run(world, 80);
    expect(world.all("fruit")).toHaveLength(0);
    expect(first(world, "tree").species).toBe("pine");
  });
});

describe("creatures", () => {
  it("hedgehogs roll into trees and shake the fruit loose", () => {
    const world = new World(seeded(1));
    const tree = addTree(world, fromLatLon(34, 8), 2);
    const hedgehog = addCreature(world, "hedgehog", MEADOW);
    world.tap(hedgehog.id);
    expect(hedgehog.mode).toBe("roll");
    // Straight at the tree, whichever way it happened to turn.
    hedgehog.heading = {
      x: tree.pos.x - hedgehog.pos.x,
      y: tree.pos.y - hedgehog.pos.y,
      z: tree.pos.z - hedgehog.pos.z,
    };
    run(world, 2);
    expect(world.discoveries).toContain("bonk");
    expect(tree.fruit).toBe(1);
  });

  it("swim back to land after being dropped in the sea", () => {
    const world = new World(seeded(1));
    const bunny = addCreature(world, "bunny", MEADOW);
    world.lift(bunny.id);
    world.carryTo(bunny.id, SEA);
    world.drop(bunny.id);
    expect(bunny.mode).toBe("swim");
    run(world, 30, () => bunny.mode !== "swim");
    expect(isLand(bunny.pos)).toBe(true);
  });

  it("greet a friend they are carried to", () => {
    const world = new World(seeded(1));
    const one = addCreature(world, "bunny", MEADOW);
    addCreature(world, "hedgehog", fromLatLon(20, 60));
    world.lift(one.id);
    world.carryTo(one.id, fromLatLon(20, 53));
    world.drop(one.id);
    run(world, 0.5);
    expect(world.discoveries).toContain("friends");
  });

  it("sleep at night and get up in the morning", () => {
    const world = new World(seeded(1));
    const bunny = addCreature(world, "bunny", MEADOW);
    world.toggleNight();
    run(world, 20);
    expect(bunny.mode).toBe("sleep");
    world.toggleNight();
    run(world, 0.1);
    expect(bunny.mode).not.toBe("sleep");
  });
});

it("every small wonder can be found by playing", () => {
  const found = new Set<string>();
  for (let seed = 1; seed <= 4; seed += 1) {
    const random = seeded(seed * 17);
    const world = createWorld(random);
    for (let i = 0; i < 250; i += 1) {
      const all = [...world.values()];
      const one = all[Math.floor(random() * all.length)];
      if (one === undefined) continue;
      const roll = random();
      if (roll < 0.6) world.tap(one.id);
      else if (roll < 0.8 && one.kind !== "tree" && one.kind !== "flower") {
        world.lift(one.id);
        if (one.kind === "cloud" || one.kind === "creature") {
          const other = all[Math.floor(random() * all.length)];
          world.carryTo(one.id, random() < 0.5 ? SEA : (other ?? one).pos);
        }
        world.drop(one.id);
      } else if (roll < 0.97)
        for (let n = 0; n < 3; n += 1) world.touchGround(MEADOW);
      else world.toggleNight();
      for (let n = 0; n < 15; n += 1) world.tick(0.1);
    }
    for (const id of world.discoveries) found.add(id);
  }
  expect(found.size).toBe(18);
});
