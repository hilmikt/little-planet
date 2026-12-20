import type { Vec3 } from "../math/vec3.js";

export const FLOWER_SPECIES = [
  "tulip",
  "daisy",
  "poppy",
  "moonbell",
  "sunflower",
  "snowdrop",
  "lily",
  "starflower",
] as const;
export const FLOWER_VARIANTS = [
  "plain",
  "rainbow",
  "moonlit",
  "frosted",
] as const;
export const TREE_SPECIES = ["round", "pine", "blossom"] as const;
export const CREATURE_SPECIES = [
  "bunny",
  "hedgehog",
  "frog",
  "fox",
  "kit",
] as const;
export const KEEPSAKES = [
  "crystal",
  "shell",
  "snowman",
  "star",
  "lantern",
  "windmill",
  "cottage",
] as const;

export type FlowerSpecies = (typeof FLOWER_SPECIES)[number];
export type FlowerVariant = (typeof FLOWER_VARIANTS)[number];
export type TreeSpecies = (typeof TREE_SPECIES)[number];
export type CreatureSpecies = (typeof CREATURE_SPECIES)[number];
export type KeepsakeSpecies = (typeof KEEPSAKES)[number];

interface EntityBase {
  readonly id: number;
  pos: Vec3;
}

export interface Flower extends EntityBase {
  readonly kind: "flower";
  readonly species: FlowerSpecies;
  /** How unusual circumstances coloured it. */
  variant: FlowerVariant;
  /** 0 sprout, 1 bud, 2 bloom, 3 radiant. Fractions show growth in progress. */
  growth: number;
}

export interface Tree extends EntityBase {
  readonly kind: "tree";
  readonly species: TreeSpecies;
  /** 0 sapling, 1 young, 2 full grown, 3 old. Only rain makes a tree old. */
  growth: number;
  fruit: number;
  /** Water collected towards the next fruit. */
  sap: number;
}

export interface Mushroom extends EntityBase {
  readonly kind: "mushroom";
}

export interface Boulder extends EntityBase {
  readonly kind: "boulder";
}

export interface Fruit extends EntityBase {
  readonly kind: "fruit";
  readonly species: TreeSpecies;
  age: number;
  held: boolean;
}

/** Something to find or be given, carry about, and put in just the right spot. */
export interface Keepsake extends EntityBase {
  readonly kind: "keepsake";
  readonly species: KeepsakeSpecies;
  lit: boolean;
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
  /** What is coming down is snow. */
  snowing: boolean;
  held: boolean;
}

export type CreatureMode =
  | "idle"
  | "walk"
  | "eat"
  | "sniff"
  | "greet"
  | "roll"
  | "pounce"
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
  /** Where it was called to, and for how many more seconds it remembers. */
  call: Vec3 | null;
  listening: number;
}

export interface Butterfly extends EntityBase {
  readonly kind: "butterfly";
  hue: 0 | 1 | 2;
  goal: number | null;
  /** Seconds left sitting on the current flower. */
  rest: number;
}

export interface Bird extends EntityBase {
  readonly kind: "bird";
  hue: 0 | 1;
  /** The tree it sits in or is flying to. */
  goal: number | null;
  /** Seconds left on its perch. */
  rest: number;
}

export type Entity =
  | Flower
  | Tree
  | Mushroom
  | Boulder
  | Fruit
  | Keepsake
  | Cloud
  | Creature
  | Whale
  | Butterfly
  | Bird;

export type EntityKind = Entity["kind"];
export type EntityOf<K extends EntityKind> = Extract<Entity, { kind: K }>;
/** An entity before the world has given it an id. */
export type Draft<E extends Entity = Entity> = E extends Entity
  ? Omit<E, "id">
  : never;

/** Whole growth stage of a plant, used to pick its picture. */
export const stageOf = (plant: Flower | Tree): number =>
  Math.floor(plant.growth + 1e-6);
