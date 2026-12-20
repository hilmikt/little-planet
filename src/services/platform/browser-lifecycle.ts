import type {
  LifecycleListener,
  LifecycleService,
} from "../../core/services/lifecycle-service.js";

/** Pauses when the page is hidden and resumes when it is shown again. */
export class BrowserLifecycle implements LifecycleService {
  public firstFrameReady(): void {}
  public gameReady(): void {}

  public onPause(listener: LifecycleListener): void {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) listener();
    });
    // Some browsers close a page without ever reporting it as hidden.
    window.addEventListener("pagehide", () => listener());
  }

  public onResume(listener: LifecycleListener): void {
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) listener();
    });
    // Coming back through the browser history restores the page as it was.
    window.addEventListener("pageshow", ({ persisted }) => {
      if (persisted) listener();
    });
  }
}
