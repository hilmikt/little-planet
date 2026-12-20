import type { Entity, EntityKind, EntityOf } from "../entities.js";
import type { Behavior } from "./behavior.js";
import { cloudBehavior } from "./cloud.js";
import { creatureBehavior } from "./creature.js";
import { birdBehavior, butterflyBehavior } from "./fliers.js";
import { flowerBehavior } from "./flower.js";
import {
  boulderBehavior,
  fruitBehavior,
  keepsakeBehavior,
  mushroomBehavior,
} from "./small-things.js";
import { treeBehavior } from "./tree.js";
import { whaleBehavior } from "./whale.js";

const BEHAVIORS: { readonly [K in EntityKind]: Behavior<EntityOf<K>> } = {
  flower: flowerBehavior,
  tree: treeBehavior,
  mushroom: mushroomBehavior,
  boulder: boulderBehavior,
  fruit: fruitBehavior,
  keepsake: keepsakeBehavior,
  cloud: cloudBehavior,
  creature: creatureBehavior,
  whale: whaleBehavior,
  butterfly: butterflyBehavior,
  bird: birdBehavior,
};

/** The table guarantees the match per kind; TypeScript needs to be told once. */
export const behaviorOf = (entity: Entity): Behavior =>
  BEHAVIORS[entity.kind] as unknown as Behavior;

export const canCarry = (entity: Entity): boolean =>
  behaviorOf(entity).carry !== undefined;
