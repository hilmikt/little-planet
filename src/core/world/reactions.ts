import { angleBetween, type Vec3 } from "../math/vec3.js";
import { BLOOM, RADIANT } from "./behaviors/flower.js";
import { GROWN } from "./behaviors/tree.js";
import { isSnowy } from "./biomes.js";
import type { Flower, FlowerVariant } from "./entities.js";
import type { EventOf, EventType, WorldEvent } from "./events.js";
import { LIMITS } from "./limits.js";
import { when, type Trigger } from "./trigger.js";
import type { World } from "./world.js";

/**
 * What happens when things meet. Behaviours say what one thing does by itself;
 * a combination of two or more is a row in this table, so new ones can be added
 * without touching either side.
 */
export interface Reaction {
  /** Says in words what the rule does. */
  readonly id: string;
  readonly on: Trigger;
  readonly then: (event: WorldEvent, world: World) => void;
}

function reaction<T extends EventType>(
  id: string,
  on: T,
  test: (event: EventOf<T>, world: World) => boolean,
  then: (event: EventOf<T>, world: World) => void,
): Reaction {
  return {
    id,
    on: when(on, test),
    then: (event, world) => then(event as EventOf<T>, world),
  };
}

const always = (): boolean => true;

const speciesOf = (id: number, world: World): string | null => {
  const entity = world.get(id);
  return entity !== undefined && "species" in entity ? entity.species : null;
};

const placeOf = (id: number, world: World): Vec3 =>
  world.get(id)?.pos ?? world.focus;

/** Colours the nearest plain bloom that suits; each flower changes only once. */
function vary(
  candidates: readonly Flower[],
  variant: FlowerVariant,
  world: World,
): void {
  const flower = candidates.find(
    (one) => one.variant === "plain" && one.growth >= BLOOM,
  );
  if (flower === undefined) return;
  flower.variant = variant;
  world.emit({ type: "varied", id: flower.id, variant });
}

/** Lets a star dissolve where it was put down, and returns where that was. */
function spendStar(id: number, world: World): Vec3 {
  const at = placeOf(id, world);
  world.remove(id);
  world.emit({ type: "star-faded", id, at });
  return at;
}

/** A star that has just been put down, in the water, in snow or on grass. */
const starLanded =
  (where: "water" | "snow" | "grass") =>
  ({ id, water }: EventOf<"landed">, world: World): boolean => {
    if (speciesOf(id, world) !== "star") return false;
    if (water) return where === "water";
    return where === (isSnowy(world, placeOf(id, world)) ? "snow" : "grass");
  };

