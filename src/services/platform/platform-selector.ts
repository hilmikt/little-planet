import type { PlatformAdapter, PlatformId } from "../../core/platform.js";
import { ChromePlatform } from "../../platforms/chrome/chrome-platform.js";
import { WebPlatform } from "../../platforms/web/web-platform.js";
import { YouTubePlatform } from "../../platforms/youtube/youtube-platform.js";

export function createPlatform(platformId: PlatformId): PlatformAdapter {
  switch (platformId) {
    case "web":
      return new WebPlatform();
    case "chrome":
      return new ChromePlatform();
    case "youtube":
      return new YouTubePlatform();
  }
}
