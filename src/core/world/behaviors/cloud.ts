import { vec3 } from "../../math/vec3.js";
import { isCold } from "../biomes.js";
import type { Cloud } from "../entities.js";
import type { World } from "../world.js";
import type { Behavior } from "./behavior.js";

export const RAIN_REACH = 0.4;
const SHOWER_SECONDS = 4.2;
const DRIFT = 0.016;
/** How much faster clouds travel while the windmill is blowing. */
const GUST = 26;
/** Band of heights (planet-space y) that clouds settle into when released. */
const LOWEST = -0.45;
const HIGHEST = 0.9;

export const cloudBehavior: Behavior<Cloud> = {
  tap(cloud, world) {
    world.emit({ type: "nudged", id: cloud.id, strength: 1 });
    if (cloud.fill < 0.12) {
      world.emit({ type: "cloud-empty", id: cloud.id });
      return;
    }
    const starting = cloud.rain <= 0;
    cloud.rain = SHOWER_SECONDS;
    if (!starting) return;
    cloud.shower = 0;
    cloud.snowing = isCold(cloud.pos);
    world.emit({ type: "rain-started", id: cloud.id });
  },
  tick(cloud, dt, world) {
    if (cloud.rain > 0) rain(cloud, dt, world);
    else refill(cloud, dt, world);
    if (!cloud.held) drift(cloud, dt * (world.gust > 0 ? GUST : 1));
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
  cloud.snowing = isCold(cloud.pos);
  if (cloud.snowing) world.settleSnow(dt);
  // Snow melts in slowly, so it waters less.
  world.water(cloud.pos, RAIN_REACH, cloud.snowing ? dt * 0.5 : dt);
  if (cloud.rain > 0 && cloud.fill > 0) return;
  cloud.rain = 0;
  cloud.fill = Math.max(0, cloud.fill);
  world.emit({
    type: "rain-stopped",
    id: cloud.id,
    at: cloud.pos,
    seconds: cloud.shower,
    snow: cloud.snowing,
  });
}

function refill(cloud: Cloud, dt: number, world: World): void {
  const overSea = world.terrain.isWater(cloud.pos);
  const before = cloud.fill;
  cloud.fill = Math.min(1, cloud.fill + dt / (overSea ? 5 : 32));
  if (overSea && before < 0.6 && cloud.fill >= 0.6) {
    world.emit({ type: "refilled", id: cloud.id });
  }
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
