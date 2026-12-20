import type { Vec3 } from "../math/vec3.js";
import type { ChangeId } from "./changes.js";
import type { DiscoveryId } from "./discoveries.js";
import type { FlowerVariant, KeepsakeSpecies } from "./entities.js";

/** How something new came to be on the planet. */
export type Origin = "pat" | "seed" | "weather" | "gift";

/**
 * Everything noteworthy that happens in the world. Behaviours emit these;
 * reactions, discoveries and wishes respond to them, the view animates them and
 * the audio plays them.
 */
export type WorldEvent =
  | { readonly type: "nudged"; readonly id: number; readonly strength: number }
  | { readonly type: "grew"; readonly id: number; readonly stage: number }
  | {
      readonly type: "varied";
      readonly id: number;
      readonly variant: FlowerVariant;
    }
  | { readonly type: "chimed"; readonly id: number; readonly delay: number }
  | {
      readonly type: "sang-together";
      readonly id: number;
      readonly size: number;
    }
  | { readonly type: "drank"; readonly id: number }
  | { readonly type: "shaken"; readonly id: number; readonly strength: number }
  | {
      readonly type: "fruit-fell";
      readonly id: number;
      readonly from: number;
    }
  | { readonly type: "planted"; readonly id: number; readonly by: Origin }
  /** Somebody new has come to live here, or drops by. */
  | { readonly type: "arrived"; readonly id: number }
  | { readonly type: "rain-started"; readonly id: number }
  | {
      readonly type: "rain-stopped";
      readonly id: number;
      readonly at: Vec3;
      readonly seconds: number;
      readonly snow: boolean;
    }
  | { readonly type: "cloud-empty"; readonly id: number }
  | { readonly type: "refilled"; readonly id: number }
  | { readonly type: "rainbow"; readonly at: Vec3 }
  | { readonly type: "thunder"; readonly at: Vec3 }
  | {
      readonly type: "ground-touched";
      readonly at: Vec3;
      readonly water: boolean;
      readonly strength: number;
    }
  | { readonly type: "hopped"; readonly id: number }
  /** Thrown into the air by something other than its own legs. */
  | {
      readonly type: "launched";
      readonly id: number;
      readonly by: "mushroom" | "moon";
    }
  | { readonly type: "rolled"; readonly id: number }
  | { readonly type: "pounced"; readonly id: number; readonly at: Vec3 }
  | { readonly type: "bonked"; readonly id: number; readonly tree: number }
  | { readonly type: "cracked"; readonly id: number; readonly boulder: number }
  | { readonly type: "ate"; readonly id: number; readonly at: Vec3 }
  | { readonly type: "sniffed"; readonly id: number; readonly flower: number }
  | { readonly type: "perched"; readonly id: number; readonly on: number }
  | { readonly type: "greeted"; readonly a: number; readonly b: number }
  | { readonly type: "fell-asleep"; readonly id: number }
  | { readonly type: "woke"; readonly id: number }
  | { readonly type: "lifted"; readonly id: number }
  | { readonly type: "landed"; readonly id: number; readonly water: boolean }
  | { readonly type: "splashed"; readonly id: number }
  | { readonly type: "shook-dry"; readonly id: number }
  | { readonly type: "spouted"; readonly id: number }
  | { readonly type: "fed"; readonly id: number }
  | { readonly type: "answered"; readonly id: number }
  | { readonly type: "bounced"; readonly id: number }
  | { readonly type: "fluttered"; readonly id: number }
  | { readonly type: "sang"; readonly id: number }
  | {
      readonly type: "used";
      readonly id: number;
      readonly species: KeepsakeSpecies;
      readonly lit: boolean;
    }
  | { readonly type: "star-fell"; readonly id: number }
  | { readonly type: "star-faded"; readonly id: number; readonly at: Vec3 }
  | { readonly type: "moon-touched" }
  | { readonly type: "day-changed"; readonly night: boolean }
  | { readonly type: "discovered"; readonly discovery: DiscoveryId }
  | { readonly type: "changed"; readonly change: ChangeId }
  | { readonly type: "wish-granted"; readonly key: string }
  | { readonly type: "given"; readonly id: number };

export type EventType = WorldEvent["type"];
export type EventOf<T extends EventType> = Extract<WorldEvent, { type: T }>;
