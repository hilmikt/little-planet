import { describe, expect, it, vi } from "vitest";

import { createWorld } from "../src/core/world/new-world.js";
import { restorePlanet, savePlanet } from "../src/core/world/save.js";
import { loadGame, saveGame, savePreferences } from "../src/game/save-game.js";
import { MemoryStorage } from "../src/services/storage/memory-storage.js";
import { seeded } from "./seeded.js";

const VIEW = { yaw: 1.2, pitch: 0.6 };

function played() {
  const world = createWorld(seeded(3));
  world.toggleNight();
  for (const { id } of world.all("flower")) world.tap(id);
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

  it.each([
    ["nothing", null],
    ["text", "hello"],
    ["a list", []],
    ["another version", { ...stored(), version: 2 }],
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
        save.discoveries = ["bloom", "cheating", 7];
        save.view = { yaw: "left" };
        save.total = total;
      }),
    );
    expect(restored?.world.all("flower")).toHaveLength(13);
    expect(restored?.world.all("flower")[0]?.growth).toBe(3);
    expect([...(restored?.world.discoveries ?? [])]).toEqual(["bloom"]);
    expect(restored?.view).toEqual({ yaw: 0, pitch: 0.4 });
  });
});

describe("loading a game", () => {
  it("starts a new planet the first time and returns to it afterwards", async () => {
    const storage = new MemoryStorage();
    const fresh = await loadGame(storage);
    expect(fresh.returning).toBe(false);
    saveGame(storage, fresh.world, VIEW);
    savePreferences(storage, true);
    const again = await loadGame(storage);
    expect(again).toMatchObject({ returning: true, muted: true, view: VIEW });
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
