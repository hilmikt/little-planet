import { vec3 } from "../../math/vec3.js";
import type { Cloud } from "../entities.js";
import { isWater } from "../terrain.js";
import type { World } from "../world.js";
import type { Behavior } from "./behavior.js";

export const RAIN_REACH = 0.4;
const SHOWER_SECONDS = 4.2;
const DRIFT = 0.016;
/** Band of heights (planet-space y) that clouds settle into when released. */
const LOWEST = -0.45;
const HIGHEST = 0.88;

export const cloudBehavior: Behavior<Cloud> = {
  tap(cloud, world) {
    world.emit({ type: "nudged", id: cloud.id, strength: 1 });
    if (cloud.fill < 0.12) {
      world.emit({ type: "cloud-empty", id: cloud.id });
      return;
    }
    if (cloud.rain <= 0) {
      cloud.shower = 0;
      world.emit({ type: "rain-started", id: cloud.id });
      world.discover("rain");
    }
    cloud.rain = SHOWER_SECONDS;
  },
  tick(cloud, dt, world) {
    if (cloud.rain > 0) rain(cloud, dt, world);
    else refill(cloud, dt, world);
    if (!cloud.held) drift(cloud, dt);
  },
  carry: {
    lift(cloud, world) {
      cloud.held = true;
      world.emit({ type: "lifted", id: cloud.id });
    },
    drop(cloud, world) {
      cloud.held = false;
      world.emit({ type: "nudged", id: cloud.id, strength: 0.6 });
    },
  },
};

function rain(cloud: Cloud, dt: number, world: World): void {
  cloud.rain -= dt;
  cloud.shower += dt;
  cloud.fill -= dt / 9;
  world.water(cloud.pos, RAIN_REACH, dt);
  if (cloud.rain > 0 && cloud.fill > 0) return;
  cloud.rain = 0;
  cloud.fill = Math.max(0, cloud.fill);
  world.emit({ type: "rain-stopped", id: cloud.id });
  world.afterShower(cloud.pos, cloud.shower);
}

function refill(cloud: Cloud, dt: number, world: World): void {
  const overSea = isWater(cloud.pos);
  const before = cloud.fill;
  cloud.fill = Math.min(1, cloud.fill + dt / (overSea ? 5 : 32));
  if (overSea && before < 0.6 && cloud.fill >= 0.6) world.discover("refill");
}

/** Clouds follow their own latitude slowly eastwards around the planet. */
function drift(cloud: Cloud, dt: number): void {
  const angle = dt * DRIFT * (1 + cloud.shape * 0.35);
  const { x, y, z } = cloud.pos;
  const home = Math.max(LOWEST, Math.min(HIGHEST, y));
  const nextY = y + (home - y) * Math.min(1, dt * 0.2);
  const longitude = Math.atan2(x, z) + angle;
  const flat = Math.sqrt(Math.max(0, 1 - nextY * nextY));
  cloud.pos = vec3(
    Math.sin(longitude) * flat,
    nextY,
    Math.cos(longitude) * flat,
  );
}
