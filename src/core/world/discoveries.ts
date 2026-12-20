import { BLOOM, RADIANT } from "./behaviors/flower.js";
import { OLD } from "./behaviors/tree.js";
import type { ChangeId } from "./changes.js";
import type {
  CreatureSpecies,
  FlowerSpecies,
  FlowerVariant,
  KeepsakeSpecies,
  TreeSpecies,
} from "./entities.js";
import { when, type Trigger } from "./trigger.js";
import type { World } from "./world.js";

export const CATEGORIES = [
  { id: "plants", title: "Plants" },
  { id: "animals", title: "Animals" },
  { id: "sky", title: "Sky and weather" },
  { id: "finds", title: "Finds" },
  { id: "moments", title: "Moments" },
] as const;

export type Category = (typeof CATEGORIES)[number]["id"];

/**
 * One entry in the journal. Entries register themselves: `on` says which events
 * count, and the world checks every event against the ones still missing.
 */
export interface Discovery {
  readonly id: string;
  readonly category: Category;
  readonly title: string;
  /** Written in the journal once found. */
  readonly note: string;
  /** Shown before it is found: a nudge, never an instruction. */
  readonly hint: string;
  readonly on: readonly Trigger[];
  /** Whether the player could bring it about now. Absent when always. */
  readonly within?: (world: World) => boolean;
}

// --- Triggers used more than once -------------------------------------------

const speciesOf = (world: World, id: number): string | null => {
  const entity = world.get(id);
  return entity !== undefined && "species" in entity ? entity.species : null;
};

const kindOf = (world: World, id: number): string | undefined =>
  world.get(id)?.kind;

/** It came into bloom, or was touched while in bloom. */
const inBloom = (species: FlowerSpecies): readonly Trigger[] => [
  when(
    "grew",
    ({ id, stage }, world) =>
      stage >= BLOOM && speciesOf(world, id) === species,
  ),
  when(
    "chimed",
    ({ id, delay }, world) => delay === 0 && speciesOf(world, id) === species,
  ),
];

const varied = (variant: FlowerVariant): readonly Trigger[] => [
  when("varied", (event) => event.variant === variant),
];

const shaken = (species: TreeSpecies): readonly Trigger[] => [
  when("shaken", ({ id }, world) => {
    const tree = world.get(id);
    return (
      tree?.kind === "tree" && tree.species === species && tree.growth >= 1
    );
  }),
];

/** Touched or carried by the player. */
const met = (species: CreatureSpecies): readonly Trigger[] =>
  (["hopped", "rolled", "lifted", "pounced"] as const).map((type) =>
    when(type, ({ id }, world) => speciesOf(world, id) === species),
  );

const found = (species: KeepsakeSpecies): readonly Trigger[] =>
  (["planted", "given"] as const).map((type) =>
    when(type, ({ id }, world) => speciesOf(world, id) === species),
  );

const changed = (change: ChangeId): readonly Trigger[] => [
  when("changed", (event) => event.change === change),
];

/** Comes as the result of something else, so nobody can be asked for it. */
const never = (): boolean => false;

const isGiven = (world: World, species: KeepsakeSpecies): boolean =>
  world.keepsakes(species).length > 0;

// --- The journal ------------------------------------------------------------

