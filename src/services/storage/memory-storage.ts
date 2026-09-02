import type { StorageService } from "../../core/services/storage-service.js";

export class MemoryStorage implements StorageService {
  private readonly values = new Map<string, unknown>();

  save<T>(key: string, value: T): Promise<void> {
    this.values.set(key, value);
    return Promise.resolve();
  }

  load<T>(key: string): Promise<T | null> {
    return Promise.resolve((this.values.get(key) as T | undefined) ?? null);
  }

  remove(key: string): Promise<void> {
    this.values.delete(key);
    return Promise.resolve();
  }
}
