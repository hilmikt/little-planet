import { describe, expect, it } from "vitest";

import { fromLatLon, vec3, type Vec3 } from "../src/core/math/vec3.js";
import { CHANGES, describePlanet } from "../src/core/world/changes.js";
import { CATEGORIES, DISCOVERIES } from "../src/core/world/discoveries.js";
import type {
  CreatureSpecies,
  FlowerSpecies,
  KeepsakeSpecies,
} from "../src/core/world/entities.js";
import { createWorld } from "../src/core/world/new-world.js";
import { REACTIONS } from "../src/core/world/reactions.js";
import { Terrain } from "../src/core/world/terrain.js";
import {
  describeWish,
  GIFTS,
  isPossible,
  keyOf,
  WISHES,
} from "../src/core/world/wishes.js";
import { World } from "../src/core/world/world.js";
import { seeded } from "./seeded.js";

const MEADOW = fromLatLon(20, 8);
const POND = fromLatLon(29, -19);
const SEA = fromLatLon(-15, 33);
const NORTH = fromLatLon(80, 0);

const empty = (seed = 1): World => new World(seeded(seed));

function run(world: World, seconds: number): void {
  for (let t = 0; t < seconds; t += 1 / 30) world.tick(1 / 30);
}

const flower = (
  world: World,
  pos: Vec3,
  growth: number,
  species: FlowerSpecies = "daisy",
) => world.add({ kind: "flower", species, variant: "plain", pos, growth });

const cloud = (world: World, pos: Vec3) =>
  world.add({
    kind: "cloud",
    shape: 0,
    pos,
    fill: 1,
    rain: 0,
    shower: 0,
    snowing: false,
    held: false,
  });

function rainOn(world: World, pos: Vec3): void {
  world.tap(cloud(world, pos).id);
  run(world, 5);
}

function creature(world: World, species: CreatureSpecies, pos: Vec3) {
  world.welcome(species, pos);
  const one = world.all("creature").at(-1);
  if (one === undefined) throw new Error("Nobody came.");
  one.pos = pos;
  one.social = 0;
  return one;
}

const keepsake = (world: World, species: KeepsakeSpecies, pos: Vec3) =>
  world.add({ kind: "keepsake", species, pos, lit: false, held: false });

/** Picks something up and puts it down elsewhere, as the player would. */
function carry(world: World, id: number, to: Vec3): void {
  world.lift(id);
  world.carryTo(id, to);
  world.drop(id);
}

const pat = (world: World, at: Vec3): void => {
  for (let i = 0; i < 3; i += 1) world.touchGround(at);
};

