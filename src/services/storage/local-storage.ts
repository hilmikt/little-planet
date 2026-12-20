import type { StorageService } from "../../core/services/storage-service.js";

/** Methods are async so that a full or blocked storage rejects, not throws. */
export class LocalStorageStorage implements StorageService {
  public constructor(private readonly storage: Storage) {}

  // eslint-disable-next-line @typescript-eslint/require-await
  public async save<T>(key: string, value: T): Promise<void> {
    this.storage.setItem(key, JSON.stringify(value));
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  public async load<T>(key: string): Promise<T | null> {
    const serialized = this.storage.getItem(key);
    if (serialized === null) return null;
    try {
      return JSON.parse(serialized) as T;
    } catch {
      return null;
    }
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  public async remove(key: string): Promise<void> {
    this.storage.removeItem(key);
  }
}
