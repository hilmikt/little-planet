import { angleBetween } from "../math/vec3.js";
import { BLOOM, RADIANT } from "./behaviors/flower.js";
import { GROWN, MAX_FRUIT } from "./behaviors/tree.js";
import { isSnowy } from "./biomes.js";
import { CHANGES, type Change } from "./changes.js";
import { DISCOVERIES, type Discovery } from "./discoveries.js";
import type { KeepsakeSpecies } from "./entities.js";
import type { WorldEvent } from "./events.js";
import { LIMITS } from "./limits.js";
import { nameOf } from "./names.js";
import { when, type Trigger } from "./trigger.js";
import type { World } from "./world.js";

export type WishCategory =
  "planet" | "garden" | "weather" | "animals" | "night" | "home" | "wonder";

/**
 * A kind of wish. `variants` looks at the planet as it is and lists what could
 * be asked for: which tulips still have to open, which two animals have not
 * met. Nothing is ever asked for that is not there.
 */
export interface WishTemplate {
  readonly id: string;
  readonly category: WishCategory;
  /** Everything that could be asked for now; [""] when there is only one way. */
  readonly variants: (world: World) => readonly string[];
  readonly text: (variant: string) => string;
  readonly counts: Trigger;
  /** How often it has to happen. */
  readonly goal?: number;
  /** Progress read from the planet itself instead of counted. */
  readonly measure?: (
    world: World,
    variant: string,
  ) => readonly [number, number];
}

/** One wish the player has been given. */
export interface Wish {
  readonly template: string;
  readonly variant: string;
  count: number;
}

export const keyOf = ({ template, variant }: Omit<Wish, "count">): string =>
  `${template}:${variant}`;

const only = (possible: boolean): readonly string[] => (possible ? [""] : []);

const unique = (values: readonly string[]): readonly string[] => [
  ...new Set(values),
];

const speciesOf = (world: World, id: number): string => {
  const entity = world.get(id);
  return entity !== undefined && "species" in entity ? entity.species : "";
};

const pair = (a: string, b: string): string => [a, b].sort().join("+");

const hasCloud = (world: World): boolean => world.all("cloud").length > 0;

const hasFruit = (world: World): boolean =>
  world.all("fruit").length > 0 ||
  world.all("tree").some(({ fruit }) => fruit > 0);

// Widened on purpose: the optional members are only on some entries.
const changes: readonly Change[] = CHANGES;
const discoveries: readonly Discovery[] = DISCOVERIES;
const titles = new Map(discoveries.map((one) => [one.id, one.hint]));

