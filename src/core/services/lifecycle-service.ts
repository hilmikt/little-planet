export type LifecycleListener = () => void;

export interface LifecycleService {
  /** Something is on screen, even if it is only the loading state. */
  firstFrameReady(): void;
  /** The player can interact. */
  gameReady(): void;
  onPause(listener: LifecycleListener): void;
  onResume(listener: LifecycleListener): void;
}
