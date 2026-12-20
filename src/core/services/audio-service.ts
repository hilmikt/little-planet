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
  /** Silences everything while the game is paused. */
  suspend(): void;
  resume(): void;
}