export const WISHES: readonly WishTemplate[] = [
  {
    id: "change",
    category: "planet",
    variants: (world) =>
      changes
        .filter(({ id, needs }) => {
          if (needs === undefined || world.changes.has(id as never)) {
            return false;
          }
          const [have, need] = needs(world);
          // Only once it has come within sight.
          return have / need >= 0.25;
        })
        .map(({ id }) => id),
    text: (id) => changes.find((change) => change.id === id)?.hint ?? "",
    counts: when("changed", ({ change }, _world, id) => change === id),
    measure: (world, id) =>
      changes.find((change) => change.id === id)?.needs?.(world) ?? [0, 1],
  },

  // --- Garden ---------------------------------------------------------------
  {
    id: "bloom",
    category: "garden",
    variants: (world) =>
      unique(
        world
          .all("flower")
          .filter(({ growth }) => growth < BLOOM)
          .map(({ species }) => species),
      ),
    text: (species) => `Help a ${nameOf(species)} into bloom`,
    counts: when(
      "grew",
      ({ id, stage }, world, species) =>
        stage >= BLOOM && speciesOf(world, id) === species,
    ),
  },
  {
    id: "glory",
    category: "garden",
    variants: (world) =>
      hasCloud(world)
        ? unique(
            world
              .all("flower")
              .filter(({ growth }) => growth >= BLOOM && growth < RADIANT)
              .map(({ species }) => species),
          )
        : [],
    text: (species) => `Let it rain on an open ${nameOf(species)}`,
    counts: when(
      "grew",
      ({ id, stage }, world, species) =>
        stage >= RADIANT && speciesOf(world, id) === species,
    ),
  },
  {
    id: "unearth",
    category: "garden",
    goal: 2,
    variants: (world) => only(world.all("flower").length <= LIMITS.flowers - 4),
    text: () => "Pat the grass until two more sprouts come up",
    counts: when(
      "planted",
      ({ by, id }, world) => by === "pat" && world.get(id)?.kind === "flower",
    ),
  },
  {
    id: "choir",
    category: "garden",
    variants: (world) =>
      only(
        world.all("flower").filter(({ growth }) => growth >= BLOOM).length >= 8,
      ),
    text: () => "Find a spot where five flowers sing together",
    counts: when("sang-together", ({ size }) => size >= 5),
  },
  {
    id: "snow-garden",
    category: "garden",
    variants: (world) => only(world.frost > 0.6),
    text: () => "Help a flower bloom in the snow",
    counts: when("grew", ({ id, stage }, world) => {
      const flower = world.get(id);
      return (
        stage === BLOOM &&
        flower?.kind === "flower" &&
        isSnowy(world, flower.pos)
      );
    }),
  },

  // --- Weather --------------------------------------------------------------
  {
    id: "water-tree",
    category: "weather",
    variants: (world) =>
      hasCloud(world)
        ? unique(
            world
              .all("tree")
              .filter(
                ({ fruit, growth }) => growth < GROWN || fruit < MAX_FRUIT,
              )
              .map(({ species }) => species),
          )
        : [],
    text: (species) => `Give the ${nameOf(species)} some rain`,
    counts: when(
      "rain-stopped",
      ({ at, seconds }, world, species) =>
        seconds >= 2 &&
        world.near(at, 0.42, "tree").some((tree) => tree.species === species),
    ),
  },
  {
    id: "rainbow",
    category: "weather",
    variants: (world) => only(hasCloud(world) && !world.night),
    text: () => "Hang a rainbow over the planet",
    counts: when("rainbow"),
  },
  {
    id: "snowfall",
    category: "weather",
    goal: 2,
    variants: (world) => only(hasCloud(world) && world.frost < 1),
    text: () => "Let it snow at the top of the world, twice",
    counts: when("rain-stopped", ({ snow }) => snow),
  },
  {
    id: "refill",
    category: "weather",
    variants: (world) =>
      only(world.all("cloud").some(({ fill }) => fill < 0.4)),
    text: () => "Take an empty cloud out to sea for a drink",
    counts: when("refilled"),
  },
  {
    id: "thunder",
    category: "weather",
    variants: (world) =>
      only(world.all("cloud").filter(({ fill }) => fill > 0.3).length >= 2),
    text: () => "Let two clouds rain side by side",
    counts: when("thunder"),
  },

  // --- Animals --------------------------------------------------------------
  {
    id: "feed",
    category: "animals",
    variants: (world) =>
      hasFruit(world) && !world.night
        ? unique(
            world
              .all("creature")
              .map(({ species }) => species)
              .filter((species) => species !== "frog"),
          )
        : [],
    text: (species) => `Find a snack for the ${nameOf(species)}`,
    counts: when(
      "ate",
      ({ id }, world, species) => speciesOf(world, id) === species,
    ),
  },
  {
    id: "introduce",
    category: "animals",
    variants: (world) => {
      const kinds = unique(world.all("creature").map(({ species }) => species));
      return kinds.flatMap((a, i) => kinds.slice(i + 1).map((b) => pair(a, b)));
    },
    text: (variant) => {
      const [a = "", b = ""] = variant.split("+");
      return `Introduce the ${nameOf(a)} to the ${nameOf(b)}`;
    },
    counts: when(
      "greeted",
      ({ a, b }, world, variant) =>
        pair(speciesOf(world, a), speciesOf(world, b)) === variant,
    ),
  },
  {
    id: "mushroom-ride",
    category: "animals",
    variants: (world) =>
      world.all("mushroom").length > 0
        ? unique(world.all("creature").map(({ species }) => species))
        : [],
    text: (species) => `Put the ${nameOf(species)} down on a mushroom`,
    counts: when(
      "launched",
      ({ id, by }, world, species) =>
        by === "mushroom" && speciesOf(world, id) === species,
    ),
  },
  {
    id: "whale-snack",
    category: "animals",
    variants: (world) => only(hasFruit(world) && world.all("whale").length > 0),
    text: () => "Drop some fruit in the sea near the whale",
    counts: when("fed"),
  },
  {
    id: "birdsong",
    category: "animals",
    goal: 3,
    variants: (world) => only(world.all("bird").length > 0),
    text: () => "Ask the songbirds for three songs",
    counts: when("sang"),
  },

  // --- Night ----------------------------------------------------------------
  {
    id: "bedtime",
    category: "night",
    goal: 2,
    variants: (world) =>
      only(!world.night && world.all("creature").length >= 2),
    text: () => "Put the planet to bed and watch two animals fall asleep",
    counts: when("fell-asleep"),
  },
  {
    id: "star",
    category: "night",
    variants: () => [""],
    text: () => "Stay up late and pick up a fallen star",
    counts: when("lifted", ({ id }, world) => speciesOf(world, id) === "star"),
  },
  {
    id: "night-bloom",
    category: "night",
    variants: (world) =>
      only(
        hasCloud(world) &&
          world
            .all("flower")
            .some(
              ({ growth, variant }) =>
                growth >= BLOOM && growth < RADIANT && variant === "plain",
            ),
      ),
    text: () => "Water an open flower by moonlight",
    counts: when("varied", ({ variant }) => variant === "moonlit"),
  },
  {
    id: "light",
    category: "night",
    variants: (world) =>
      (["lantern", "cottage", "crystal"] as const).filter(
        (species) => world.keepsakes(species).length > 0,
      ),
    text: (species) => `Light the ${nameOf(species)} after dark`,
    counts: when(
      "used",
      ({ species, lit }, world, variant) =>
        world.night && lit && species === variant,
    ),
  },

  // --- Home -----------------------------------------------------------------
  {
    id: "arrange",
    category: "home",
    variants: (world) =>
      unique(
        world
          .all("keepsake")
          .map(({ species }) => species)
          .filter((species) => species !== "star"),
      ),
    text: (species) => `Find a nicer place for the ${nameOf(species)}`,
    counts: when(
      "landed",
      ({ id }, world, species) => speciesOf(world, id) === species,
    ),
  },
  {
    id: "neighbours",
    category: "home",
    variants: (world) => {
      const kinds = unique(
        world
          .all("keepsake")
          .map(({ species }) => species)
          .filter((species) => species !== "star"),
      );
      return kinds.flatMap((a, i) => kinds.slice(i + 1).map((b) => pair(a, b)));
    },
    text: (variant) => {
      const [a = "", b = ""] = variant.split("+");
      return `Put the ${nameOf(a)} next to the ${nameOf(b)}`;
    },
    counts: when("landed", ({ id }, world, variant) => {
      const moved = world.get(id);
      if (moved?.kind !== "keepsake") return false;
      return world
        .all("keepsake")
        .some(
          (other) =>
            other !== moved &&
            pair(moved.species, other.species) === variant &&
            angleBetween(moved.pos, other.pos) < 0.3,
        );
    }),
  },

  // --- Wonders: the journal's own hints -------------------------------------
  {
    id: "find",
    category: "wonder",
    variants: (world) =>
      discoveries
        .filter(
          ({ id, within }) =>
            !world.discoveries.has(id as never) && within?.(world) !== false,
        )
        .map(({ id }) => id),
    text: (id) => titles.get(id) ?? "",
    counts: when("discovered", ({ discovery }, _world, id) => discovery === id),
  },
];

