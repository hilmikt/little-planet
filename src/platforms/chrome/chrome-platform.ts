import type { PlatformAdapter } from "../../core/platform.js";
import { NoopAudioService } from "../../services/audio/noop-audio-service.js";
import { BrowserLifecycle } from "../../services/platform/browser-lifecycle.js";
import { ChromeStorage } from "./chrome-storage.js";

export class ChromePlatform implements PlatformAdapter {
  public readonly id = "chrome" as const;
  public readonly storage = new ChromeStorage();
  public readonly audio = new NoopAudioService();
  public readonly lifecycle = new BrowserLifecycle();
  public readonly capabilities = {
    persistentStorage: true,
    offline: true,
    audio: false,
    orientationLock: false,
  } as const;
}