describe("the tables", () => {
  it("use every id once", () => {
    for (const table of [DISCOVERIES, CHANGES, REACTIONS, WISHES]) {
      const ids = table.map(({ id }) => id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("describe every discovery fully, in a category that exists", () => {
    const categories = CATEGORIES.map(({ id }) => id);
    for (const { category, title, note, hint, on } of DISCOVERIES) {
      expect(categories).toContain(category);
      for (const text of [title, note, hint]) expect(text).not.toBe("");
      expect(on.length).toBeGreaterThan(0);
    }
  });
});

describe("discoveries", () => {
  it("are noted once, however often they happen", () => {
    const world = empty();
    const tulip = flower(world, MEADOW, 2, "tulip");
    for (let i = 0; i < 5; i += 1) world.tap(tulip.id);
    world.discover("tulip");
    const noted = world
      .drainEvents()
      .filter((event) => event.type === "discovered");
    expect(noted).toHaveLength(1);
    expect([...world.discoveries]).toEqual(["tulip"]);
  });
});

describe("combinations", () => {
  it("rain on the pond brings lilies, not daisies", () => {
    const world = empty();
    rainOn(world, POND);
    const flowers = world.all("flower");
    expect(flowers.length).toBeGreaterThan(0);
    for (const { species, pos } of flowers) {
      expect(species).toBe("lily");
      expect(world.terrain.isPond(pos)).toBe(true);
    }
  });

  it("a rainbow colours one open flower, and colours it once", () => {
    const world = empty();
    const below = flower(world, MEADOW, 2);
    rainOn(world, MEADOW);
    expect(below.variant).toBe("rainbow");
    expect(world.discoveries).toContain("rainbow-petals");
  });

  it("glory reached at night is moonlit", () => {
    const world = empty();
    world.night = true;
    const below = flower(world, MEADOW, 2.5);
    rainOn(world, MEADOW);
    expect(below.variant).toBe("moonlit");
  });

  it("clouds at the top snow, and the snow stays and frosts flowers", () => {
    const world = empty();
    for (let i = 0; i < 2; i += 1) rainOn(world, NORTH);
    expect(world.frost).toBeGreaterThan(0.6);
    expect(world.discoveries).toContain("snow");
    const cold = flower(world, NORTH, 2);
    rainOn(world, NORTH);
    expect(cold.variant).toBe("frosted");
    const before = world.frost;
    run(world, 30);
    expect(world.frost).toBe(before);
  });

  it("two clouds raining side by side thunder, one alone does not", () => {
    const world = empty();
    world.tap(cloud(world, MEADOW).id);
    expect(world.discoveries).not.toContain("storm");
    world.tap(cloud(world, fromLatLon(22, 14)).id);
    expect(world.discoveries).toContain("storm");
  });

  it("a hedgehog that rolls near a boulder finds the crystal in it", () => {
    const world = empty();
    world.add({ kind: "boulder", pos: fromLatLon(20, 26) });
    const hedgehog = creature(world, "hedgehog", MEADOW);
    world.tap(hedgehog.id);
    run(world, 2);
    expect(world.all("boulder")).toHaveLength(0);
    expect(world.keepsakes("crystal")).toHaveLength(1);
  });

  it("a star means something different wherever it is put", () => {
    const world = empty();
    carry(world, keepsake(world, "star", MEADOW).id, fromLatLon(20, 20));
    expect(world.all("flower").map(({ species }) => species)).toEqual([
      "starflower",
    ]);
    carry(world, keepsake(world, "star", MEADOW).id, SEA);
    expect(world.changes).toContain("sea-light");
    world.frost = 1;
    carry(world, keepsake(world, "star", MEADOW).id, NORTH);
    expect(world.changes).toContain("aurora");
    expect(world.keepsakes("star")).toHaveLength(0);
  });

  it("bunnies only start a family once the meadow has woken", () => {
    const world = empty();
    const meet = (): void => {
      for (const { id } of world.all("creature")) world.remove(id);
      creature(world, "bunny", MEADOW);
      creature(world, "bunny", fromLatLon(20, 12));
      run(world, 0.2);
    };
    meet();
    expect(world.has("kit")).toBe(false);
    world.changes.add("meadow");
    meet();
    expect(world.has("kit")).toBe(true);
  });

  it("the whale eats fruit and answers a shell", () => {
    const world = createWorld(seeded(2));
    const whale = world.all("whale")[0];
    const fruit = world.add({
      kind: "fruit",
      species: "round",
      pos: MEADOW,
      age: 0,
      held: false,
    });
    carry(world, fruit.id, whale?.pos ?? SEA);
    expect(world.get(fruit.id)).toBeUndefined();
    expect(world.discoveries).toContain("whale-snack");
    world.tap(keepsake(world, "shell", fromLatLon(8, 20)).id);
    run(world, 24);
    expect(world.discoveries).toContain("whale-call");
  });

  it("patting finds a shell on the beach and a snowman in the snow", () => {
    const world = empty();
    world.frost = 1;
    let lat = 20;
    while (!world.terrain.isBeach(fromLatLon(lat, 0))) lat -= 0.5;
    pat(world, fromLatLon(lat, 0));
    expect(world.keepsakes("shell")).toHaveLength(1);
    pat(world, NORTH);
    pat(world, NORTH);
    expect(world.keepsakes("snowman")).toHaveLength(1);
  });

  it("things dropped in the water come back to land", () => {
    const world = empty();
    const shell = keepsake(world, "shell", MEADOW);
    carry(world, shell.id, SEA);
    expect(world.terrain.isLand(shell.pos)).toBe(true);
  });
});

describe("how the planet changes", () => {
  it("wakes the meadow when six flowers are open, for good", () => {
    const world = empty();
    const flowers = [0, 1, 2, 3, 4, 5].map((i) =>
      flower(world, fromLatLon(20, i * 9), i === 5 ? 1 : 2),
    );
    run(world, 2);
    expect(world.changes.size).toBe(0);
    world.tap(flowers[5]?.id ?? 0);
    run(world, 2);
    expect(world.changes).toContain("meadow");
    expect(world.has("bunny")).toBe(true);
    for (const { id } of flowers) world.remove(id);
    run(world, 8);
    expect(world.changes).toContain("meadow");
    expect(
      world.all("creature").filter(({ species }) => species === "bunny"),
    ).toHaveLength(1);
  });

  it("brings a frog for lilies, birds for an old tree, a fox for snow", () => {
    const world = empty();
    for (const lon of [-21, -19, -17]) {
      flower(world, fromLatLon(29, lon), 2, "lily");
    }
    world.add({
      kind: "tree",
      species: "round",
      pos: fromLatLon(30, 38),
      growth: 3,
      fruit: 0,
      sap: 0,
    });
    world.frost = 1;
    // One change at a time, a few seconds apart.
    run(world, 2);
    expect(world.changes.size).toBe(1);
    run(world, 16);
    expect([...world.changes]).toEqual(["pond", "old-tree", "winter"]);
    expect(world.has("frog") && world.has("fox")).toBe(true);
    expect(world.all("bird")).toHaveLength(2);
  });

  it("lets a tree grow old with rain, but not by waiting", () => {
    const world = empty();
    const tree = world.add({
      kind: "tree",
      species: "round",
      pos: MEADOW,
      growth: 2,
      fruit: 0,
      sap: 0,
    });
    run(world, 120);
    expect(tree.growth).toBe(2);
    for (let i = 0; i < 4; i += 1) rainOn(world, MEADOW);
    expect(tree.growth).toBe(3);
    expect(world.discoveries).toContain("old-tree");
  });

  it("has a name for every stage", () => {
    const names = new Set(
      Array.from({ length: CHANGES.length + 1 }, (_, i) => describePlanet(i)),
    );
    expect(names.size).toBe(5);
  });
});

describe("wishes", () => {
  it("come in three different kinds and suit the planet", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const world = createWorld(seeded(seed));
      world.wishes.refresh(world);
      const { active } = world.wishes;
      expect(active).toHaveLength(3);
      const categories = active.map(
        (wish) => WISHES.find(({ id }) => id === wish.template)?.category,
      );
      expect(new Set(categories).size).toBe(3);
      for (const wish of active) {
        expect(isPossible(wish, world)).toBe(true);
        expect(describeWish(wish, world).text).not.toBe("");
      }
    }
  });

  it("never ask for animals or things that are not there", () => {
    const world = createWorld(seeded(1));
    const keys = WISHES.flatMap((template) =>
      template
        .variants(world)
        .map((variant) => keyOf({ template: template.id, variant })),
    ).join(" ");
    for (const missing of ["frog", "fox", "windmill", "bird", "snowman"]) {
      expect(keys).not.toContain(missing);
    }
    world.welcome("frog", POND);
    const introduce = WISHES.find(({ id }) => id === "introduce");
    expect(introduce?.variants(world)).toContain("bunny+frog");
  });

  it("are granted once, reward the player, and do not come back", () => {
    const world = createWorld(seeded(5));
    world.wishes.active = [{ template: "rainbow", variant: "", count: 0 }];
    world.raiseRainbow(MEADOW);
    expect([...world.wishes.granted]).toEqual(["rainbow:"]);
    expect(world.drainEvents().map(({ type }) => type)).toContain(
      "wish-granted",
    );
    for (let i = 0; i < 60; i += 1) {
      world.wishes.suggestOthers(world);
      expect(world.wishes.active.map(keyOf)).not.toContain("rainbow:");
    }
  });

  it("count progress towards more than one", () => {
    const world = createWorld(seeded(5));
    const wish = { template: "unearth", variant: "", count: 0 };
    world.wishes.active = [wish];
    pat(world, fromLatLon(20, 25));
    expect(describeWish(wish, world)).toMatchObject({ have: 1, need: 2 });
    pat(world, fromLatLon(12, 30));
    expect(world.wishes.granted).toContain("unearth:");
  });

  it("offers others on request instead of the same ones again", () => {
    const world = createWorld(seeded(9));
    world.wishes.refresh(world);
    const before = world.wishes.active.map(keyOf);
    world.wishes.suggestOthers(world);
    const after = world.wishes.active.map(keyOf);
    expect(after).toHaveLength(3);
    for (const key of after) expect(before).not.toContain(key);
  });

  it("drops a wish that can no longer come true", () => {
    const world = createWorld(seeded(5));
    world.wishes.active = [
      { template: "bloom", variant: "lily", count: 0 },
      { template: "nonsense", variant: "", count: 0 },
    ];
    for (const { id, species } of world.all("flower")) {
      if (species === "lily") world.remove(id);
    }
    world.wishes.refresh(world);
    const keys = world.wishes.active.map(keyOf);
    expect(keys).not.toContain("bloom:lily");
    expect(keys).not.toContain("nonsense:");
  });

  it("leaves the player in peace when there is nothing left to wish for", () => {
    const world = createWorld(seeded(5));
    for (const template of WISHES) {
      for (const variant of template.variants(world)) {
        world.wishes.granted.add(keyOf({ template: template.id, variant }));
      }
    }
    world.wishes.refresh(world);
    expect(world.wishes.active).toEqual([]);
    run(world, 1);
  });

  it("bring a keepsake at set moments", () => {
    const world = createWorld(seeded(5));
    for (const { after, species } of GIFTS) {
      while (world.wishes.granted.size < after) {
        const key = `test${world.wishes.granted.size}`;
        if (world.wishes.granted.size === after - 1) {
          world.wishes.active = [
            { template: "arrange", variant: species, count: 0 },
            { template: "change", variant: "ring", count: 0 },
          ];
          world.emit({ type: "changed", change: "ring" });
          world.wishes.granted.delete("change:ring");
          world.wishes.granted.add(key);
        } else world.wishes.granted.add(key);
      }
      expect(world.keepsakes(species)).toHaveLength(1);
      expect(world.discoveries).toContain(species);
    }
  });
});

describe("other planets", () => {
  it.each([1, 2, 7, 42, 4711, 99_999])(
    "number %i has everything a planet needs",
    (shape) => {
      const world = createWorld(seeded(shape), shape);
      const { terrain } = world;
      expect(world.all("whale")).toHaveLength(1);
      expect(world.all("tree").length).toBeGreaterThanOrEqual(5);
      expect(world.all("flower").length).toBeGreaterThanOrEqual(10);
      expect(
        world.all("flower").some(({ species }) => species === "lily"),
      ).toBe(true);
      for (const kind of ["tree", "creature", "boulder"] as const) {
        for (const { pos } of world.all(kind)) {
          expect(terrain.isLand(pos)).toBe(true);
        }
      }
      run(world, 60);
      expect(world.all("creature").length).toBeGreaterThanOrEqual(2);
    },
  );

  it("have coastlines of their own, the same on every visit", () => {
    const points = Array.from({ length: 300 }, (_, i) =>
      fromLatLon(60 - (i % 20) * 5, i * 23),
    );
    const coast = (shape: number): string => {
      const terrain = new Terrain(shape);
      return points.map((p) => (terrain.isLand(p) ? "#" : ".")).join("");
    };
    expect(coast(3)).toBe(coast(3));
    expect(new Set([0, 1, 2, 3, 4, 5].map(coast)).size).toBe(6);
  });
});

/** Plays at random, but the way a person would: touching and carrying. */
it("everything in the journal and every change can be reached by playing", () => {
  const found = new Set<string>();
  const changed = new Set<string>();
  const places = [SEA, POND, NORTH, MEADOW, fromLatLon(70, 180)];
  for (let seed = 1; seed <= 3; seed += 1) {
    const random = seeded(seed * 17);
    const world = createWorld(random);
    const any = <T>(from: readonly T[]): T | undefined =>
      from[Math.floor(random() * from.length)];
    for (let i = 0; i < 1500; i += 1) {
      const all = [...world.values()];
      const one = any(all);
      if (one === undefined) continue;
      world.focus = one.pos;
      const roll = random();
      if (roll < 0.45) world.tap(one.id);
      else if (roll < 0.75) {
        const place = random() < 0.5 ? any(places) : any(all)?.pos;
        world.lift(one.id);
        if (one.kind !== "tree" && one.kind !== "flower") {
          if (one.kind !== "boulder" && one.kind !== "mushroom") {
            if (one.kind !== "whale") world.carryTo(one.id, place ?? one.pos);
          }
        }
        world.drop(one.id);
        world.tap(one.id);
      } else if (roll < 0.9) {
        const { x, y, z } = one.pos;
        pat(world, vec3(x, y, z));
      } else if (roll < 0.94) world.toggleNight();
      else if (roll < 0.97) world.touchMoon();
      else pat(world, fromLatLon(-5 + random() * 15, random() * 360));
      for (let n = 0; n < 12; n += 1) world.tick(0.1);
    }
    for (const id of world.discoveries) found.add(id);
    for (const id of world.changes) changed.add(id);
  }
  const missing = DISCOVERIES.filter(({ id }) => !found.has(id));
  expect(missing.map(({ id }) => id)).toEqual([]);
  expect(changed.size).toBe(CHANGES.length);
}, 60_000);

it("a full meadow still has room for a flower it does not have yet", () => {
  const world = empty();
  for (let i = 0; i < 24; i += 1) flower(world, fromLatLon(20, i * 15), 1);
  expect(world.plantSprout(fromLatLon(28, 8), "pat", "daisy")).toBe(false);
  pat(world, fromLatLon(28, 8));
  expect(world.all("flower")).toHaveLength(25);
  expect(world.all("flower").at(-1)?.species).not.toBe("daisy");
});
