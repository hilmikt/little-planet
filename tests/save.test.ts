import { describe, expect, it, vi } from "vitest";

import { fromLatLon } from "../src/core/math/vec3.js";
import { climateOf } from "../src/core/world/climates.js";
import { createWorld } from "../src/core/world/new-world.js";
import { restorePlanet, savePlanet } from "../src/core/world/save.js";
import {
  DEFAULT_PREFERENCES,
  loadGame,
  nextPlanet,
  saveGame,
  savePreferences,
} from "../src/game/save-game.js";
import { MemoryStorage } from "../src/services/storage/memory-storage.js";
import { seeded } from "./seeded.js";

const VIEW = { yaw: 1.2, pitch: 0.6 };

function played() {
  const world = createWorld(seeded(3));
  world.toggleNight();
  for (const { id } of world.all("flower")) world.tap(id);
  world.frost = 0.7;
  world.change("winter");
  for (let i = 0; i < 40; i += 1) world.tick(0.1);
  return world;
}

/** What storage hands back: the same data, through JSON. */
const stored = (change: (save: Record<string, unknown>) => void = () => {}) => {
  const save = JSON.parse(JSON.stringify(savePlanet(played(), VIEW))) as Record<
    string,
    unknown
  >;
  change(save);
  return save;
};

describe("saved planets", () => {
  it("come back as they were", () => {
    const before = played();
    const restored = restorePlanet(stored());
    expect(restored?.view).toEqual(VIEW);
    expect(restored?.world.night).toBe(true);
    expect(restored?.world.discoveries).toEqual(before.discoveries);
    expect(
      restored?.world
        .all("flower")
        .map(({ species, growth }) => [species, growth]),
    ).toEqual(
      before.all("flower").map(({ species, growth }) => [species, growth]),
    );
  });

  it("keep everything the planet and the player have achieved", () => {
    const world = createWorld(seeded(4), 77);
    world.frost = 1;
    world.change("sea-light");
    world.leave("lantern", fromLatLon(20, 0)).lit = true;
    world.welcome("fox", world.northernSpot());
    world.welcomeBird(1);
    const flower = world.all("flower")[0];
    if (flower !== undefined) flower.variant = "rainbow";
    world.wishes.refresh(world);
    world.wishes.granted.add("rainbow:");
    const copy = JSON.parse(JSON.stringify(savePlanet(world, VIEW))) as unknown;
    const back = restorePlanet(copy, seeded(4))?.world;
    expect(back?.terrain.shape).toBe(77);
    expect(back?.frost).toBe(1);
    expect([...(back?.changes ?? [])]).toEqual(["sea-light"]);
    expect(back?.all("flower")[0]?.variant).toBe("rainbow");
    expect(back?.keepsakes("lantern")[0]?.lit).toBe(true);
    expect(back?.has("fox")).toBe(true);
    expect(back?.all("bird")).toHaveLength(1);
    expect(back?.wishes.active).toEqual(world.wishes.active);
    expect([...(back?.wishes.granted ?? [])]).toEqual(["rainbow:"]);
  });

  it.each([
    ["nothing", null],
    ["text", "hello"],
    ["a list", []],
    ["another version", { ...stored(), version: 2 }],
    ["a version from the future", { ...stored(), version: 99 }],
    ["no entities", { ...stored(), entities: [] }],
    ["far too many entities", { ...stored(), entities: Array(5000).fill({}) }],
  ])("are refused when they contain %s", (_label, data) => {
    expect(restorePlanet(data)).toBeNull();
  });

  it("lose only the parts that are damaged", () => {
    const restored = restorePlanet(
      stored((save) => {
        const entities = save.entities as Record<string, unknown>[];
        const total = entities.length;
        entities[0] = { kind: "dragon" };
        entities[1] = { ...entities[1], pos: { x: null, y: "up", z: 0 } };
        entities[2] = { ...entities[2], growth: 1e9 };
        entities.push(null as never);
        save.discoveries = ["tulip", "cheating", 7];
        save.view = { yaw: "left" };
        save.total = total;
      }),
    );
    expect(restored?.world.all("flower")).toHaveLength(12);
    expect(restored?.world.all("tree")).toHaveLength(4);
    expect(restored?.world.all("tree")[0]?.growth).toBe(3);
    expect([...(restored?.world.discoveries ?? [])]).toEqual(["tulip"]);
    expect(restored?.view).toEqual({ yaw: 0, pitch: 0.4 });
  });
});

