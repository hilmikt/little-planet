import { describe, expect, it } from "vitest";

import { MemoryStorage } from "../src/services/storage/memory-storage.js";

describe("MemoryStorage", () => {
  it("saves, loads, and removes typed values", async () => {
    const storage = new MemoryStorage();
    const value = { score: 12, visited: true };

    await storage.save("state", value);
    await expect(storage.load<typeof value>("state")).resolves.toEqual(value);
    await storage.remove("state");
    await expect(storage.load<typeof value>("state")).resolves.toBeNull();
  });
});
