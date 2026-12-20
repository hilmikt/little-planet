import type { Vec3 } from "../math/vec3.js";
import type { DiscoveryId } from "./discoveries.js";

/**
 * Everything noteworthy that happens in the world. The simulation emits these;
 * the view animates them and the audio plays them. Nothing flows back.
 */
export type WorldEvent =
  | { readonly type: "nudged"; readonly id: number; readonly strength: number }
  | { readonly type: "grew"; readonly id: number; readonly stage: number }
  | { readonly type: "chimed"; readonly id: number; readonly delay: number }
  | { readonly type: "drank"; readonly id: number }
  | { readonly type: "shaken"; readonly id: number; readonly strength: number }
  | {
      readonly type: "fruit-fell";
      readonly id: number;
      readonly from: number;
    }
  | { readonly type: "planted"; readonly id: number }
  | { readonly type: "rain-started"; readonly id: number }
  | { readonly type: "rain-stopped"; readonly id: number }
  | { readonly type: "cloud-empty"; readonly id: number }
  | { readonly type: "rainbow" }
  | {
      readonly type: "ground-touched";
      readonly at: Vec3;
      readonly water: boolean;
      readonly strength: number;
    }
  | { readonly type: "hopped"; readonly id: number }
  | { readonly type: "rolled"; readonly id: number }
  | { readonly type: "bonked"; readonly id: number; readonly tree: number }
  | { readonly type: "ate"; readonly id: number; readonly at: Vec3 }
  | { readonly type: "sniffed"; readonly id: number; readonly flower: number }
  | { readonly type: "greeted"; readonly a: number; readonly b: number }
  | { readonly type: "fell-asleep"; readonly id: number }
  | { readonly type: "woke"; readonly id: number }
  | { readonly type: "lifted"; readonly id: number }
  | { readonly type: "landed"; readonly id: number }
  | { readonly type: "splashed"; readonly id: number }
  | { readonly type: "shook-dry"; readonly id: number }
  | { readonly type: "spouted"; readonly id: number }
  | { readonly type: "bounced"; readonly id: number }
  | { readonly type: "fluttered"; readonly id: number }
  | { readonly type: "day-changed"; readonly night: boolean }
  | { readonly type: "discovered"; readonly discovery: DiscoveryId };