const templates = new Map(WISHES.map((template) => [template.id, template]));

export const templateOf = (wish: Wish): WishTemplate | undefined =>
  templates.get(wish.template);

/** What granted wishes bring, besides something growing nearby. */
export const GIFTS: readonly {
  readonly after: number;
  readonly species: KeepsakeSpecies;
}[] = [
  { after: 2, species: "lantern" },
  { after: 5, species: "windmill" },
  { after: 9, species: "cottage" },
];

const MAX_ACTIVE = 3;
/** Wishes that were set aside are not offered again for this many others. */
const MEMORY = 9;

/**
 * The wishes being worked on. Keeps up to three from different categories,
 * never repeats one that was granted, and drops any that can no longer happen.
 */
export class WishList {
  public active: Wish[] = [];
  /** Keys of everything granted on this planet. */
  public readonly granted = new Set<string>();
  private setAside: string[] = [];
  private pause = 0;

  public tick(dt: number, world: World): void {
    this.pause -= dt;
    if (this.pause > 0) return;
    this.pause = 1.5;
    this.refresh(world);
  }

  /** Looks at the planet again: drops what became impossible and fills up. */
  public refresh(world: World): void {
    this.active = this.active.filter((wish) => isPossible(wish, world));
    while (this.active.length < MAX_ACTIVE) {
      const next = this.think(world);
      if (next === null) return;
      this.active.push(next);
    }
  }

