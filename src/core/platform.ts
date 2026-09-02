import type { AudioService } from "./services/audio-service.js";
import type { LifecycleService } from "./services/lifecycle-service.js";
import type { StorageService } from "./services/storage-service.js";

export type PlatformId = "web" | "chrome" | "youtube";

export interface PlatformCapabilities {
  readonly persistentStorage: boolean;
  readonly offline: boolean;
  readonly audio: boolean;
  readonly orientationLock: boolean;
}

export interface PlatformAdapter {
  readonly id: PlatformId;
  readonly storage: StorageService;
  readonly audio: AudioService;
  readonly lifecycle: LifecycleService;
  readonly capabilities: PlatformCapabilities;
}
