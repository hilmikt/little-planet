export const GAME_STATE_VERSION = 2;

export interface FlowerState {
  readonly growth: number;
  readonly rainCount: number;
  readonly interactions: number;
}

export interface CloudState {
  readonly rainBursts: number;
}

export interface TreeState {
  readonly interactions: number;
}

export interface GameState {
  readonly version: number;
  readonly score: number;
  readonly planetName: string;
  readonly isMuted: boolean;
  readonly planetRotation: number;
  readonly flower: FlowerState;
  readonly cloud: CloudState;
  readonly tree: TreeState;
}

export function createInitialGameState(): GameState {
  return {
    version: GAME_STATE_VERSION,
    score: 0,
    planetName: "Little Planet",
    isMuted: false,
    planetRotation: 0,
    flower: {
      growth: 0.12,
      rainCount: 0,
      interactions: 0,
    },
    cloud: {
      rainBursts: 0,
    },
    tree: {
      interactions: 0,
    },
  };
}

export function serializeGameState(state: GameState): string {
  return JSON.stringify(state);
}

export function deserializeGameState(serialized: string): GameState | null {
  try {
    const parsed: unknown = JSON.parse(serialized);
    return isGameState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function isGameState(value: unknown): value is GameState {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    candidate.version === GAME_STATE_VERSION &&
    typeof candidate.score === "number" &&
    Number.isFinite(candidate.score) &&
    typeof candidate.planetName === "string" &&
    typeof candidate.isMuted === "boolean" &&
    typeof candidate.planetRotation === "number" &&
    Number.isFinite(candidate.planetRotation) &&
    isFlowerState(candidate.flower) &&
    isCloudState(candidate.cloud) &&
    isTreeState(candidate.tree)
  );
}

function isFlowerState(value: unknown): value is FlowerState {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.growth === "number" &&
    candidate.growth >= 0 &&
    candidate.growth <= 1 &&
    typeof candidate.rainCount === "number" &&
    Number.isInteger(candidate.rainCount) &&
    candidate.rainCount >= 0 &&
    typeof candidate.interactions === "number" &&
    Number.isInteger(candidate.interactions) &&
    candidate.interactions >= 0
  );
}

function isCloudState(value: unknown): value is CloudState {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.rainBursts === "number" &&
    Number.isInteger(candidate.rainBursts) &&
    candidate.rainBursts >= 0
  );
}

function isTreeState(value: unknown): value is TreeState {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.interactions === "number" &&
    Number.isInteger(candidate.interactions) &&
    candidate.interactions >= 0
  );
}
