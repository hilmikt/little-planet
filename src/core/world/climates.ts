import type { FlowerSpecies, TreeSpecies } from "./entities.js";

/**
 * What kind of place a planet is: the colour of its land (see
 * `palette.climates`) and what already grows there on arrival. Everything can
 * still be found everywhere.
 */
export const CLIMATE_IDS = ["meadow", "amber", "heather", "jade"] as const;
export type ClimateId = (typeof CLIMATE_IDS)[number];

interface Climate {
  readonly trees: readonly TreeSpecies[];
  readonly flowers: readonly FlowerSpecies[];
}

export const CLIMATES: Readonly<Record<ClimateId, Climate>> = {
  meadow: {
    trees: ["round", "blossom", "pine"],
    flowers: ["tulip", "daisy", "poppy", "moonbell"],
  },
  amber: {
    trees: ["round", "pine", "round"],
    flowers: ["poppy", "daisy", "poppy", "tulip"],
  },
  heather: {
    trees: ["blossom", "blossom", "pine"],
    flowers: ["moonbell", "tulip", "daisy", "moonbell"],
  },
  jade: {
    trees: ["pine", "round", "pine"],
    flowers: ["daisy", "moonbell", "tulip", "daisy"],
  },
};

/** The first planet is a meadow; neighbouring shapes are always different. */
export const climateOf = (shape: number): ClimateId =>
  CLIMATE_IDS[shape % CLIMATE_IDS.length] ?? "meadow";
