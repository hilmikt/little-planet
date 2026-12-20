export type SoundName =
  | "chime"
  | "grow"
  | "bloom"
  | "leaves"
  | "pat"
  | "ripple"
  | "splash"
  | "rain"
  | "puff"
  | "boing"
  | "hop"
  | "roll"
  | "bonk"
  | "munch"
  | "greet"
  | "whale"
  | "lift"
  | "land"
  | "flutter"
  | "dusk"
  | "dawn"
  | "rainbow"
  | "discover"
  | "croak"
  | "yip"
  | "birdsong"
  | "crystal"
  | "shell"
  | "thunder"
  | "snow"
  | "star"
  | "wind"
  | "switch"
  | "knock"
  | "moon"
  | "wish"
  | "gift"
  | "change"
  | "click";

export type Mood = "day" | "night";

export interface PlayOptions {
  /** Steps up the musical scale, for sounds that have a note. */
  readonly pitch?: number;
  /** Seconds to wait before playing. */
  readonly delay?: number;
}

export interface AudioService {
  readonly muted: boolean;
  /** Does the slow part while loading, so the first touch is not held up. */
  prepare(): void;
  /** Must be called from a user gesture before anything can be heard. */
  unlock(): void;
  play(sound: SoundName, options?: PlayOptions): void;
  /** Changes the character of the background ambience. */
  setMood(mood: Mood): void;
  setMuted(muted: boolean): void;
  /** From 0 to 1, where 1 is as loud as it gets. */
  setVolume(volume: number): void;
  /** Silences everything while the game is paused. */
  suspend(): void;
  resume(): void;
}