export const DISCOVERIES = [
  // Plants
  {
    id: "tulip",
    category: "plants",
    title: "Tulip",
    note: "Opens first and is pleased about it.",
    hint: "A pink one, with its petals held close",
    on: inBloom("tulip"),
  },
  {
    id: "daisy",
    category: "plants",
    title: "Daisy",
    note: "Will grow almost anywhere, even behind a beach.",
    hint: "White petals around a small sun",
    on: inBloom("daisy"),
  },
  {
    id: "poppy",
    category: "plants",
    title: "Poppy",
    note: "Looks as warm as it is.",
    hint: "Orange, and a little crumpled",
    on: inBloom("poppy"),
  },
  {
    id: "moonbell",
    category: "plants",
    title: "Moonbell",
    note: "Hangs its head by day and glows after dark.",
    hint: "Violet bells on a bent stem",
    on: inBloom("moonbell"),
  },
  {
    id: "sunflower",
    category: "plants",
    title: "Sunflower",
    note: "Came with the waking meadow. Taller than the bunnies.",
    hint: "Only grows once the meadow has woken up",
    on: inBloom("sunflower"),
    within: (world) => world.changes.has("meadow"),
  },
  {
    id: "lily",
    category: "plants",
    title: "Water lily",
    note: "Rain on still water is all it asks for.",
    hint: "Some flowers would rather float",
    on: inBloom("lily"),
  },
  {
    id: "snowdrop",
    category: "plants",
    title: "Snowdrop",
    note: "Waits under the snow until somebody digs.",
    hint: "Something sleeps under the snow",
    on: inBloom("snowdrop"),
    within: (world) => world.frost > 0.4,
  },
  {
    id: "starflower",
    category: "plants",
    title: "Starflower",
    note: "Grew from a fallen star. It remembers the sky.",
    hint: "What if you planted a star?",
    on: inBloom("starflower"),
  },
  {
    id: "radiant",
    category: "plants",
    title: "In full glory",
    note: "A bloom that got all the rain it wanted.",
    hint: "An open flower can still be thirsty",
    on: [
      when(
        "grew",
        ({ id, stage }, world) =>
          stage >= RADIANT && kindOf(world, id) === "flower",
      ),
    ],
  },
  {
    id: "rainbow-petals",
    category: "plants",
    title: "Rainbow petals",
    note: "It was looking up when the rainbow came out.",
    hint: "Stand an open flower under a rainbow",
    on: varied("rainbow"),
  },
  {
    id: "moonlit",
    category: "plants",
    title: "Moonlit bloom",
    note: "Reached full glory in the dark, and kept the moonlight.",
    hint: "Water an open flower at night",
    on: varied("moonlit"),
  },
  {
    id: "frosted",
    category: "plants",
    title: "Frost flower",
    note: "Snowed on in full bloom. It does not seem to mind.",
    hint: "An open flower, snow below it and snow above it",
    on: varied("frosted"),
    within: (world) => world.frost > 0.4,
  },
  {
    id: "apple-tree",
    category: "plants",
    title: "Apple tree",
    note: "Round, sturdy and generous.",
    hint: "Green and round, with something red in it",
    on: shaken("round"),
  },
  {
    id: "cherry-tree",
    category: "plants",
    title: "Cherry tree",
    note: "In blossom all year. Nobody has told it.",
    hint: "The pink one",
    on: shaken("blossom"),
  },
  {
    id: "pine-tree",
    category: "plants",
    title: "Pine tree",
    note: "Does not mind the cold.",
    hint: "Likes it up north",
    on: shaken("pine"),
  },
  {
    id: "old-tree",
    category: "plants",
    title: "The old tree",
    note: "There is a light on in the evening. Nobody has seen who lives there.",
    hint: "What if you just kept watering?",
    on: [
      when(
        "grew",
        ({ id, stage }, world) => stage >= OLD && kindOf(world, id) === "tree",
      ),
    ],
    within: never,
  },
  {
    id: "mushrooms",
    category: "plants",
    title: "After the rain",
    note: "Mushrooms, where a tree kept the ground damp.",
    hint: "Look around the trees when it clears",
    on: [when("planted", ({ id }, world) => kindOf(world, id) === "mushroom")],
  },
  {
    id: "glowcaps",
    category: "plants",
    title: "Glowing spores",
    note: "By night a tapped mushroom puffs out light.",
    hint: "Mushrooms are different after dark",
    on: [
      when(
        "bounced",
        ({ id }, world) => world.night && kindOf(world, id) === "mushroom",
      ),
    ],
  },

  // Animals
  {
    id: "bunny",
    category: "animals",
    title: "Bunny",
    note: "There is a clover growing between its ears.",
    hint: "It hops, and has long ears",
    on: met("bunny"),
  },
  {
    id: "kit",
    category: "animals",
    title: "Bunny kit",
    note: "Follows a grown-up everywhere, two hops behind.",
    hint: "When two bunnies get along",
    on: [
      when("arrived", ({ id }, world) => speciesOf(world, id) === "kit"),
      ...met("kit"),
    ],
    within: (world) => world.changes.has("meadow"),
  },
  {
    id: "hedgehog",
    category: "animals",
    title: "Hedgehog",
    note: "Small flowers have taken root in its spines.",
    hint: "Prickly, but friendly",
    on: met("hedgehog"),
  },
  {
    id: "frog",
    category: "animals",
    title: "Frog",
    note: "Knows every lily on the planet by name.",
    hint: "Will move in when there is somewhere to sit",
    on: met("frog"),
    within: (world) => world.has("frog"),
  },
  {
    id: "fox",
    category: "animals",
    title: "Snow fox",
    note: "Listens first. Then jumps.",
    hint: "Comes with the winter",
    on: met("fox"),
    within: (world) => world.has("fox"),
  },
  {
    id: "bird",
    category: "animals",
    title: "Songbird",
    note: "Never sits in the same tree twice in a row.",
    hint: "Would like a really old tree",
    on: [when("sang")],
    within: (world) => world.all("bird").length > 0,
  },
  {
    id: "visitors",
    category: "animals",
    title: "Butterfly",
    note: "Came for the flowers. Carries a lantern at night.",
    hint: "Glorious flowers get noticed",
    on: [when("arrived", ({ id }, world) => kindOf(world, id) === "butterfly")],
  },
  {
    id: "spout",
    category: "animals",
    title: "Whale",
    note: "Carries a small island about. Waters the coast when greeted.",
    hint: "Say hello to whoever is in the bay",
    on: [when("spouted")],
  },

  // Sky and weather
  {
    id: "rain",
    category: "sky",
    title: "Rain on request",
    note: "Clouds were only holding it in.",
    hint: "Clouds do not need much persuading",
    on: [when("rain-started")],
  },
  {
    id: "rainbow",
    category: "sky",
    title: "Rainbow",
    note: "Follows a long shower on a bright day.",
    hint: "A long shower on a bright day",
    on: [when("rainbow")],
  },
  {
    id: "snow",
    category: "sky",
    title: "First snow",
    note: "At the top of the planet, rain comes down white.",
    hint: "It must be cold at the very top",
    on: [when("rain-stopped", ({ snow }) => snow)],
  },
  {
    id: "storm",
    category: "sky",
    title: "Thunder",
    note: "Two clouds had something to say at the same time.",
    hint: "One raincloud is quiet. Two are not",
    on: [when("thunder")],
  },
  {
    id: "night",
    category: "sky",
    title: "Nightfall",
    note: "The sun does not mind being poked.",
    hint: "Try the sun",
    on: [when("day-changed", ({ night }) => night)],
  },
  {
    id: "starfall",
    category: "sky",
    title: "Fallen star",
    note: "Still warm. It can be carried, and planted, and more.",
    hint: "Stay up late and watch the sky",
    on: [when("lifted", ({ id }, world) => speciesOf(world, id) === "star")],
  },
  {
    id: "sea-light",
    category: "sky",
    title: "Glowing sea",
    note: "A star went for a swim and left its light behind.",
    hint: "Stars and salt water",
    on: changed("sea-light"),
  },
  {
    id: "aurora",
    category: "sky",
    title: "Northern lights",
    note: "The snow keeps the star now, and shows it every night.",
    hint: "Stars and snow",
    on: changed("aurora"),
    within: (world) => world.frost > 0.4,
  },
  {
    id: "ring",
    category: "sky",
    title: "Petal ring",
    note: "More petals than the ground could hold.",
    hint: "When nearly everything is in full glory",
    on: changed("ring"),
    within: never,
  },
  {
    id: "little-moon",
    category: "sky",
    title: "The little moon",
    note: "Tap it, and everyone feels a little lighter.",
    hint: "Somebody is waiting for a fuller house",
    on: [when("moon-touched")],
    within: (world) => world.changes.has("moon"),
  },

  // Finds
  {
    id: "buried",
    category: "finds",
    title: "Under the grass",
    note: "Three pats, and something was there all along.",
    hint: "Keep patting the same spot",
    on: [
      when(
        "planted",
        ({ id, by }, world) => by === "pat" && kindOf(world, id) === "flower",
      ),
    ],
  },
  {
    id: "fruit",
    category: "finds",
    title: "Fallen fruit",
    note: "Somebody will be along for it.",
    hint: "Give a grown tree a shake",
    on: [when("fruit-fell")],
  },
  {
    id: "shell",
    category: "finds",
    title: "Shell",
    note: "Hold it up and the sea answers.",
    hint: "Keep patting, but on a beach",
    on: found("shell"),
  },
  {
    id: "crystal",
    category: "finds",
    title: "Crystal",
    note: "Was inside a boulder the whole time.",
    hint: "Boulders are only hard on the outside",
    on: found("crystal"),
    within: (world) => world.all("boulder").length > 0,
  },
  {
    id: "snowman",
    category: "finds",
    title: "Snowman",
    note: "Three pats of snow, and it was already smiling.",
    hint: "Keep patting, but in the snow",
    on: found("snowman"),
    within: (world) => world.frost > 0.4,
  },
  {
    id: "lantern",
    category: "finds",
    title: "Lantern",
    note: "A thank-you for wishes granted.",
    hint: "Grant a few wishes",
    on: found("lantern"),
    within: never,
  },
  {
    id: "windmill",
    category: "finds",
    title: "Windmill",
    note: "Works in both directions: it makes the wind.",
    hint: "Grant more wishes",
    on: found("windmill"),
    within: never,
  },
  {
    id: "cottage",
    category: "finds",
    title: "Cottage",
    note: "Just the right size for nobody in particular.",
    hint: "Grant a good many wishes",
    on: found("cottage"),
    within: never,
  },

  // Moments
  {
    id: "thirst",
    category: "moments",
    title: "Rain wakes the garden",
    note: "A shower in the right place does more than patience.",
    hint: "A shower, in the right place",
    on: [
      when(
        "grew",
        ({ id }, world) =>
          kindOf(world, id) === "flower" &&
          world
            .near(world.get(id)?.pos ?? world.focus, 0.4, "cloud")
            .some(({ rain }) => rain > 0),
      ),
    ],
  },
  {
    id: "choir",
    category: "moments",
    title: "Flowers sing together",
    note: "Touch one, and the neighbours join in.",
    hint: "Neighbours in bloom keep no secrets",
    on: [when("sang-together", ({ size }) => size >= 3)],
  },
  {
    id: "snack",
    category: "moments",
    title: "Somebody was hungry",
    note: "The seed stayed behind and started over.",
    hint: "Fallen fruit does not last long",
    on: [when("ate")],
  },
  {
    id: "roll",
    category: "moments",
    title: "Round when surprised",
    note: "It is faster this way, too.",
    hint: "The prickly one has a trick",
    on: [when("rolled")],
  },
  {
    id: "bonk",
    category: "moments",
    title: "Bonk",
    note: "No hedgehogs were harmed. One tree was surprised.",
    hint: "A rolling thing meets a standing thing",
    on: [when("bonked")],
  },
  {
    id: "swim",
    category: "moments",
    title: "Not a strong swimmer",
    note: "But a determined one.",
    hint: "Not everyone belongs in the water",
    on: [when("splashed", ({ id }, world) => speciesOf(world, id) !== "frog")],
  },
  {
    id: "friends",
    category: "moments",
    title: "Two friends meet",
    note: "Sometimes an introduction is all it takes.",
    hint: "Introductions can be arranged",
    on: [when("greeted")],
  },
  {
    id: "refill",
    category: "moments",
    title: "Clouds drink the sea",
    note: "Over water, an empty cloud fills up in no time.",
    hint: "Where does an empty cloud go?",
    on: [when("refilled")],
  },
  {
    id: "trampoline",
    category: "moments",
    title: "Springy mushrooms",
    note: "Put somebody down on one, and they come right back up.",
    hint: "Mushrooms are softer than they look",
    on: [when("launched", ({ by }) => by === "mushroom")],
    within: (world) => world.all("mushroom").length > 0,
  },
  {
    id: "whale-snack",
    category: "moments",
    title: "A very large guest",
    note: "One small apple, accepted with great dignity.",
    hint: "Does a whale like fruit?",
    on: [when("fed")],
  },
  {
    id: "whale-call",
    category: "moments",
    title: "The sea answers",
    note: "The whale heard the shell and came as close as it could.",
    hint: "A shell is also a kind of telephone",
    on: [when("answered")],
    within: (world) => isGiven(world, "shell"),
  },
  {
    id: "lily-seat",
    category: "moments",
    title: "Best seat on the pond",
    note: "Reserved for frogs.",
    hint: "Watch where the frog likes to sit",
    on: [when("perched", ({ id }, world) => speciesOf(world, id) === "frog")],
    within: (world) => world.has("frog"),
  },
  {
    id: "pounce",
    category: "moments",
    title: "Head first",
    note: "Whatever was under the snow, it knows about it now.",
    hint: "A fox hears things under the snow",
    on: [when("pounced")],
    within: (world) => world.has("fox"),
  },
  {
    id: "gust",
    category: "moments",
    title: "Wind on order",
    note: "The clouds had somewhere to be all along.",
    hint: "A windmill can push as well as turn",
    on: [when("used", ({ species }) => species === "windmill")],
    within: (world) => isGiven(world, "windmill"),
  },
  {
    id: "lantern-dance",
    category: "moments",
    title: "Lantern dance",
    note: "A light in the dark is never alone for long.",
    hint: "Leave a light on at night",
    on: [
      when(
        "used",
        ({ species, lit }, world) =>
          species === "lantern" && lit && world.night,
      ),
    ],
    within: (world) => isGiven(world, "lantern"),
  },
] as const satisfies readonly Discovery[];

export type DiscoveryId = (typeof DISCOVERIES)[number]["id"];

const IDS = new Set<string>(DISCOVERIES.map(({ id }) => id));

export const isDiscoveryId = (value: unknown): value is DiscoveryId =>
  typeof value === "string" && IDS.has(value);
