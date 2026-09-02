import type { PlatformAdapter } from "../../core/platform.js";
import { NoopAudioService } from "../../services/audio/noop-audio-service.js";
import { BrowserLifecycle } from "../../services/platform/browser-lifecycle.js";
import { LocalStorageStorage } from "../../services/storage/local-storage.js";
import { MemoryStorage } from "../../services/storage/memory-storage.js";

export class WebPlatform implements PlatformAdapter {
  public readonly id = "web" as const;
  public readonly audio = new NoopAudioService();
  public readonly lifecycle = new BrowserLifecycle();
  public readonly storage = createWebStorage();
  public readonly capabilities = {
    persistentStorage: this.storage instanceof LocalStorageStorage,
    offline: true,
    audio: false,
    orientationLock: false,
  } as const;
}

function createWebStorage(): LocalStorageStorage | MemoryStorage {
  try {
    if (typeof globalThis.localStorage !== "undefined") {
      return new LocalStorageStorage(globalThis.localStorage);
    }
  } catch {
    // Storage can be unavailable in private or restricted browser contexts.
  }

  return new MemoryStorage();
}
