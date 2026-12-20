import { describe, expect, it } from "vitest";

import { GestureTracker } from "../src/core/input/gesture-tracker.js";
import {
  MAX_PITCH,
  MIN_PITCH,
  PlanetCamera,
} from "../src/core/math/planet-camera.js";
import { angleBetween, fromLatLon } from "../src/core/math/vec3.js";

describe("telling taps from drags", () => {
  it("treats a shaky press as a tap", () => {
    const gesture = new GestureTracker();
    gesture.down(100, 100, 0);
    expect(gesture.move(104, 103, 0.05, 6).type).toBe("none");
    expect(gesture.up(0.1).type).toBe("tap");
  });

  it("starts dragging past the slop without a jump", () => {
    const gesture = new GestureTracker();
    gesture.down(100, 100, 0);
    expect(gesture.move(110, 100, 0.02, 6)).toEqual({
      type: "drag-start",
      dx: 0,
      dy: 0,
    });
    expect(gesture.move(115, 98, 0.04, 6)).toEqual({
      type: "drag",
      dx: 5,
      dy: -2,
    });
  });

  it("reports how fast it was let go, but not after a pause", () => {
    const drag = (releasedAt: number) => {
      const gesture = new GestureTracker();
      gesture.down(0, 0, 0);
      for (let i = 1; i <= 5; i += 1) gesture.move(i * 10, 0, i * 0.01, 6);
      return gesture.up(releasedAt);
    };
    const flick = drag(0.05);
    expect(flick.type === "drag-end" && flick.vx).toBeCloseTo(1000);
    expect(drag(0.5)).toEqual({ type: "drag-end", vx: 0, vy: 0 });
  });

  it("does nothing after being cancelled", () => {
    const gesture = new GestureTracker();
    gesture.down(0, 0, 0);
    gesture.cancel();
    expect(gesture.move(50, 0, 0.1, 6).type).toBe("none");
    expect(gesture.up(0.2).type).toBe("none");
  });
});

describe("looking at the planet", () => {
  const camera = new PlanetCamera();
  Object.assign(camera, { centerX: 400, centerY: 300, radius: 200, yaw: 0.8 });

  it("finds the spot under a finger again", () => {
    for (const [x, y] of [
      [400, 300],
      [470, 210],
      [290, 380],
    ] as const) {
      const at = camera.project(camera.pick(x, y));
      expect(at.x).toBeCloseTo(x);
      expect(at.y).toBeCloseTo(y);
      expect(at.facing).toBeGreaterThan(0);
    }
  });

  it("keeps a carried thing under the finger", () => {
    const altitude = 0.3;
    const point = camera.pickAtAltitude(430, 220, altitude);
    const at = camera.project(point, altitude);
    expect(Math.hypot(at.x - 430, at.y - 220)).toBeLessThan(2);
  });

  it("turns all the way round but never upside down", () => {
    const turning = new PlanetCamera();
    const place = fromLatLon(20, 40);
    const before = turning.toView(place);
    turning.rotate(Math.PI * 2, 0);
    expect(angleBetween(turning.toView(place), before)).toBeCloseTo(0, 4);
    turning.rotate(0, 10);
    expect(turning.pitch).toBe(MAX_PITCH);
    turning.rotate(0, -10);
    expect(turning.pitch).toBe(MIN_PITCH);
  });
});
