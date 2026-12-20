import type { AudioService } from "../core/services/audio-service.js";
import type { Flower, FlowerSpecies } from "../core/world/entities.js";
import type { WorldEvent } from "../core/world/events.js";
import type { World } from "../core/world/world.js";

/** Each kind of flower sings in its own register. */
const REGISTER: Record<FlowerSpecies, number> = {
  moonbell: 2,
  poppy: 5,
  tulip: 7,
  daisy: 10,
};

const voiceOf = (flower: Flower): number =>
  REGISTER[flower.species] + (flower.id % 3);

/** Plays the audible side of something that happened in the world. */
export function playCue(
  event: WorldEvent,
  world: World,
  audio: AudioService,
): void {
  switch (event.type) {
    case "chimed": {
      const flower = world.get(event.id);
      if (flower?.kind !== "flower") return;
      audio.play("chime", { pitch: voiceOf(flower), delay: event.delay });
      return;
    }
    case "grew":
      return audio.play(event.stage >= 2 ? "bloom" : "grow");
    case "planted":
      return audio.play("grow");
    case "shaken":
      return audio.play("leaves");
    case "ground-touched":
      return audio.play(event.water ? "ripple" : "pat");
    case "rain-started":
      return audio.play("rain");
    case "cloud-empty":
      return audio.play("puff");
    case "nudged":
      return event.strength >= 0.6 ? audio.play("puff") : undefined;
    case "hopped":
      return audio.play("hop");
    case "rolled":
      return audio.play("roll");
    case "bonked":
      return audio.play("bonk");
    case "ate":
      return audio.play("munch");
    case "greeted":
      return audio.play("greet");
    case "lifted":
      return audio.play("lift");
    case "landed":
      return audio.play("land");
    case "fruit-fell":
      return audio.play("land", { delay: 0.35 });
    case "splashed":
    case "shook-dry":
      return audio.play("splash");
    case "spouted":
      return audio.play("whale");
    case "bounced":
      return audio.play("boing");
    case "fluttered":
      return audio.play("flutter");
    case "rainbow":
      return audio.play("rainbow", { delay: 0.3 });
    case "day-changed":
      audio.setMood(event.night ? "night" : "day");
      return audio.play(event.night ? "dusk" : "dawn");
    case "discovered":
      return audio.play("discover", { delay: 0.45 });
    default:
  }
}
