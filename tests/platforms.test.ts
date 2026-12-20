import { afterEach, describe, expect, it, vi } from "vitest";

import { ChromeStorage } from "../src/platforms/chrome/chrome-storage.js";
import { YouTubePlatform } from "../src/platforms/youtube/youtube-platform.js";
import {
  findYouTubeGame,
  type YouTubeGame,
} from "../src/platforms/youtube/ytgame.js";
import { createPlatform } from "../src/services/platform/platform-selector.js";

afterEach(() => vi.unstubAllGlobals());

describe("choosing a platform", () => {
  it.each(["web", "chrome", "youtube"] as const)("creates %s", (id) => {
    expect(createPlatform(id).id).toBe(id);
  });
});

describe("the Chrome extension", () => {
  it("keeps values in chrome.storage.local", async () => {
    const items: Record<string, unknown> = {};
    const local = {
      set: (values: object, done: () => void) => {
        Object.assign(items, values);
        done();
      },
      get: (key: string, done: (found: object) => void) =>
        done(key in items ? { [key]: items[key] } : {}),
      remove: (key: string, done: () => void) => {
        delete items[key];
        done();
      },
    };
    vi.stubGlobal("chrome", { runtime: {}, storage: { local } });
    const storage = new ChromeStorage();
    await expect(storage.load("planet")).resolves.toBeNull();
    await storage.save("planet", { night: true });
    await expect(storage.load("planet")).resolves.toEqual({ night: true });
    await storage.remove("planet");
    await expect(storage.load("planet")).resolves.toBeNull();
  });

  it("reports an error instead of losing it", async () => {
    vi.stubGlobal("chrome", {
      runtime: { lastError: { message: "quota" } },
      storage: { local: { set: (_: object, done: () => void) => done() } },
    });
    await expect(new ChromeStorage().save("a", 1)).rejects.toThrow("quota");
  });
});

describe("YouTube Playables", () => {
  function fakeSdk(data = "") {
    let saved = data;
    let loads = 0;
    const ready = vi.fn();
    const listeners: Record<string, (value: boolean) => void> = {};
    const listen = (name: string) => (callback: (value: boolean) => void) => {
      listeners[name] = callback;
      return () => {};
    };
    const sdk: YouTubeGame = {
      IN_PLAYABLES_ENV: true,
      game: {
        firstFrameReady: vi.fn(),
        gameReady: ready,
        loadData: () => {
          loads += 1;
          return Promise.resolve(saved);
        },
        saveData: (value: string) => {
          // The documented rule: no saving before the first load is done.
          if (loads === 0) return Promise.reject(new Error("load first"));
          saved = value;
          return Promise.resolve();
        },
      },
      system: {
        isAudioEnabled: () => false,
        onAudioEnabledChange: listen("audio"),
        onPause: listen("pause"),
        onResume: listen("resume"),
      },
    };
    return { sdk, listeners, ready, saved: () => saved, loads: () => loads };
  }

  it("is only used inside YouTube", () => {
    expect(findYouTubeGame()).toBeNull();
    vi.stubGlobal("ytgame", { IN_PLAYABLES_ENV: false });
    expect(findYouTubeGame()).toBeNull();
    const { sdk } = fakeSdk();
    vi.stubGlobal("ytgame", sdk);
    expect(findYouTubeGame()).toBe(sdk);
  });

  it("loads before saving and keeps keys apart in one string", async () => {
    const { sdk, saved, loads } = fakeSdk('{"b":2}');
    const { storage } = new YouTubePlatform(sdk);
    await storage.save("a", { one: 1 });
    expect(JSON.parse(saved())).toEqual({ a: { one: 1 }, b: 2 });
    await expect(storage.load("b")).resolves.toBe(2);
    expect(loads()).toBe(1);
  });

  it.each(["", "{broken", "[1]", "null"])(
    "starts afresh from unusable data %j",
    async (data) => {
      const { storage } = new YouTubePlatform(fakeSdk(data).sdk);
      await expect(storage.load("planet")).resolves.toBeNull();
    },
  );

  it("follows YouTube's sound and pause controls", () => {
    const { sdk, listeners, ready } = fakeSdk();
    const platform = new YouTubePlatform(sdk);
    const paused = vi.fn();
    platform.lifecycle.onPause(paused);
    expect(platform.soundToggle).toBe(false);
    expect(platform.audio.muted).toBe(true);
    listeners.audio?.(true);
    expect(platform.audio.muted).toBe(false);
    listeners.pause?.(true);
    expect(paused).toHaveBeenCalledOnce();
    platform.lifecycle.gameReady();
    expect(ready).toHaveBeenCalledOnce();
  });
});
