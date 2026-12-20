import type { PlatformAdapter } from "../../core/platform.js";
import type { StorageService } from "../../core/services/storage-service.js";
import { SynthAudioService } from "../../services/audio/synth-audio-service.js";
import { BrowserLifecycle } from "../../services/platform/browser-lifecycle.js";
import { LocalStorageStorage } from "../../services/storage/local-storage.js";
import { MemoryStorage } from "../../services/storage/memory-storage.js";

export class WebPlatform implements PlatformAdapter {
  public readonly id = "web" as const;
  public readonly audio = new SynthAudioService();
  public readonly lifecycle = new BrowserLifecycle();
  public readonly storage = createWebStorage();
  public readonly soundToggle = true;
}

function createWebStorage(): StorageService {
  try {
    if (typeof globalThis.localStorage !== "undefined") {
      return new LocalStorageStorage(globalThis.localStorage);
    }
  } catch {
    // Storage can be unavailable in private or restricted browser contexts.
  }
  return new MemoryStorage();
}
