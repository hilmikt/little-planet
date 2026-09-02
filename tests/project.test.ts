import { describe, expect, it } from "vitest";

import { gameSettings } from "../src/config/game-config.js";

describe("project shell", () => {
  it("loads the centralized game settings", () => {
    expect(gameSettings.width).toBeGreaterThan(0);
    expect(gameSettings.height).toBeGreaterThan(0);
    expect(gameSettings.platform).toBe("web");
  });
});
