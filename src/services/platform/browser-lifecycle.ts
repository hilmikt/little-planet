import type {
  LifecycleListener,
  LifecycleService,
} from "../../core/services/lifecycle-service.js";

export class BrowserLifecycle implements LifecycleService {
  private readonly pauseListeners = new Set<LifecycleListener>();
  private readonly resumeListeners = new Set<LifecycleListener>();
  private started = false;

  private readonly handleVisibilityChange = (): void => {
    const listeners = document.hidden
      ? this.pauseListeners
      : this.resumeListeners;
    listeners.forEach((listener) => listener());
  };

  start(): Promise<void> {
    if (!this.started && typeof document !== "undefined") {
      document.addEventListener(
        "visibilitychange",
        this.handleVisibilityChange,
      );
      this.started = true;
    }
    return Promise.resolve();
  }

  stop(): Promise<void> {
    if (this.started && typeof document !== "undefined") {
      document.removeEventListener(
        "visibilitychange",
        this.handleVisibilityChange,
      );
      this.started = false;
    }
    return Promise.resolve();
  }

  onPause(listener: LifecycleListener): () => void {
    this.pauseListeners.add(listener);
    return () => this.pauseListeners.delete(listener);
  }

  onResume(listener: LifecycleListener): () => void {
    this.resumeListeners.add(listener);
    return () => this.resumeListeners.delete(listener);
  }
}
