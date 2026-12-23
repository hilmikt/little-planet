/**
 * Packs dist/web into the ZIP that itch.io and other game sites ask for:
 * index.html at the top, relative paths, forward slashes. No dependencies.
 * Run it with `npm run package:web`, which builds first.
 */
import { Buffer } from "node:buffer";
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join, relative } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";

const SOURCE = "dist/web";
const { version } = JSON.parse(readFileSync("package.json", "utf8"));

const walk = (folder) =>
  readdirSync(folder)
    .sort()
    .flatMap((name) => {
      const path = join(folder, name);
      return statSync(path).isDirectory() ? walk(path) : [path];
    });

// A fixed date, so that the same build always gives the same file.
const DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;
const UTF8_NAMES = 0x0800;
const DEFLATED = 8;

const contents = [];
const directory = [];
let offset = 0;
for (const path of walk(SOURCE)) {
  const name = Buffer.from(relative(SOURCE, path).replaceAll("\\", "/"));
  const raw = readFileSync(path);
  const data = deflateRawSync(raw, { level: 9 });

  // The part that the entry and the directory have in common.
  const shared = Buffer.alloc(26);
  shared.writeUInt16LE(20, 0);
  shared.writeUInt16LE(UTF8_NAMES, 2);
  shared.writeUInt16LE(DEFLATED, 4);
  shared.writeUInt16LE(DATE, 8);
  shared.writeUInt32LE(crc32(raw), 10);
  shared.writeUInt32LE(data.length, 14);
  shared.writeUInt32LE(raw.length, 18);
  shared.writeUInt16LE(name.length, 22);

  const entry = Buffer.concat([Buffer.from("PK\x03\x04"), shared, name, data]);
  const place = Buffer.alloc(14);
  place.writeUInt32LE(offset, 10);
  directory.push(
    Buffer.concat([
      Buffer.from("PK\x01\x02"),
      Buffer.from([20, 0]),
      shared,
      place,
      name,
    ]),
  );
  contents.push(entry);
  offset += entry.length;
}

const index = Buffer.concat(directory);
const end = Buffer.alloc(22);
end.write("PK\x05\x06", 0, "latin1");
end.writeUInt16LE(contents.length, 8);
end.writeUInt16LE(contents.length, 10);
end.writeUInt32LE(index.length, 12);
end.writeUInt32LE(offset, 16);

mkdirSync("release", { recursive: true });
const target = `release/little-planet-web-${version}.zip`;
const zip = Buffer.concat([...contents, index, end]);
writeFileSync(target, zip);
console.log(
  `${target}: ${contents.length} files, ${Math.round(zip.length / 1024)} KiB`,
);
