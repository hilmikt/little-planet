import type { StorageService } from "../core/services/storage-service.js";
import { describePlanet } from "../core/world/changes.js";
import { climateOf } from "../core/world/climates.js";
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

export interface Preferences {
  readonly muted: boolean;
  /** From 0 to 1. */
  readonly volume: number;
  /** Less movement; unset follows the setting of the device. */
  readonly calm: boolean | null;
  /** Keeps one wish in view while playing. */
  readonly showWish: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = {
  muted: false,
  volume: 0.75,
  calm: null,
  showWish: true,
};

export interface LoadedGame {
  readonly world: World;
  readonly view: SavedView;
  readonly preferences: Preferences;
  readonly returning: boolean;
}

/** The first planet, or with a `shape` one of the many others. */
export const newGame = (shape = 0): Pick<LoadedGame, "world" | "view"> => ({
  world: createWorld(Math.random, shape),
  view: FIRST_VIEW,
});

/** Another planet altogether. What the player has seen comes along. */
export function nextPlanet(from: World): Pick<LoadedGame, "world" | "view"> {
  let shape = 0;
  do shape = 1 + Math.floor(Math.random() * 99_999);
  while (climateOf(shape) === climateOf(from.terrain.shape));
  const game = newGame(shape);
  for (const id of from.discoveries) game.world.discoveries.add(id);
  return game;
}

/** Never fails: anything missing, broken or unreadable means a new planet. */
export async function loadGame(storage: StorageService): Promise<LoadedGame> {
  const [planet, preferences] = await Promise.all([
    storage.load<unknown>(PLANET_KEY).catch(() => null),
    storage.load<unknown>(PREFERENCES_KEY).catch(() => null),
  ]);
  const restored = restorePlanet(planet);
  return {
    ...(restored ?? newGame()),
    preferences: readPreferences(preferences),
    returning: restored !== null,
  };
}

/** One line about where things stand, for somebody who comes back. */
export function welcomeBack(world: World): string {
  const name = describePlanet(world.changes.size);
  const flowers = world.all("flower").filter(({ growth }) => growth >= 2);
  const blooms = flowers.length === 1 ? "flower" : "flowers";
  return flowers.length === 0
    ? `${name}, just as you left it`
    : `${name} with ${flowers.length} ${blooms} in bloom`;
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

export function savePreferences(
  storage: StorageService,
  preferences: Preferences,
): void {
  quietly(storage.save(PREFERENCES_KEY, preferences));
}

function readPreferences(data: unknown): Preferences {
  const { muted, volume, calm, showWish } = (
    typeof data === "object" && data !== null ? data : {}
  ) as Partial<Record<keyof Preferences, unknown>>;
  return {
    muted: muted === true,
    volume:
      typeof volume === "number" && volume >= 0 && volume <= 1
        ? volume
        : DEFAULT_PREFERENCES.volume,
    calm: typeof calm === "boolean" ? calm : null,
    showWish: showWish !== false,
  };
}
