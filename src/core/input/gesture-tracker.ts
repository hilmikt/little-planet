export type Gesture =
  | { readonly type: "none" }
  /** The pointer has moved far enough to count as a drag. */
  | { readonly type: "drag-start"; readonly dx: number; readonly dy: number }
  | { readonly type: "drag"; readonly dx: number; readonly dy: number }
  | { readonly type: "tap" }
  | {
      readonly type: "drag-end";
      /** Release velocity in pixels per second. */
      readonly vx: number;
      readonly vy: number;
    };

const NONE: Gesture = { type: "none" };
/** Movement older than this does not count towards the release velocity. */
const FLING_WINDOW = 0.1;

/**
 * Tells taps from drags for a single pointer. A press only becomes a drag once
 * it has travelled past `slop`, so a slightly shaky tap never turns the planet.
 */
export class GestureTracker {
  private active = false;
  private dragging = false;
  private startX = 0;
  private startY = 0;
  private lastX = 0;
  private lastY = 0;
  private samples: { x: number; y: number; t: number }[] = [];

  public get isActive(): boolean {
    return this.active;
  }

  public get isDragging(): boolean {
    return this.dragging;
  }

  public down(x: number, y: number, seconds: number): void {
    this.active = true;
    this.dragging = false;
    this.startX = this.lastX = x;
    this.startY = this.lastY = y;
    this.samples = [{ x, y, t: seconds }];
  }

  public move(x: number, y: number, seconds: number, slop: number): Gesture {
    if (!this.active) return NONE;
    const starting =
      !this.dragging && Math.hypot(x - this.startX, y - this.startY) > slop;
    if (!this.dragging && !starting) return NONE;
    this.dragging = true;
    // Measured from the last position, so the slop does not cause a jump.
    const dx = starting ? 0 : x - this.lastX;
    const dy = starting ? 0 : y - this.lastY;
    this.lastX = x;
    this.lastY = y;
    this.samples.push({ x, y, t: seconds });
    if (this.samples.length > 12) this.samples.shift();
    return { type: starting ? "drag-start" : "drag", dx, dy };
  }

  public up(seconds: number): Gesture {
    if (!this.active) return NONE;
    this.active = false;
    if (!this.dragging) return { type: "tap" };
    this.dragging = false;
    const recent = this.samples.filter(({ t }) => seconds - t <= FLING_WINDOW);
    const first = recent[0];
    const last = recent[recent.length - 1];
    const span = first && last ? last.t - first.t : 0;
    if (!first || !last || span <= 0) return { type: "drag-end", vx: 0, vy: 0 };
    return {
      type: "drag-end",
      vx: (last.x - first.x) / span,
      vy: (last.y - first.y) / span,
    };
  }

  /** Forgets the press, for example because a second finger came down. */
  public cancel(): void {
    this.active = false;
    this.dragging = false;
  }
}
