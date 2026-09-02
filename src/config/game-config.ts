import type { PlatformId } from "../core/platform.js";

export interface GameSettings {
  readonly width: number;
  readonly height: number;
  readonly minWidth: number;
  readonly minHeight: number;
  readonly debug: boolean;
  readonly backgroundColor: string;
  readonly platform: PlatformId;
}

export const gameSettings: GameSettings = {
  width: 960,
  height: 540,
  minWidth: 320,
  minHeight: 240,
  debug: import.meta.env.DEV,
  backgroundColor: "#0b1020",
  platform: readPlatformId(
    import.meta.env.VITE_PLATFORM ?? import.meta.env.MODE,
  ),
};

function readPlatformId(value: string | undefined): PlatformId {
  if (value === "chrome" || value === "youtube" || value === "web") {
    return value;
  }

  return "web";
}
