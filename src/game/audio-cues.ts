import type {
  AudioService,
  SoundName,
} from "../core/services/audio-service.js";
import type {
  CreatureSpecies,
  Flower,
  FlowerSpecies,
  KeepsakeSpecies,
} from "../core/world/entities.js";
import type { WorldEvent } from "../core/world/events.js";
import type { World } from "../core/world/world.js";

/** Each kind of flower sings in its own register. */
const REGISTER: Record<FlowerSpecies, number> = {
  moonbell: 2,
  poppy: 5,
  tulip: 7,
  daisy: 10,
  sunflower: 0,
  snowdrop: 12,
  lily: 6,
  starflower: 14,
};

const voiceOf = (flower: Flower): number =>
  REGISTER[flower.species] + (flower.id % 3);

/** What an animal has to say when it is touched. */
const CALLS: Record<CreatureSpecies, SoundName> = {
  bunny: "hop",
  kit: "hop",
  hedgehog: "roll",
  frog: "croak",
  fox: "yip",
};

const KEEPSAKE_SOUNDS: Record<KeepsakeSpecies, SoundName> = {
  crystal: "crystal",
  shell: "shell",
  snowman: "puff",
  star: "chime",
  lantern: "switch",
  windmill: "wind",
  cottage: "knock",
};

function callOf(id: number, world: World): SoundName {
  const one = world.get(id);
  if (one?.kind === "bird") return "birdsong";
  if (one?.kind === "butterfly") return "flutter";
  return one?.kind === "creature" ? CALLS[one.species] : "hop";
}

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
    case "pounced":
    case "arrived":
    case "sang":
      return audio.play(callOf(event.id, world));
    case "launched":
      return audio.play("hop", { delay: 0.1 });
    case "rain-stopped":
      return event.snow ? audio.play("snow") : undefined;
    case "refilled":
      return audio.play("ripple");
    case "thunder":
      return audio.play("thunder");
    case "varied":
      return audio.play("crystal", { delay: 0.2 });
    case "cracked":
      return audio.play("bonk");
    case "used":
      return audio.play(KEEPSAKE_SOUNDS[event.species]);
    case "fed":
      return audio.play("munch");
    case "answered":
      return audio.play("whale");
    case "star-fell":
      return audio.play("star");
    case "star-faded":
      return audio.play("crystal");
    case "moon-touched":
      return audio.play("moon");
    case "changed":
      return audio.play("change", { delay: 0.2 });
    case "wish-granted":
      return audio.play("wish", { delay: 0.7 });
    case "given":
      return audio.play("gift", { delay: 1.1 });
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
