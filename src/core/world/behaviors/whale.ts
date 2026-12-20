import {
  angleBetween,
  cross,
  dot,
  tangentTowards,
  travel,
  turn,
} from "../../math/vec3.js";
import type { Whale } from "../entities.js";
import type { Behavior } from "./behavior.js";

export const SPRAY_REACH = 0.72;
const SPEED = 0.05;
const LOOK_AHEAD = 0.24;
const TURNS = [0, 0.3, -0.3, 0.7, -0.7, 1.2, -1.2, 1.9, -1.9, Math.PI] as const;

export const whaleBehavior: Behavior<Whale> = {
  tap(whale, world) {
    if (whale.breath > 0) {
      world.emit({ type: "nudged", id: whale.id, strength: 0.7 });
      return;
    }
    whale.breath = 1.6;
    world.emit({ type: "spouted", id: whale.id });
    world.water(whale.pos, SPRAY_REACH, 1.3);
  },
  tick(whale, dt, world) {
    const { terrain } = world;
    whale.breath = Math.max(0, whale.breath - dt);
    whale.listening = Math.max(0, whale.listening - dt);
    if (whale.call !== null) {
      const there = angleBetween(whale.pos, whale.call) < 0.35;
      if (there) world.emit({ type: "answered", id: whale.id });
      if (there || whale.listening === 0) whale.call = null;
    }

    let sway = Math.sin(world.time * 0.21 + whale.id) * 0.22 * dt;
    if (whale.call !== null) {
      const wish = tangentTowards(whale.pos, whale.call);
      const side = dot(cross(whale.pos, whale.heading), wish);
      sway = Math.max(-1, Math.min(1, side * 3)) * 0.9 * dt;
    }
    const ahead = turn(whale.heading, whale.pos, sway);
    const open = TURNS.find((bearing) =>
      terrain.isDeepWater(
        travel(whale.pos, turn(ahead, whale.pos, bearing), LOOK_AHEAD).pos,
      ),
    );
    // Turn gradually, as something this heavy would.
    const steer = Math.max(-1, Math.min(1, open ?? 1)) * 0.9 * dt;
    whale.heading = turn(ahead, whale.pos, steer);
    const pace = whale.call === null ? SPEED : SPEED * 3;
    const next = travel(whale.pos, whale.heading, pace * dt);
    if (!terrain.isDeepWater(next.pos)) return;
    whale.pos = next.pos;
    whale.heading = next.heading;
  },
};
