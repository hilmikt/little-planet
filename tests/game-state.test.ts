import { describe, expect, it } from "vitest";

import {
  createInitialGameState,
  deserializeGameState,
  serializeGameState,
} from "../src/core/game-state.js";

describe("GameState", () => {
  it("round-trips through serialization", () => {
    const state = { ...createInitialGameState(), score: 42, isMuted: true };
    expect(deserializeGameState(serializeGameState(state))).toEqual(state);
  });

  it("rejects malformed or incompatible state", () => {
    expect(deserializeGameState("not json")).toBeNull();
    expect(deserializeGameState(JSON.stringify({ version: 99 }))).toBeNull();
  });

  it("rejects an incomplete interaction prototype state", () => {
    const incomplete = { version: 2, score: 0, planetName: "Little Planet" };
    expect(deserializeGameState(JSON.stringify(incomplete))).toBeNull();
  });
});
