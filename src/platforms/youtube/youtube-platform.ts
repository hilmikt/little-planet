import type { PlatformAdapter } from "../../core/platform.js";
import { NoopAudioService } from "../../services/audio/noop-audio-service.js";
import { NoopLifecycle } from "../../services/platform/noop-lifecycle.js";
import { YouTubeStorage } from "./youtube-storage.js";

/** Placeholder adapter; it intentionally makes no assumptions about a YouTube SDK. */
export class YouTubePlatform implements PlatformAdapter {
  public readonly id = "youtube" as const;
  public readonly storage = new YouTubeStorage();
  public readonly audio = new NoopAudioService();
  public readonly lifecycle = new NoopLifecycle();
  public readonly capabilities = {
    persistentStorage: false,
    offline: false,
    audio: false,
    orientationLock: false,
  } as const;
}
