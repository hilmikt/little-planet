import { describe, expect, it } from "vitest";

import { createPlatform } from "../src/services/platform/platform-selector.js";

describe("platform selection", () => {
  it.each([
    ["web", "web"],
    ["chrome", "chrome"],
    ["youtube", "youtube"],
  ] as const)("creates the %s adapter", (platformId, expectedId) => {
    expect(createPlatform(platformId).id).toBe(expectedId);
  });
});
