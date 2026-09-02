import type { GameState } from "../game-state.js";
import type {
  InteractiveEntity,
  InteractiveEntityId,
  InteractionResult,
} from "../entities/interactive-entity.js";

const FULL_ROTATION = Math.PI * 2;

const flowerEntity: InteractiveEntity = {
  id: "flower",
  onInteract: (state) => ({
    state: {
      ...state,
      flower: {
        ...state.flower,
        growth: growFlower(state.flower.growth, 0.3),
        interactions: state.flower.interactions + 1,
      },
    },
    effects: ["flower-bloom"],
  }),
};

const cloudEntity: InteractiveEntity = {
  id: "cloud",
  onInteract: (state) => ({
    state: {
      ...state,
      cloud: {
        rainBursts: state.cloud.rainBursts + 1,
      },
      flower: {
        ...state.flower,
        growth: growFlower(state.flower.growth, 0.18),
        rainCount: state.flower.rainCount + 1,
      },
    },
    effects: ["cloud-rain", "flower-rain"],
  }),
};

const treeEntity: InteractiveEntity = {
  id: "tree",
  onInteract: (state) => ({
    state: {
      ...state,
      tree: {
        interactions: state.tree.interactions + 1,
      },
    },
    effects: ["tree-sway"],
  }),
};

export class InteractionSystem {
  private readonly entities = new Map<InteractiveEntityId, InteractiveEntity>([
    [flowerEntity.id, flowerEntity],
    [cloudEntity.id, cloudEntity],
    [treeEntity.id, treeEntity],
  ]);

  public interact(
    target: InteractiveEntityId,
    state: GameState,
  ): InteractionResult {
    const entity = this.entities.get(target);
    if (entity === undefined) {
      return { state, effects: [] };
    }

    return entity.onInteract(state);
  }
}

export function rotatePlanet(
  state: GameState,
  deltaRadians: number,
): GameState {
  return {
    ...state,
    planetRotation: normalizeRotation(state.planetRotation + deltaRadians),
  };
}

export function growFlower(currentGrowth: number, strength: number): number {
  const boundedStrength = Math.max(0, Math.min(strength, 1));
  return Math.min(1, currentGrowth + (1 - currentGrowth) * boundedStrength);
}

function normalizeRotation(value: number): number {
  return (
    ((((value + Math.PI) % FULL_ROTATION) + FULL_ROTATION) % FULL_ROTATION) -
    Math.PI
  );
}