export const REACTIONS: readonly Reaction[] = [
  // --- Weather --------------------------------------------------------------
  reaction(
    "a long shower by day leaves a rainbow",
    "rain-stopped",
    ({ seconds, snow }) => !snow && seconds >= 3,
    ({ at }, world) => world.raiseRainbow(at),
  ),
  reaction(
    "a rainbow colours a flower beneath it",
    "rainbow",
    always,
    ({ at }, world) => vary(world.near(at, 0.6, "flower"), "rainbow", world),
  ),
  reaction(
    "rain near a tree brings a mushroom",
    "rain-stopped",
    ({ seconds, snow }) => !snow && seconds >= 2,
    ({ at }, world) => {
      const tree = world
        .near(at, 0.55, "tree")
        .find(({ growth }) => growth >= 1);
      if (tree !== undefined) world.plantMushroom(tree.pos);
    },
  ),
  reaction(
    "rain on still water brings lilies",
    "rain-stopped",
    ({ seconds, snow }) => !snow && seconds >= 2,
    ({ at }, world) => {
      for (let i = 0; i < 2; i += 1) {
        const spot = world.findSpot(
          at,
          0,
          0.36,
          (pos) => world.terrain.isPond(pos) && world.isClear(pos, 0.1),
        );
        if (spot !== null) world.plantSprout(spot, "weather", "lily");
      }
    },
  ),
  reaction(
    "snow turns an open flower to frost",
    "rain-stopped",
    ({ snow }) => snow,
    ({ at }, world) =>
      vary(
        world.near(at, 0.5, "flower").filter(({ pos }) => isSnowy(world, pos)),
        "frosted",
        world,
      ),
  ),
  reaction(
    "two showers side by side make thunder",
    "rain-started",
    ({ id }, world) =>
      world
        .all("cloud")
        .some(
          (other) =>
            other.id !== id &&
            other.rain > 0 &&
            angleBetween(other.pos, placeOf(id, world)) < 0.5,
        ),
    ({ id }, world) => world.emit({ type: "thunder", at: placeOf(id, world) }),
  ),
  reaction(
    "thunder charges crystals and makes mushrooms jump up",
    "thunder",
    always,
    ({ at }, world) => {
      for (const crystal of world.keepsakes("crystal")) crystal.lit = true;
      for (let i = 0; i < 3; i += 1) world.plantMushroom(at);
    },
  ),
  reaction(
    "the windmill blows the clouds along",
    "used",
    ({ species }) => species === "windmill",
    (_event, world) => {
      world.gust = 4;
    },
  ),

  // --- After dark -----------------------------------------------------------
  reaction(
    "full glory reached at night shines like the moon",
    "grew",
    ({ stage, id }, world) =>
      world.night && stage >= RADIANT && world.get(id)?.kind === "flower",
    ({ id }, world) => {
      const flower = world.get(id);
      if (flower?.kind === "flower") vary([flower], "moonlit", world);
    },
  ),
  reaction(
    "a star put on grass grows into a starflower",
    "landed",
    starLanded("grass"),
    ({ id }, world) => {
      const at = world.nearestLand(spendStar(id, world));
      const isFree = (pos: Vec3): boolean =>
        world.terrain.isLand(pos) && world.isClear(pos, 0.07);
      const spot = isFree(at) ? at : world.findSpot(at, 0.07, 0.25, isFree);
      if (spot !== null) world.plantSprout(spot, "seed", "starflower");
    },
  ),
  reaction(
    "a star dropped in water lights up the sea",
    "landed",
    starLanded("water"),
    ({ id }, world) => {
      spendStar(id, world);
      world.change("sea-light");
    },
  ),
  reaction(
    "a star left in the snow calls the northern lights",
    "landed",
    starLanded("snow"),
    ({ id }, world) => {
      spendStar(id, world);
      world.change("aurora");
    },
  ),
  reaction(
    "a lantern lit in the dark draws wings",
    "used",
    ({ species, lit }, world) => species === "lantern" && lit && world.night,
    ({ id }, world) => {
      const lantern = world.get(id);
      if (lantern === undefined) return;
      if (world.all("butterfly").length < 2) world.welcomeButterfly(lantern);
      for (const butterfly of world.all("butterfly")) {
        butterfly.goal = id;
        butterfly.rest = 0;
      }
    },
  ),

  // --- Animals --------------------------------------------------------------
  reaction(
    "a rolling hedgehog cracks a boulder open",
    "cracked",
    always,
    ({ boulder }, world) => {
      const at = placeOf(boulder, world);
      world.remove(boulder);
      const crystal = world.leave("crystal", at);
      crystal.lit = true;
      world.emit({ type: "planted", id: crystal.id, by: "seed" });
    },
  ),
  reaction(
    "two bunnies who meet on a green planet start a family",
    "greeted",
    ({ a, b }, world) =>
      world.changes.has("meadow") &&
      speciesOf(a, world) === "bunny" &&
      speciesOf(b, world) === "bunny" &&
      world.all("creature").filter(({ species }) => species === "kit").length <
        LIMITS.kits,
    ({ a }, world) => world.welcome("kit", placeOf(a, world)),
  ),
  reaction(
    "an animal put down on a mushroom bounces",
    "landed",
    ({ id }, world) =>
      world.get(id)?.kind === "creature" &&
      world.near(placeOf(id, world), 0.11, "mushroom").length > 0,
    ({ id }, world) => {
      const mushroom = world.near(placeOf(id, world), 0.11, "mushroom")[0];
      if (mushroom === undefined) return;
      world.emit({ type: "bounced", id: mushroom.id });
      world.emit({ type: "launched", id, by: "mushroom" });
    },
  ),
  reaction(
    "a fox finds what sleeps under the snow",
    "pounced",
    ({ at }, world) => isSnowy(world, at),
    ({ at }, world) => void world.plantSprout(at, "seed", "snowdrop"),
  ),
  reaction(
    "the whale takes fruit that falls in the sea",
    "landed",
    ({ id, water }, world) =>
      water &&
      world.get(id)?.kind === "fruit" &&
      world.near(placeOf(id, world), 1, "whale").length > 0,
    ({ id }, world) => {
      const whale = world.near(placeOf(id, world), 1, "whale")[0];
      if (whale === undefined) return;
      world.remove(id);
      world.emit({ type: "fed", id: whale.id });
    },
  ),
  reaction(
    "a shell calls the whale",
    "used",
    ({ species }) => species === "shell",
    ({ id }, world) => {
      const whale = world.all("whale")[0];
      if (whale === undefined) return;
      // As close as something this size can come.
      whale.call = world.findSpot(placeOf(id, world), 0.15, 0.8, (pos) =>
        world.terrain.isDeepWater(pos),
      );
      whale.listening = 24;
    },
  ),
  reaction(
    "birds carry tree seeds",
    "perched",
    ({ id }, world) => world.get(id)?.kind === "bird" && world.random() < 0.1,
    ({ on }, world) => {
      const tree = world.get(on);
      if (tree?.kind !== "tree" || tree.growth < GROWN) return;
      const spot = world.findGround(tree.pos, 0.3, 0.6);
      if (spot !== null) world.plantSapling(spot, tree.species);
    },
  ),
  reaction(
    "the little moon tugs at everyone who is awake",
    "moon-touched",
    always,
    (_event, world) => {
      for (const { id, mode } of world.all("creature")) {
        if (mode !== "held" && mode !== "swim" && mode !== "sleep") {
          world.emit({ type: "launched", id, by: "moon" });
        }
      }
    },
  ),
];