  /** Replaces all current wishes with others that suit the planet now. */
  public suggestOthers(world: World): void {
    const before = this.active;
    this.setAside = [...this.setAside, ...before.map(keyOf)].slice(-MEMORY);
    this.active = [];
    this.refresh(world);
    // With nothing else to wish for, the old ones are better than none.
    if (this.active.length === 0) {
      this.active = before.filter((wish) => isPossible(wish, world));
    }
  }

  public handle(event: WorldEvent, world: World): void {
    for (const wish of [...this.active]) {
      const template = templateOf(wish);
      if (template === undefined) continue;
      if (!template.counts.matches(event, world, wish.variant)) continue;
      wish.count += 1;
      if (wish.count >= (template.goal ?? 1)) this.grant(wish, world);
    }
  }

  /** The next thing to look forward to, and how many more wishes it takes. */
  public get nextGift(): { species: KeepsakeSpecies; left: number } | null {
    const next = GIFTS.find(({ after }) => after > this.granted.size);
    if (next === undefined) return null;
    return { species: next.species, left: next.after - this.granted.size };
  }

  private grant(wish: Wish, world: World): void {
    const key = keyOf(wish);
    if (this.granted.has(key)) return;
    this.granted.add(key);
    this.active = this.active.filter((other) => other !== wish);
    // A moment to enjoy it before the next one comes to mind.
    this.pause = 4;
    world.emit({ type: "wish-granted", key });
    const gift = GIFTS.find(({ after }) => after === this.granted.size);
    if (gift !== undefined) {
      const { id } = world.leave(gift.species, world.focus);
      world.emit({ type: "given", id });
      return;
    }
    const spot = world.findGround(world.focus, 0.08, 0.5);
    if (spot !== null) world.plantSprout(spot, "gift");
  }

  private think(world: World): Wish | null {
    const taken = new Set(this.active.map(keyOf));
    const busy = new Set(this.active.map((wish) => templateOf(wish)?.category));
    const options = WISHES.map((template) => ({
      template,
      variants: template.variants(world).filter((variant) => {
        const key = keyOf({ template: template.id, variant });
        return (
          !this.granted.has(key) &&
          !taken.has(key) &&
          !this.setAside.includes(key)
        );
      }),
    })).filter(({ variants }) => variants.length > 0);
    // Something different from the others, if there is any choice.
    const fresh = options.filter(
      ({ template }) => !busy.has(template.category),
    );
    const pool = fresh.length > 0 ? fresh : options;
    const categories = unique(pool.map(({ template }) => template.category));
    const category = pick(categories, world);
    const chosen = pick(
      pool.filter(({ template }) => template.category === category),
      world,
    );
    const variant = pick(chosen?.variants ?? [], world);
    if (chosen === undefined || variant === undefined) return null;
    return { template: chosen.template.id, variant, count: 0 };
  }
}

function pick<T>(from: readonly T[], world: World): T | undefined {
  return from[Math.floor(world.random() * from.length)];
}

export function isPossible(wish: Wish, world: World): boolean {
  const variants = templateOf(wish)?.variants(world) ?? [];
  // Once begun, a wish stays until it is granted.
  return wish.count > 0 || variants.includes(wish.variant);
}

export function describeWish(
  wish: Wish,
  world: World,
): { readonly text: string; readonly have: number; readonly need: number } {
  const template = templateOf(wish);
  if (template === undefined) return { text: "", have: 0, need: 1 };
  const [have, need] = template.measure?.(world, wish.variant) ?? [
    wish.count,
    template.goal ?? 1,
  ];
  return {
    text: template.text(wish.variant),
    have: Math.min(have, need),
    need,
  };
}
