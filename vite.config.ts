import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig(({ mode }) => ({
  base: "./",
  server: {
    host: "127.0.0.1",
    port: 5173,
  },
  build: {
    outDir: mode === "chrome" ? "dist/chrome" : "dist/web",
    emptyOutDir: true,
    rollupOptions:
      mode === "chrome"
        ? {
            input: {
              index: `${projectRoot}/index.html`,
              background: `${projectRoot}/src/platforms/chrome/background.ts`,
            },
            output: {
              entryFileNames: "[name].js",
            },
          }
        : undefined,
  },
  test: {
    environment: "node",
    clearMocks: true,
  },
}));
