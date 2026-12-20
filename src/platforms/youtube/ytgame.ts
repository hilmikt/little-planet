/**
 * The part of the YouTube Playables SDK this game uses, typed from the official
 * reference: https://developers.google.com/youtube/gaming/playables/reference/sdk
 * The SDK itself is loaded by a script tag that only the YouTube build adds.
 */
export interface YouTubeGame {
  readonly IN_PLAYABLES_ENV: boolean;
  readonly game: {
    firstFrameReady(): void;
    gameReady(): void;
    loadData(): Promise<string>;
    saveData(data: string): Promise<void>;
  };
  readonly system: {
    isAudioEnabled(): boolean;
    onAudioEnabledChange(callback: (enabled: boolean) => void): () => void;
    onPause(callback: () => void): () => void;
    onResume(callback: () => void): () => void;
  };
}

/** The SDK, or null when running anywhere other than inside YouTube. */
export function findYouTubeGame(): YouTubeGame | null {
  const { ytgame } = globalThis as { ytgame?: YouTubeGame };
  return ytgame?.IN_PLAYABLES_ENV === true ? ytgame : null;
}
