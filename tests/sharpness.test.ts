import { expect, it } from "vitest";

import { Sharpness } from "../src/config/sharpness.js";

/** Plays frames on a device where `frameTime` depends on the resolution. */
function play(frameTime: (ratio: number) => number, frames = 1000): number {
  const sharpness = new Sharpness();
  let ratio = 2;
  for (let i = 0; i < frames; i += 1) {
    if (sharpness.observe(frameTime(ratio), ratio)) ratio = sharpness.limit(2);
  }
  return ratio;
}

it("stays sharp on devices that keep up", () => {
  expect(play(() => 16.7)).toBe(2);
});

it("gives up some sharpness until movement is smooth, but not too much", () => {
  const ratio = play((r) => 10 * r * r);
  expect(ratio).toBeLessThan(1.6);
  expect(ratio).toBeGreaterThan(1.2);
  expect(play((r) => 60 * r * r)).toBe(1);
});

it("goes back when fewer pixels make no difference", () => {
  expect(play(() => 33)).toBe(2);
});

it("takes no notice of hiccups and hidden tabs", () => {
  let frame = 0;
  expect(play(() => ((frame += 1) % 10 === 0 ? 120 : 16))).toBe(2);
  expect(play(() => 1000)).toBe(2);
});
