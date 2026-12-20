const WINDOW = 80;
/** Slower than this (about 42 frames per second) is worth a softer picture. */
const SLOW_MS = 24;
/** Longer gaps mean the tab was hidden, not that the device is slow. */
const GAP_MS = 250;
const STEP = 0.8;

/**
 * Renders fewer pixels on devices that cannot keep up. Smooth movement matters
 * more to a toy like this than the last bit of sharpness. Never goes below one
 * canvas pixel per CSS pixel.
 */
export class Sharpness {
  private ratio: number | null = null;
  private times: number[] = [];
  /** Median before the last step down, to see whether it helped. */
  private before: { readonly ratio: number; readonly median: number } | null =
    null;
  private done = false;

  /** Pixels per CSS pixel to draw with on a screen that offers `available`. */
  public limit(available: number): number {
    return this.ratio === null ? available : Math.min(available, this.ratio);
  }

  /** Takes one frame time; true when the resolution should change. */
  public observe(milliseconds: number, current: number): boolean {
    if (this.done || milliseconds > GAP_MS) return false;
    this.times.push(milliseconds);
    if (this.times.length < WINDOW) return false;
    // The median ignores hiccups, such as while the game is still loading.
    const median = this.times.sort((a, b) => a - b)[WINDOW / 2] ?? 0;
    this.times = [];
    const { before } = this;
    this.before = null;
    if (before !== null && median > before.median * 0.92) {
      // It made no difference, so pixels were not the problem.
      this.ratio = before.ratio;
      this.done = true;
      return true;
    }
    if (median < SLOW_MS || current <= 1) return false;
    this.before = { ratio: current, median };
    const next = current * STEP;
    this.ratio = next < 1.1 ? 1 : next;
    return true;
  }
}
