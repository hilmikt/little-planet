import type { GameState } from "../game-state.js";

export type InteractiveEntityId = "flower" | "cloud" | "tree";

export type InteractionEffect =
  "flower-bloom" | "flower-rain" | "cloud-rain" | "tree-sway";

export interface InteractionResult {
  readonly state: GameState;
  readonly effects: readonly InteractionEffect[];
}

export interface InteractiveEntity {
  readonly id: InteractiveEntityId;
  onInteract(state: GameState): InteractionResult;
}
