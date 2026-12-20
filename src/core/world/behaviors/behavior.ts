import type { Entity } from "../entities.js";
import type { World } from "../world.js";

/**
 * How one kind of thing responds. Only `tap` is required: everything on the
 * planet answers when touched. To add a new kind of object, describe it in
 * `entities.ts`, write one of these, and register it in `behaviors/index.ts`.
 */
export interface Behavior<E extends Entity = Entity> {
  readonly tap: (self: E, world: World) => void;
  readonly tick?: (self: E, dt: number, world: World) => void;
  /** Receives water, where `amount` is seconds of steady rain. */
  readonly drink?: (self: E, amount: number, world: World) => void;
  /** Present on things that can be picked up and carried. */
  readonly carry?: {
    readonly lift: (self: E, world: World) => void;
    readonly drop: (self: E, world: World) => void;
  };
}
