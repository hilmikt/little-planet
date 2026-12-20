export interface Discovery {
  readonly id: string;
  readonly title: string;
  /** Shown before it is found: a nudge, never an instruction. */
  readonly hint: string;
}

export const DISCOVERIES = [
  {
    id: "bloom",
    title: "First bloom",
    hint: "Small green things want to be more",
  },
  {
    id: "rain",
    title: "Rain on request",
    hint: "Clouds are only holding it in",
  },
  {
    id: "thirst",
    title: "Rain wakes the garden",
    hint: "A shower, in the right place",
  },
  {
    id: "choir",
    title: "Flowers sing together",
    hint: "Neighbours in bloom keep no secrets",
  },
  {
    id: "buried",
    title: "Something was under the grass",
    hint: "Keep patting the same spot",
  },
  { id: "fruit", title: "The tree lets go", hint: "Give a grown tree a shake" },
  {
    id: "snack",
    title: "Somebody was hungry",
    hint: "Fallen fruit does not last long",
  },
  {
    id: "roll",
    title: "Round when surprised",
    hint: "The prickly one has a trick",
  },
  { id: "bonk", title: "Bonk", hint: "A rolling thing meets a standing thing" },
  {
    id: "spout",
    title: "Sea spray",
    hint: "Say hello to whoever is in the bay",
  },
  {
    id: "swim",
    title: "Not a strong swimmer",
    hint: "Not everyone belongs in the water",
  },
  {
    id: "friends",
    title: "Two friends meet",
    hint: "Introductions can be arranged",
  },
  {
    id: "radiant",
    title: "In full glory",
    hint: "A bloom can still be thirsty",
  },
  {
    id: "visitors",
    title: "Winged visitors",
    hint: "Glorious flowers get noticed",
  },
  {
    id: "mushrooms",
    title: "After the rain",
    hint: "Look around the trees when it clears",
  },
  {
    id: "refill",
    title: "Clouds drink the sea",
    hint: "Where does an empty cloud go?",
  },
  {
    id: "rainbow",
    title: "All the colours",
    hint: "A long shower on a bright day",
  },
  {
    id: "night",
    title: "Nightfall",
    hint: "The sun does not mind being poked",
  },
] as const satisfies readonly Discovery[];

export type DiscoveryId = (typeof DISCOVERIES)[number]["id"];

const IDS = new Set<string>(DISCOVERIES.map(({ id }) => id));

export const isDiscoveryId = (value: unknown): value is DiscoveryId =>
  typeof value === "string" && IDS.has(value);
