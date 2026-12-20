import { normalize, type Vec3 } from "./vec3.js";

export interface Projection {
  x: number;
  y: number;
  /** Facing: 1 looks straight at the player, 0 is the rim, below 0 is behind. */
  facing: number;
  /** Clockwise screen rotation that makes an object stand on the surface. */
  angle: number;
  /** Size multiplier; things near the rim are slightly further away. */
  scale: number;
}

export const MIN_PITCH = 0.1;
export const MAX_PITCH = 0.95;
/**
 * How strongly things near the middle of the disc stand upright on screen
 * rather than pointing at the player. This is what makes flat sprites read as
 * objects planted on a ball.
 */
const UPRIGHTNESS = 1.7;

/**
 * Orthographic view of the unit sphere. The planet turns freely around its own
 * axis (yaw) and tips towards the player within limits (pitch), so the
 * populated northern side can never end up out of reach.
 */
export class PlanetCamera {
  public yaw = 0;
  public pitch = 0.4;
  public centerX = 0;
  public centerY = 0;
  public radius = 100;

  public project(
    point: Vec3,
    altitude = 0,
    out: Projection = { x: 0, y: 0, facing: 0, angle: 0, scale: 1 },
  ): Projection {
    const view = this.toView(point);
    const upX = view.x;
    const upY = view.y + UPRIGHTNESS * Math.max(0, view.z);
    const upLength = Math.hypot(upX, upY) || 1;
    out.x = this.centerX + (view.x + (upX / upLength) * altitude) * this.radius;
    out.y = this.centerY - (view.y + (upY / upLength) * altitude) * this.radius;
    out.facing = view.z;
    out.angle = Math.atan2(upX, upY);
    out.scale = 0.84 + 0.16 * Math.max(0, view.z);
    return out;
  }

  /** Planet-space point under a screen position, snapped to the rim outside. */
  public pick(screenX: number, screenY: number): Vec3 {
    let x = (screenX - this.centerX) / this.radius;
    let y = (this.centerY - screenY) / this.radius;
    const length = Math.hypot(x, y);
    const limit = 0.985;
    if (length > limit) {
      x *= limit / length;
      y *= limit / length;
    }
    return this.fromView({ x, y, z: Math.sqrt(1 - x * x - y * y) });
  }

  /** Surface point whose object, floating at `altitude`, appears at (x, y). */
  public pickAtAltitude(x: number, y: number, altitude: number): Vec3 {
    let groundX = x;
    let groundY = y + altitude * this.radius;
    let point = this.pick(groundX, groundY);
    for (let i = 0; i < 5; i += 1) {
      const p = this.project(point, altitude);
      groundX += x - p.x;
      groundY += y - p.y;
      point = this.pick(groundX, groundY);
    }
    return point;
  }

  public contains(screenX: number, screenY: number): boolean {
    return (
      Math.hypot(screenX - this.centerX, screenY - this.centerY) <= this.radius
    );
  }

  public rotate(yawDelta: number, pitchDelta: number): void {
    const full = Math.PI * 2;
    this.yaw = (((this.yaw + yawDelta) % full) + full) % full;
    this.pitch = Math.max(
      MIN_PITCH,
      Math.min(MAX_PITCH, this.pitch + pitchDelta),
    );
  }

  public toView(p: Vec3): Vec3 {
    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);
    const x = p.x * cy + p.z * sy;
    const z = p.z * cy - p.x * sy;
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    return { x, y: p.y * cp - z * sp, z: p.y * sp + z * cp };
  }

  public fromView(v: Vec3): Vec3 {
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    const y = v.y * cp + v.z * sp;
    const z = v.z * cp - v.y * sp;
    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);
    return normalize({ x: v.x * cy - z * sy, y, z: z * cy + v.x * sy });
  }
}
