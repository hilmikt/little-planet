import type { StorageService } from "../core/services/storage-service.js";
import { createWorld } from "../core/world/new-world.js";
import {
  restorePlanet,
  savePlanet,
  type SavedView,
} from "../core/world/save.js";
import type { World } from "../core/world/world.js";

const PLANET_KEY = "little-planet/planet";
const PREFERENCES_KEY = "little-planet/preferences";

/** Where a new planet is first seen from. */
const FIRST_VIEW: SavedView = { yaw: 0, pitch: 0.4 };

export interface LoadedGame {
  readonly world: World;
  readonly view: SavedView;
  readonly muted: boolean;
  readonly returning: boolean;
}

export const newGame = (): Pick<LoadedGame, "world" | "view"> => ({
  world: createWorld(),
  view: FIRST_VIEW,
});

/** Never fails: anything missing, broken or unreadable means a new planet. */
export async function loadGame(storage: StorageService): Promise<LoadedGame> {
  const [planet, preferences] = await Promise.all([
    storage.load<unknown>(PLANET_KEY).catch(() => null),
    storage.load<{ muted?: unknown }>(PREFERENCES_KEY).catch(() => null),
  ]);
  const restored = restorePlanet(planet);
  return {
    ...(restored ?? newGame()),
    muted: preferences?.muted === true,
    returning: restored !== null,
  };
}

/** Losing a save is a pity, but never a reason to interrupt play. */
const quietly = (work: Promise<void>): void => {
  work.catch((error: unknown) => console.warn("Could not save:", error));
};

export function saveGame(
  storage: StorageService,
  world: World,
  view: SavedView,
): void {
  quietly(storage.save(PLANET_KEY, savePlanet(world, view)));
}

export function savePreferences(storage: StorageService, muted: boolean): void {
  quietly(storage.save(PREFERENCES_KEY, { muted }));
}
