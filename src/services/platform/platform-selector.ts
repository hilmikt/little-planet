import type { PlatformAdapter, PlatformId } from "../../core/platform.js";
import { ChromePlatform } from "../../platforms/chrome/chrome-platform.js";
import { WebPlatform } from "../../platforms/web/web-platform.js";
import { YouTubePlatform } from "../../platforms/youtube/youtube-platform.js";

export function createPlatform(platformId: PlatformId): PlatformAdapter {
  // Known at build time, so the other platforms are left out of the bundle.
  // YouTube requires this: its games must not contain Page Visibility code.
  if (import.meta.env.MODE === "youtube") return new YouTubePlatform();
  if (import.meta.env.MODE === "chrome") return new ChromePlatform();
  switch (platformId) {
    case "web":
      return new WebPlatform();
    case "chrome":
      return new ChromePlatform();
    case "youtube":
      return new YouTubePlatform();
  }
}
