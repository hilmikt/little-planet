import type { AudioService } from "../../core/services/audio-service.js";

export class NoopAudioService implements AudioService {
  public muted = false;

  public playEffect(): Promise<void> {
    return Promise.resolve();
  }

  public playMusic(): Promise<void> {
    return Promise.resolve();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }
}
