import { describe, expect, it } from "vitest";

import { createInitialGameState } from "../src/core/game-state.js";
import {
  InteractionSystem,
  rotatePlanet,
} from "../src/core/systems/interaction-system.js";

describe("InteractionSystem", () => {
  it("grows the flower with diminishing returns", () => {
    const system = new InteractionSystem();
    const initial = createInitialGameState();
    const first = system.interact("flower", initial);
    const second = system.interact("flower", first.state);

    expect(first.state.flower.growth).toBeGreaterThan(initial.flower.growth);
    expect(second.state.flower.growth - first.state.flower.growth).toBeLessThan(
      first.state.flower.growth - initial.flower.growth,
    );
    expect(second.effects).toContain("flower-bloom");
  });

  it("dispatches cloud rain to the nearby flower", () => {
    const system = new InteractionSystem();
    const initial = createInitialGameState();
    const result = system.interact("cloud", initial);

    expect(result.state.cloud.rainBursts).toBe(1);
    expect(result.state.flower.rainCount).toBe(1);
    expect(result.state.flower.growth).toBeGreaterThan(initial.flower.growth);
    expect(result.effects).toEqual(["cloud-rain", "flower-rain"]);
  });

  it("updates tree state and keeps rotation bounded", () => {
    const system = new InteractionSystem();
    const treeResult = system.interact("tree", createInitialGameState());
    const rotated = rotatePlanet(treeResult.state, Math.PI * 6.5);

    expect(treeResult.state.tree.interactions).toBe(1);
    expect(rotated.planetRotation).toBeGreaterThanOrEqual(-Math.PI);
    expect(rotated.planetRotation).toBeLessThan(Math.PI);
  });
});
