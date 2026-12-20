import { BLOOM, RADIANT } from "./behaviors/flower.js";
import { GROWN } from "./behaviors/tree.js";
import type { World } from "./world.js";

/**
 * The large, lasting ways a planet can change. Each is earned by something that
 * is really there (so many flowers open, a tree grown old), is visible on the
 * planet from then on, and brings something new to play with. To add one, write
 * an entry here and teach the view what it looks like.
 */
export interface Change {
  readonly id: string;
  readonly title: string;
  /** What the player sees happen. */
  readonly story: string;
  /** What to aim for, shown before it happens. */
  readonly hint: string;
  /** What it adds to the planet from now on. */
  readonly brings: string;
  /** Progress as [have, need]. Absent when a single act brings it about. */
  readonly needs?: (world: World) => readonly [number, number];
  readonly bring?: (world: World) => void;
}

const flowersAt = (world: World, growth: number): number =>
  world.all("flower").filter((flower) => flower.growth >= growth).length;

const openLilies = (world: World): number =>
  world
    .all("flower")
    .filter(({ species, growth }) => species === "lily" && growth >= BLOOM)
    .length;

/** Quarters of the way from full grown to old, for the oldest tree. */
const treeAge = (world: World): number => {
  const oldest = Math.max(0, ...world.all("tree").map((tree) => tree.growth));
  return Math.floor(Math.max(0, oldest - GROWN) * 4 + 1e-6);
};

/** Different kinds of animals that live here; visitors do not count. */
export function residents(world: World): number {
  const kinds = new Set<string>(
    world
      .all("creature")
      .map(({ species }) => (species === "kit" ? "bunny" : species)),
  );
  if (world.all("bird").length > 0) kinds.add("bird");
  if (world.all("whale").length > 0) kinds.add("whale");
  return kinds.size;
}

export const CHANGES = [
  {
    id: "meadow",
    title: "The meadow wakes",
    story: "Wildflowers run over the hills, and a second bunny has noticed.",
    hint: "Have six flowers in bloom at once",
    brings: "Another bunny, and sunflowers among the seeds",
    needs: (world: World) => [flowersAt(world, BLOOM), 6] as const,
    bring: (world: World) => world.welcome("bunny", world.focus),
  },
  {
    id: "pond",
    title: "Life on the water",
    story: "With lilies to sit on, a frog has moved into the pond.",
    hint: "Let it rain on still water until three lilies are open",
    brings: "A frog",
    needs: (world: World) => [openLilies(world), 3] as const,
    bring: (world: World) => {
      const lily = world
        .near(world.focus, Math.PI, "flower")
        .find(({ species }) => species === "lily");
      world.welcome("frog", lily?.pos ?? world.focus);
    },
  },
  {
    id: "old-tree",
    title: "The old tree",
    story: "It has outgrown all the others, and somebody put a door in it.",
    hint: "Keep watering one full-grown tree, long after it seems done",
    brings: "Songbirds",
    needs: (world: World) => [treeAge(world), 4] as const,
    bring: (world: World) => {
      world.welcomeBird(0);
      world.welcomeBird(1);
    },
  },
  {
    id: "winter",
    title: "Winter at the top",
    story: "Snow has come to the north to stay, and a fox came with it.",
    hint: "Carry clouds to the very top of the planet and tap them there",
    brings: "A fox, and snowdrops under the snow",
    needs: (world: World) => [Math.floor(world.frost * 4 + 0.01), 4] as const,
    bring: (world: World) => world.welcome("fox", world.northernSpot()),
  },
  {
    id: "ring",
    title: "A ring of petals",
    story: "So many flowers in full glory that their petals circle the planet.",
    hint: "Have eight flowers in full glory at once",
    brings: "A ring around the planet, and one more cloud",
    needs: (world: World) => [flowersAt(world, RADIANT), 8] as const,
    bring: (world: World) => {
      const cloud = world.add({
        kind: "cloud",
        shape: 1,
        pos: world.northernSpot(),
        fill: 1,
        rain: 0,
        shower: 0,
        snowing: false,
        held: false,
      });
      world.emit({ type: "arrived", id: cloud.id });
    },
  },
  {
    id: "sea-light",
    title: "The sea keeps the light",
    story: "The star dissolved. After dark, the waves glow where they break.",
    hint: "A fallen star does not have to stay on land",
    brings: "Glowing waves every night",
  },
  {
    id: "aurora",
    title: "Northern lights",
    story: "The snow took the star in, and lit curtains over the north.",
    hint: "Snow and starlight get along",
    brings: "Northern lights every night",
  },
  {
    id: "moon",
    title: "A moon of its own",
    story: "With so much going on down here, a small moon came to watch.",
    hint: "Six kinds of animals living on one planet",
    brings: "A little moon you can touch",
    needs: (world: World) => [residents(world), 6] as const,
  },
] as const satisfies readonly Change[];

export type ChangeId = (typeof CHANGES)[number]["id"];

const IDS = new Set<string>(CHANGES.map(({ id }) => id));

export const isChangeId = (value: unknown): value is ChangeId =>
  typeof value === "string" && IDS.has(value);

/** What to call a planet, going by how much has happened to it. */
export function describePlanet(changes: number): string {
  if (changes === 0) return "A quiet planet";
  if (changes <= 2) return "A waking planet";
  if (changes <= 5) return "A lively planet";
  if (changes < CHANGES.length) return "A flourishing planet";
  return "A planet full of stories";
}
