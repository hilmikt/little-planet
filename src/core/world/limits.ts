/** Ceilings that keep the planet pleasantly full, and cheap to draw. */
export const LIMITS = {
  flowers: 24,
  lilies: 6,
  /** Starflowers are too rare to be turned away by a full meadow. */
  withStarflowers: 34,
  trees: 9,
  oldTrees: 2,
  mushrooms: 6,
  butterflies: 4,
  birds: 2,
  kits: 2,
  stars: 2,
  shells: 3,
} as const;
