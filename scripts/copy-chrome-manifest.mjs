import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outputDirectory = resolve(projectRoot, "dist/chrome");

mkdirSync(outputDirectory, { recursive: true });
copyFileSync(
  resolve(projectRoot, "src/platforms/chrome/manifest.json"),
  resolve(outputDirectory, "manifest.json"),
);

console.info("Chrome extension bundle prepared in dist/chrome.");
