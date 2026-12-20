import type { PlatformAdapter } from "../../core/platform.js";
import { SynthAudioService } from "../../services/audio/synth-audio-service.js";
import { BrowserLifecycle } from "../../services/platform/browser-lifecycle.js";
import { ChromeStorage } from "./chrome-storage.js";

export class ChromePlatform implements PlatformAdapter {
  public readonly id = "chrome" as const;
  public readonly storage = new ChromeStorage();
  public readonly audio = new SynthAudioService();
  public readonly lifecycle = new BrowserLifecycle();
  public readonly soundToggle = true;
}
