/** Minimal vector helpers for working on the surface of a unit sphere. */
export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export const vec3 = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

export const dot = (a: Vec3, b: Vec3): number =>
  a.x * b.x + a.y * b.y + a.z * b.z;

export const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

export function normalize(v: Vec3): Vec3 {
  const length = Math.hypot(v.x, v.y, v.z);
  return length < 1e-9
    ? { x: 0, y: 1, z: 0 }
    : { x: v.x / length, y: v.y / length, z: v.z / length };
}

/** Planet-space direction from latitude/longitude in degrees (0,0 faces us). */
export function fromLatLon(latDegrees: number, lonDegrees: number): Vec3 {
  const lat = (latDegrees * Math.PI) / 180;
  const lon = (lonDegrees * Math.PI) / 180;
  return {
    x: Math.cos(lat) * Math.sin(lon),
    y: Math.sin(lat),
    z: Math.cos(lat) * Math.cos(lon),
  };
}

/** Great-circle distance in radians. */
export const angleBetween = (a: Vec3, b: Vec3): number =>
  Math.acos(Math.max(-1, Math.min(1, dot(a, b))));

/** Unit tangent at `from` that points along the shortest path to `to`. */
export function tangentTowards(from: Vec3, to: Vec3): Vec3 {
  const d = dot(from, to);
  const tangent = {
    x: to.x - from.x * d,
    y: to.y - from.y * d,
    z: to.z - from.z * d,
  };
  if (Math.hypot(tangent.x, tangent.y, tangent.z) < 1e-6) {
    return anyTangent(from);
  }
  return normalize(tangent);
}

export function anyTangent(at: Vec3): Vec3 {
  const reference = Math.abs(at.y) > 0.9 ? vec3(1, 0, 0) : vec3(0, 1, 0);
  return normalize(cross(reference, at));
}

/** Rotates a tangent around the surface normal by `radians`. */
export function turn(tangent: Vec3, normal: Vec3, radians: number): Vec3 {
  const side = cross(normal, tangent);
  const c = Math.cos(radians);
  const s = Math.sin(radians);
  return normalize({
    x: tangent.x * c + side.x * s,
    y: tangent.y * c + side.y * s,
    z: tangent.z * c + side.z * s,
  });
}

/** Moves along a great circle; also returns the transported heading. */
export function travel(
  from: Vec3,
  tangent: Vec3,
  radians: number,
): { readonly pos: Vec3; readonly heading: Vec3 } {
  const c = Math.cos(radians);
  const s = Math.sin(radians);
  return {
    pos: normalize({
      x: from.x * c + tangent.x * s,
      y: from.y * c + tangent.y * s,
      z: from.z * c + tangent.z * s,
    }),
    heading: normalize({
      x: tangent.x * c - from.x * s,
      y: tangent.y * c - from.y * s,
      z: tangent.z * c - from.z * s,
    }),
  };
}

/** A point `radians` away from `from` in the direction given by `bearing`. */
export const offset = (from: Vec3, bearing: number, radians: number): Vec3 =>
  travel(from, turn(anyTangent(from), from, bearing), radians).pos;
