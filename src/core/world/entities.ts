import type { Vec3 } from "../math/vec3.js";

export const FLOWER_SPECIES = ["tulip", "daisy", "poppy", "moonbell"] as const;
export const TREE_SPECIES = ["round", "pine", "blossom"] as const;
export const CREATURE_SPECIES = ["bunny", "hedgehog"] as const;

export type FlowerSpecies = (typeof FLOWER_SPECIES)[number];
export type TreeSpecies = (typeof TREE_SPECIES)[number];
export type CreatureSpecies = (typeof CREATURE_SPECIES)[number];

interface EntityBase {
  readonly id: number;
  pos: Vec3;
}

export interface Flower extends EntityBase {
  readonly kind: "flower";
  readonly species: FlowerSpecies;
  /** 0 sprout, 1 bud, 2 bloom, 3 radiant. Fractions show growth in progress. */
  growth: number;
}

export interface Tree extends EntityBase {
  readonly kind: "tree";
  readonly species: TreeSpecies;
  /** 0 sapling, 1 young, 2 full grown. */
  growth: number;
  fruit: number;
  /** Water collected towards the next fruit. */
  sap: number;
}

export interface Mushroom extends EntityBase {
  readonly kind: "mushroom";
}

export interface Fruit extends EntityBase {
  readonly kind: "fruit";
  readonly species: TreeSpecies;
  age: number;
  held: boolean;
}

export interface Cloud extends EntityBase {
  readonly kind: "cloud";
  readonly shape: 0 | 1 | 2;
  /** How much water is inside, 0 to 1. */
  fill: number;
  /** Seconds of rain left. */
  rain: number;
  /** Seconds this shower has lasted. */
  shower: number;
  held: boolean;
}

export type CreatureMode =
  | "idle"
  | "walk"
  | "eat"
  | "sniff"
  | "greet"
  | "roll"
  | "swim"
  | "sleep"
  | "held";

export interface Creature extends EntityBase {
  readonly kind: "creature";
  readonly species: CreatureSpecies;
  heading: Vec3;
  mode: CreatureMode;
  /** Seconds left in the current mode. */
  timer: number;
  target: Vec3 | null;
  /** Entity the creature is heading for, if any. */
  goal: number | null;
  /** Advances while moving; drives hop and waddle animation. */
  stride: number;
  /** Seconds before it will greet a friend again. */
  social: number;
}

export interface Whale extends EntityBase {
  readonly kind: "whale";
  heading: Vec3;
  /** Seconds until it can spout again. */
  breath: number;
}

export interface Butterfly extends EntityBase {
  readonly kind: "butterfly";
  hue: 0 | 1 | 2;
  goal: number | null;
  /** Seconds left sitting on the current flower. */
  rest: number;
}

export type Entity =
  Flower | Tree | Mushroom | Fruit | Cloud | Creature | Whale | Butterfly;

export type EntityKind = Entity["kind"];
export type EntityOf<K extends EntityKind> = Extract<Entity, { kind: K }>;
/** An entity before the world has given it an id. */
export type Draft<E extends Entity = Entity> = E extends Entity
  ? Omit<E, "id">
  : never;

/** Whole growth stage of a plant, used to pick its picture. */
export const stageOf = (plant: Flower | Tree): number =>
  Math.floor(plant.growth + 1e-6);
