import { copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const path = (relative: string): string =>
  fileURLToPath(new URL(relative, import.meta.url));

const TARGETS = ["web", "chrome", "youtube"] as const;

/** The Playables SDK has to be loaded before any game code. */
const youtubeSdk: Plugin = {
  name: "youtube-playables-sdk",
  transformIndexHtml: () => [
    {
      tag: "script",
      attrs: { src: "https://www.youtube.com/game_api/v1" },
      injectTo: "head-prepend",
    },
  ],
};

/**
 * Playables may only pause when the SDK says so and must not use the Page
 * Visibility API, which Phaser listens to on its own. This leaves that call out
 * and fails the build if anything like it is still there.
 */
const youtubePausesOnly: Plugin = {
  name: "youtube-no-page-visibility",
  enforce: "pre",
  transform(code, id) {
    if (!/phaser\/dist\/phaser(\.esm)?\.js$/.test(id)) return null;
    const call = "VisibilityHandler(this);";
    if (code.split(call).length !== 2) {
      this.error("Phaser changed: cannot find its visibility handler.");
    }
    return {
      code: code.replace(call, "").replace(/'visibilitychange'/g, "''"),
      map: null,
    };
  },
  generateBundle(_, bundle) {
    for (const file of Object.values(bundle)) {
      if (file.type !== "chunk") continue;
      if (file.code.includes("visibilitychange")) {
        this.error(`${file.fileName} still uses the Page Visibility API.`);
      }
    }
  },
};

const chromeManifest: Plugin = {
  name: "chrome-manifest",
  writeBundle: () =>
    copyFileSync(
      path("src/platforms/chrome/manifest.json"),
      path("dist/chrome/manifest.json"),
    ),
};

export default defineConfig(({ mode }) => {
  const target = TARGETS.find((name) => name === mode) ?? "web";
  return {
    // Relative paths work from any folder, inside an extension, and on YouTube.
    base: "./",
    plugins: [
      ...(target === "youtube" ? [youtubeSdk, youtubePausesOnly] : []),
      ...(target === "chrome" ? [chromeManifest] : []),
    ],
    server: { host: "127.0.0.1", port: 5173 },
    build: {
      outDir: `dist/${target}`,
      emptyOutDir: true,
      // Phaser is most of the bundle and cannot usefully be split.
      chunkSizeWarningLimit: 1500,
      rollupOptions: {
        input: {
          index: path("index.html"),
          ...(target === "chrome" && {
            background: path("src/platforms/chrome/background.ts"),
          }),
        },
        output: {
          entryFileNames: ({ name }) =>
            name === "background" ? "background.js" : "assets/[name]-[hash].js",
        },
      },
    },
    test: { environment: "node", clearMocks: true },
  };
});
