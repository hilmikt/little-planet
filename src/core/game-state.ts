export const GAME_STATE_VERSION = 1;

export interface GameState {
  readonly version: number;
  readonly score: number;
  readonly planetName: string;
  readonly isMuted: boolean;
}

export function createInitialGameState(): GameState {
  return {
    version: GAME_STATE_VERSION,
    score: 0,
    planetName: "Little Planet",
    isMuted: false,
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
    typeof candidate.isMuted === "boolean"
  );
}
