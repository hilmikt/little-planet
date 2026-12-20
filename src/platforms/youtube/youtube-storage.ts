import type { StorageService } from "../../core/services/storage-service.js";
import type { YouTubeGame } from "./ytgame.js";

/**
 * YouTube keeps one string per player, so all keys share a single JSON object.
 * The SDK rejects saves made before the first load has finished; every method
 * therefore waits for that load.
 */
export class YouTubeStorage implements StorageService {
  private values: Promise<Record<string, unknown>> | null = null;

  public constructor(private readonly game: YouTubeGame["game"]) {}

  public async load<T>(key: string): Promise<T | null> {
    const values = await this.ready();
    return (values[key] as T | undefined) ?? null;
  }

  public async save<T>(key: string, value: T): Promise<void> {
    const values = await this.ready();
    values[key] = value;
    await this.game.saveData(JSON.stringify(values));
  }

  public async remove(key: string): Promise<void> {
    const values = await this.ready();
    delete values[key];
    await this.game.saveData(JSON.stringify(values));
  }

  private async ready(): Promise<Record<string, unknown>> {
    this.values ??= this.game.loadData().then(parse);
    try {
      return await this.values;
    } catch (error) {
      // Let the next call try again instead of failing for good.
      this.values = null;
      throw error;
    }
  }
}

function parse(data: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(data);
    if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
  } catch {
    // Empty for new players, or damaged; either way start from nothing.
  }
  return {};
}
