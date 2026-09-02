import type { StorageService } from "../../core/services/storage-service.js";

export class LocalStorageStorage implements StorageService {
  public constructor(private readonly storage: Storage) {}

  save<T>(key: string, value: T): Promise<void> {
    this.storage.setItem(key, JSON.stringify(value));
    return Promise.resolve();
  }

  load<T>(key: string): Promise<T | null> {
    const serialized = this.storage.getItem(key);
    if (serialized === null) {
      return Promise.resolve(null);
    }

    try {
      return Promise.resolve(JSON.parse(serialized) as T);
    } catch {
      return Promise.resolve(null);
    }
  }

  remove(key: string): Promise<void> {
    this.storage.removeItem(key);
    return Promise.resolve();
  }
}
