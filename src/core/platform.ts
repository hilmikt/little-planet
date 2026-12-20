import type { AudioService } from "./services/audio-service.js";
import type { LifecycleService } from "./services/lifecycle-service.js";
import type { StorageService } from "./services/storage-service.js";

export type PlatformId = "web" | "chrome" | "youtube";

/** Everything the game needs from wherever it happens to be running. */
export interface PlatformAdapter {
  readonly id: PlatformId;
  readonly storage: StorageService;
  readonly audio: AudioService;
  readonly lifecycle: LifecycleService;
  /** False where the host has its own mute control and expects us not to. */
  readonly soundToggle: boolean;
}
