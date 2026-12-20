import type {
  CreatureSpecies,
  FlowerSpecies,
  KeepsakeSpecies,
  TreeSpecies,
} from "./entities.js";

/** What things are called in sentences. */
export const NAMES: Readonly<
  Record<
    | CreatureSpecies
    | FlowerSpecies
    | TreeSpecies
    | Exclude<KeepsakeSpecies, "star">,
    string
  >
> = {
  tulip: "tulip",
  daisy: "daisy",
  poppy: "poppy",
  moonbell: "moonbell",
  sunflower: "sunflower",
  snowdrop: "snowdrop",
  lily: "water lily",
  starflower: "starflower",
  round: "apple tree",
  blossom: "cherry tree",
  pine: "pine tree",
  bunny: "bunny",
  hedgehog: "hedgehog",
  frog: "frog",
  fox: "fox",
  kit: "bunny kit",
  crystal: "crystal",
  shell: "shell",
  snowman: "snowman",
  lantern: "lantern",
  windmill: "windmill",
  cottage: "cottage",
};

export const nameOf = (species: string): string =>
  (NAMES as Readonly<Record<string, string>>)[species] ?? species;
