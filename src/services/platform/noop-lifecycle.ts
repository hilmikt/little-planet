import type { LifecycleService } from "../../core/services/lifecycle-service.js";

export class NoopLifecycle implements LifecycleService {
  start(): Promise<void> {
    return Promise.resolve();
  }

  stop(): Promise<void> {
    return Promise.resolve();
  }

  onPause(): () => void {
    return () => undefined;
  }

  onResume(): () => void {
    return () => undefined;
  }
}
