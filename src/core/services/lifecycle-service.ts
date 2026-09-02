export type LifecycleListener = () => void;

export interface LifecycleService {
  start(): Promise<void>;
  stop(): Promise<void>;
  onPause(listener: LifecycleListener): () => void;
  onResume(listener: LifecycleListener): () => void;
}
