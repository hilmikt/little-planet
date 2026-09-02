import type { StorageService } from "../../core/services/storage-service.js";

export class ChromeStorage implements StorageService {
  async save<T>(key: string, value: T): Promise<void> {
    const area = this.getStorageArea();
    await new Promise<void>((resolve, reject) => {
      area.set({ [key]: JSON.stringify(value) }, () => {
        const error = globalThis.chrome.runtime.lastError;
        if (error !== undefined) {
          reject(new Error(error.message));
          return;
        }

        resolve();
      });
    });
  }

  async load<T>(key: string): Promise<T | null> {
    const area = this.getStorageArea();
    return new Promise<T | null>((resolve, reject) => {
      area.get(key, (items) => {
        const error = globalThis.chrome.runtime.lastError;
        if (error !== undefined) {
          reject(new Error(error.message));
          return;
        }

        const serialized = items[key] as string | undefined;
        if (serialized === undefined) {
          resolve(null);
          return;
        }

        try {
          resolve(JSON.parse(serialized) as T);
        } catch {
          resolve(null);
        }
      });
    });
  }

  async remove(key: string): Promise<void> {
    const area = this.getStorageArea();
    await new Promise<void>((resolve, reject) => {
      area.remove(key, () => {
        const error = globalThis.chrome.runtime.lastError;
        if (error !== undefined) {
          reject(new Error(error.message));
          return;
        }

        resolve();
      });
    });
  }

  private getStorageArea(): chrome.storage.StorageArea {
    const chromeApi = globalThis.chrome;
    if (chromeApi?.storage?.local === undefined) {
      throw new Error(
        "Chrome storage is only available inside the extension runtime.",
      );
    }

    return chromeApi.storage.local;
  }
}
