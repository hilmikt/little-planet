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

const BLOBS: readonly Blob[] = [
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

export function heightAt(p: Vec3): number {
  let height = 0.2 + p.y * 1.05;
  // Flatten the uplands so the lakes are not drowned out by altitude.
  if (height > 0.42) height = 0.42 + (height - 0.42) * 0.15;
  height += 0.05 * Math.sin(p.x * 5.1 + 1.3) * Math.cos(p.z * 4.3 - 0.6);
  height += 0.025 * Math.sin(p.x * 9.7 - p.y * 7.1) * Math.sin(p.z * 8.9 + 2);
  for (const { center, radius, height: blobHeight } of BLOBS) {
    const dx = p.x - center.x;
    const dy = p.y - center.y;
    const dz = p.z - center.z;
    const distanceSquared = dx * dx + dy * dy + dz * dz;
    height += blobHeight * Math.exp(-distanceSquared / (radius * radius));
  }
  return height;
}

export const isLand = (p: Vec3): boolean => heightAt(p) > SHORE;
export const isWater = (p: Vec3): boolean => heightAt(p) < 0;
/** Open sea with room for a whale, on the part of the globe people can see. */
export const isDeepWater = (p: Vec3): boolean =>
  heightAt(p) < -0.13 && p.y > -0.5;
