import type { PlatformAdapter } from "../../core/platform.js";
import type { LifecycleService } from "../../core/services/lifecycle-service.js";
import type { StorageService } from "../../core/services/storage-service.js";
import { SynthAudioService } from "../../services/audio/synth-audio-service.js";
import { MemoryStorage } from "../../services/storage/memory-storage.js";
import { YouTubeStorage } from "./youtube-storage.js";
import { findYouTubeGame, type YouTubeGame } from "./ytgame.js";

/**
 * Runs on the documented Playables SDK when hosted by YouTube. Anywhere else it
 * still plays, but keeps nothing. Not certified: see docs/architecture.md.
 */
export class YouTubePlatform implements PlatformAdapter {
  public readonly id = "youtube" as const;
  public readonly storage: StorageService;
  public readonly audio = new SynthAudioService();
  public readonly lifecycle: LifecycleService;
  /** YouTube has its own mute button and asks games not to add another. */
  public readonly soundToggle = false;

  public constructor(sdk: YouTubeGame | null = findYouTubeGame()) {
    this.storage =
      sdk === null ? new MemoryStorage() : new YouTubeStorage(sdk.game);
    this.lifecycle = {
      firstFrameReady: () => sdk?.game.firstFrameReady(),
      gameReady: () => sdk?.game.gameReady(),
      onPause: (listener) => void sdk?.system.onPause(listener),
      onResume: (listener) => void sdk?.system.onResume(listener),
    };
    if (sdk === null) return;
    this.audio.setMuted(!sdk.system.isAudioEnabled());
    sdk.system.onAudioEnabledChange((enabled) => this.audio.setMuted(!enabled));
  }
}
