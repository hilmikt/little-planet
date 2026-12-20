import type { SpriteFile } from "../art/sprites.js";
import { svgOf } from "../art/svg.js";
import type { ChangeId } from "../core/world/changes.js";
import type { DiscoveryId } from "../core/world/discoveries.js";
import type { KeepsakeSpecies } from "../core/world/entities.js";
import type { WishCategory } from "../core/world/wishes.js";

type IconName =
  "rainbow" | "aurora" | "storm" | "sea-light" | "ring" | "gust" | "planet";
type Art = SpriteFile | `icons/${IconName}`;

/** A drawing, optionally with a smaller one in the corner to say what happens. */
export type Picture = Art | readonly [main: Art, badge: Art];

/** Every entry in the journal has a picture; leaving one out does not compile. */
export const DISCOVERY_PICTURES: Readonly<Record<DiscoveryId, Picture>> = {
  tulip: "plants/tulip",
  daisy: "plants/daisy",
  poppy: "plants/poppy",
  moonbell: "plants/moonbell",
  sunflower: "plants/sunflower",
  lily: "plants/lily",
  snowdrop: "plants/snowdrop",
  starflower: "plants/starflower",
  radiant: ["plants/tulip", "environment/star"],
  "rainbow-petals": ["plants/daisy", "icons/rainbow"],
  moonlit: ["plants/poppy", "environment/moon"],
  frosted: ["plants/tulip", "environment/snowflake"],
  "apple-tree": "plants/tree-round",
  "cherry-tree": "plants/tree-blossom",
  "pine-tree": "plants/tree-pine",
  "old-tree": ["plants/tree-round", "plants/door"],
  mushrooms: ["plants/mushroom", "environment/drop"],
  glowcaps: ["plants/mushroom", "environment/moon"],
  bunny: "animals/bunny",
  kit: "animals/kit",
  hedgehog: "animals/hedgehog",
  frog: "animals/frog",
  fox: "animals/fox",
  bird: "animals/bird-0",
  visitors: ["plants/daisy", "animals/wing-0"],
  spout: "animals/whale",
  rain: ["environment/cloud-0", "environment/drop"],
  rainbow: "icons/rainbow",
  snow: ["environment/cloud-1", "environment/snowflake"],
  storm: "icons/storm",
  night: "environment/moon",
  starfall: "objects/star",
  "sea-light": "icons/sea-light",
  aurora: "icons/aurora",
  ring: "icons/ring",
  "little-moon": "environment/moonlet",
  buried: "plants/sprout",
  fruit: "objects/apple",
  shell: "objects/shell",
  crystal: "objects/crystal",
  snowman: "objects/snowman",
  lantern: "objects/lantern",
  windmill: "objects/windmill",
  cottage: "objects/cottage",
  thirst: ["plants/tulip", "environment/drop"],
  choir: ["plants/moonbell", "environment/note"],
  snack: ["animals/bunny", "objects/apple"],
  roll: "animals/hedgehog-ball",
  bonk: ["plants/tree-round", "animals/hedgehog-ball"],
  swim: ["animals/bunny", "environment/drop"],
  friends: ["animals/hedgehog", "environment/heart"],
  refill: ["environment/cloud-2", "icons/sea-light"],
  trampoline: ["plants/mushroom", "animals/bunny"],
  "whale-snack": ["animals/whale", "objects/apple"],
  "whale-call": ["animals/whale", "objects/shell"],
  "lily-seat": ["animals/frog", "plants/lily"],
  pounce: ["animals/fox", "environment/snow-mound"],
  gust: ["environment/cloud-0", "icons/gust"],
  "lantern-dance": ["objects/lantern", "animals/wing-1"],
};

export const CHANGE_PICTURES: Readonly<Record<ChangeId, Picture>> = {
  meadow: ["plants/sunflower", "animals/bunny"],
  pond: ["plants/lily", "animals/frog"],
  "old-tree": ["plants/tree-round", "plants/door"],
  winter: ["plants/tree-pine", "environment/snowflake"],
  ring: "icons/ring",
  "sea-light": "icons/sea-light",
  aurora: "icons/aurora",
  moon: "environment/moonlet",
};

export const WISH_PICTURES: Readonly<Record<WishCategory, Picture>> = {
  planet: "icons/planet",
  garden: "plants/tulip",
  weather: ["environment/cloud-0", "environment/drop"],
  animals: "animals/bunny",
  night: "environment/moon",
  home: "objects/cottage",
  wonder: "objects/star",
};

export const keepsakePicture = (species: KeepsakeSpecies): Picture =>
  `objects/${species}`;

const cache = new Map<Art, string>();

/** The drawing as an image address; separate images keep gradient ids apart. */
function addressOf(art: Art): string {
  const known = cache.get(art);
  if (known !== undefined) return known;
  const address = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgOf(art))}`;
  cache.set(art, address);
  return address;
}

/** Decorative: the text next to it always says the same. */
export function pictureHtml(picture: Picture): string {
  const [main, badge] = typeof picture === "string" ? [picture] : picture;
  const image = (art: Art): string =>
    `<img src="${addressOf(art)}" alt="" draggable="false" />`;
  const corner = badge === undefined ? "" : `<i>${image(badge)}</i>`;
  return `<span class="picture">${image(main)}${corner}</span>`;
}
