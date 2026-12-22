import { fromLatLon, type Vec3 } from "../math/vec3.js";

/**
 * The shape of the land, as one smooth height function. The simulation uses it
 * to know where creatures can walk, and the planet shader uses the same
 * function (baked into a small texture) to draw the coastline, so what you see
 * and where things can go always agree.
 */
interface Blob {
  readonly center: Vec3;
  readonly radius: number;
  readonly height: number;
}

const blob = (
  lat: number,
  lon: number,
  radius: number,
  height: number,
): Blob => ({ center: fromLatLon(lat, lon), radius, height });

/** The first planet, composed by hand. */
const FIRST: readonly Blob[] = [
  // The bay the whale visits, open to the southern sea.
  blob(-14, 34, 0.46, -0.5),
  // A pond in the meadow and two lakes on the far side.
  blob(29, -19, 0.2, -0.72),
  blob(24, -8, 0.15, -0.5),
  blob(30, 150, 0.27, -0.75),
  blob(8, -118, 0.3, -0.55),
  // Headlands and islands.
  blob(-20, -38, 0.36, 0.4),
  blob(-39, 92, 0.24, 0.62),
  blob(-30, 176, 0.36, 0.5),
  blob(-46, -92, 0.17, 0.75),
];

/** Height above this is dry ground where things can stand. */
export const SHORE = 0.05;
/** Water north of this lies in ponds and lakes rather than in the sea. */
const INLAND = 0.12;

/**
 * Coastline of one planet. Shape 0 is the hand-made first planet; every other
 * number is a different arrangement of the same ingredients: one bay, a pond
 * near the front, lakes, headlands and islands.
 */
export class Terrain {
  public readonly shape: number;
  private readonly blobs: readonly Blob[];

  public constructor(shape = 0) {
    this.shape = Math.max(0, Math.floor(shape)) % 100_000;
    this.blobs = this.shape === 0 ? FIRST : arrange(this.shape);
  }

  public heightAt(p: Vec3): number {
    let height = 0.2 + p.y * 1.05;
    // Flatten the uplands so the lakes are not drowned out by altitude.
    if (height > 0.42) height = 0.42 + (height - 0.42) * 0.15;
    height += 0.05 * Math.sin(p.x * 5.1 + 1.3) * Math.cos(p.z * 4.3 - 0.6);
    height += 0.025 * Math.sin(p.x * 9.7 - p.y * 7.1) * Math.sin(p.z * 8.9 + 2);
    for (const { center, radius, height: blobHeight } of this.blobs) {
      const dx = p.x - center.x;
      const dy = p.y - center.y;
      const dz = p.z - center.z;
      const distanceSquared = dx * dx + dy * dy + dz * dz;
      height += blobHeight * Math.exp(-distanceSquared / (radius * radius));
    }
    return height;
  }

  public isLand(p: Vec3): boolean {
    return this.heightAt(p) > SHORE;
  }

  public isWater(p: Vec3): boolean {
    return this.heightAt(p) < 0;
  }

  /** The strip of sand around any water, with a little grace for fingers. */
  public isBeach(p: Vec3): boolean {
    const height = this.heightAt(p);
    return height >= 0 && height < 0.085;
  }

  /** Still water inland, where lilies grow. */
  public isPond(p: Vec3): boolean {
    return p.y > INLAND && this.heightAt(p) < -0.03;
  }

  /** The sea all round the planet, as opposed to the still water inland. */
  public isSea(p: Vec3): boolean {
    return p.y <= INLAND && this.isWater(p);
  }

  /** Open sea with room for a whale, on the part of the globe people can see. */
  public isDeepWater(p: Vec3): boolean {
    return p.y > -0.5 && p.y < INLAND && this.heightAt(p) < -0.13;
  }
}

/**
 * Numbers from 0 to 1 that belong to a shape. Golden-ratio steps: unlike
 * neighbours, and the same every time.
 */
export const diceOf =
  (shape: number) =>
  (i: number): number => {
    const value = shape * 0.61803398875 + i * 0.75487766625 + shape * i * 0.137;
    return value - Math.floor(value);
  };

function arrange(shape: number): readonly Blob[] {
  const dice = diceOf(shape);
  const between = (i: number, min: number, max: number): number =>
    min + (max - min) * dice(i);
  const side = dice(0) < 0.5 ? -1 : 1;
  const pond = side * between(1, 12, 24);
  return [
    blob(-14, -side * between(2, 22, 42), between(3, 0.4, 0.5), -0.5),
    blob(between(4, 25, 32), pond, between(5, 0.19, 0.24), -0.74),
    blob(between(6, 18, 30), pond + between(7, -14, 14), 0.15, -0.5),
    blob(between(8, 14, 34), between(9, 120, 165), between(10, 0.2, 0.3), -0.7),
    blob(
      between(11, 8, 30),
      between(12, 205, 260),
      between(13, 0.2, 0.3),
      -0.65,
    ),
    blob(-20, side * between(14, 30, 60), 0.36, 0.4),
    blob(-39, between(15, 80, 120), 0.24, 0.62),
    blob(-30, between(16, 150, 200), 0.36, 0.5),
    blob(-46, between(17, 230, 290), 0.17, 0.75),
  ];
}
