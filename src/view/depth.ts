/**
 * Drawing order. Things on the far side of the planet are drawn before the
 * planet itself, so they sink behind the horizon as it turns.
 */
export const Depth = {
  Sky: 0,
  Halo: 30,
  Back: 40,
  Planet: 50,
  Front: 60,
  /** Added to things in the air, so they pass over what stands below them. */
  Airborne: 5,
  Particles: 80,
} as const;
