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
      ...(target === "youtube" ? [youtubeSdk] : []),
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