it("a planet saved by version 3 keeps its life and gains what is new", () => {
  // Exactly the shape the first release wrote.
  const at = (lat: number, lon: number) => ({ ...fromLatLon(lat, lon) });
  const old = {
    version: 3,
    night: true,
    view: { yaw: 1, pitch: 0.5 },
    discoveries: ["rain", "bloom", "choir"],
    entities: [
      { kind: "flower", species: "tulip", pos: at(9, -2), growth: 2, id: 1 },
      {
        kind: "tree",
        species: "round",
        pos: at(30, 38),
        growth: 2,
        fruit: 1,
        sap: 0,
        id: 2,
      },
      { kind: "creature", species: "bunny", pos: at(38, 14), id: 3 },
      { kind: "cloud", shape: 1, pos: at(34, -22), fill: 0.5, id: 4 },
      { kind: "whale", pos: at(-15, 33), id: 5 },
      { kind: "butterfly", hue: 2, pos: at(20, 0), id: 6 },
    ],
  };
  const restored = restorePlanet(old, seeded(3));
  const world = restored?.world;
  expect(world?.all("flower")[0]).toMatchObject({
    species: "tulip",
    variant: "plain",
    growth: 2,
  });
  expect(world?.all("boulder").length).toBeGreaterThan(0);
  expect(world?.night).toBe(true);
  // "bloom" became one entry for every kind of flower.
  expect([...(world?.discoveries ?? [])]).toEqual(["rain", "choir"]);
  expect(world?.changes.size).toBe(0);
  expect(restored?.view).toEqual({ yaw: 1, pitch: 0.5 });
});

describe("loading a game", () => {
  it("starts a new planet the first time and returns to it afterwards", async () => {
    const storage = new MemoryStorage();
    const fresh = await loadGame(storage);
    expect(fresh.returning).toBe(false);
    saveGame(storage, fresh.world, VIEW);
    const preferences = { ...DEFAULT_PREFERENCES, muted: true, volume: 0.3 };
    savePreferences(storage, preferences);
    const again = await loadGame(storage);
    expect(again).toMatchObject({ returning: true, preferences, view: VIEW });
  });

  it("understands preferences from before there were more of them", async () => {
    const storage = new MemoryStorage();
    await storage.save("little-planet/preferences", { muted: true });
    const { preferences } = await loadGame(storage);
    expect(preferences).toEqual({ ...DEFAULT_PREFERENCES, muted: true });
    await storage.save("little-planet/preferences", { volume: "loud" });
    expect((await loadGame(storage)).preferences).toEqual(DEFAULT_PREFERENCES);
  });

  it("takes the journal along to a different planet, and nothing else", () => {
    const world = played();
    world.discover("rainbow");
    world.wishes.granted.add("rainbow:");
    const next = nextPlanet(world).world;
    expect(next.discoveries).toEqual(world.discoveries);
    expect(next.terrain.shape).not.toBe(world.terrain.shape);
    expect(next.terrain.shape).toBeGreaterThan(0);
    expect(climateOf(next.terrain.shape)).not.toBe(
      climateOf(world.terrain.shape),
    );
    expect(next.changes.size + next.wishes.granted.size).toBe(0);
    expect(next.frost).toBe(0);
  });

  it("still starts when storage is broken, and play goes on", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const broken = {
      load: () => Promise.reject(new Error("blocked")),
      save: () => Promise.reject(new Error("full")),
      remove: () => Promise.reject(new Error("blocked")),
    };
    const game = await loadGame(broken);
    expect(game.returning).toBe(false);
    saveGame(broken, game.world, game.view);
    await vi.waitFor(() => expect(warn).toHaveBeenCalledOnce());
  });
});
