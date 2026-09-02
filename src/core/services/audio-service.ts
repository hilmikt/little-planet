export interface AudioService {
  readonly muted: boolean;
  playEffect(name: string): Promise<void>;
  playMusic(name: string): Promise<void>;
  setMuted(muted: boolean): void;
}
