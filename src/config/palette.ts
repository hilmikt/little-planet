/**
 * Every colour the code draws with. The SVG art in `assets/sprites` was drawn
 * to the same palette: warm highlights, violet-leaning shadows, light from the
 * upper left, no outlines.
 */
export const palette = {
  sky: {
    /** Gradient stops from the top of the screen to the bottom. */
    day: ["#8fb4f2", "#b9b8f5", "#e8c6ec", "#ffdcc8"],
    night: ["#14153f", "#2b2a6b", "#57458f", "#a06a9c"],
  },
  cloudBank: {
    day: ["#f9dfe6", "#fff1e8"],
    night: ["#5b4d9c", "#6f5ca6"],
  },
  terrain: {
    sand: "#f8e3b4",
    sandWet: "#e3c596",
    waterShallow: "#9fe6e0",
    water: "#63c3e6",
    waterDeep: "#4c93dc",
    foam: "#ffffff",
    snow: "#fdfcff",
    snowShade: "#dfe3fa",
    /** What waves look like once a star has dissolved in them. */
    seaLight: "#7df5e6",
  },
  /**
   * The land of each kind of planet: three flat tones, what they fade towards
   * while the garden is young, and a tint for the grass that stands on it.
   */
  climates: {
    meadow: {
      deep: "#5fb668",
      mid: "#86cd68",
      light: "#b5df74",
      pale: "#cdd987",
      blades: 0xffffff,
    },
    amber: {
      deep: "#d99a4e",
      mid: "#efbb5f",
      light: "#f8d67c",
      pale: "#f3dfa6",
      blades: 0xffc860,
    },
    heather: {
      deep: "#b486cf",
      mid: "#cfa0dd",
      light: "#e8bfe6",
      pale: "#ecd6ea",
      blades: 0xf0b4e0,
    },
    jade: {
      deep: "#3fa596",
      mid: "#66c2a8",
      light: "#98dcbb",
      pale: "#bfe0c8",
      blades: 0xa0f0e0,
    },
  },
  light: {
    sun: "#fff6e6",
    /** Multiplied into the side of the planet that faces away from the sun. */
    shade: "#8580cc",
    rimDay: "#e9dcff",
    rimNight: "#8f8cf0",
    moonlight: "#5f80c8",
  },
  sprite: {
    day: 0xffffff,
    shade: 0xc9bfea,
    night: 0x8188cf,
    nightShade: 0x5d60ad,
    rainCloud: 0xb3add9,
  },
  accents: {
    sun: 0xffe08a,
    moon: 0xcfc6ff,
    firefly: 0xfff0a0,
    moonbell: 0xb8a6ff,
    mushroom: 0x7ff0dc,
    sparkle: 0xfff3c4,
    petals: {
      tulip: 0xff9c98,
      daisy: 0xfff6ee,
      poppy: 0xffbe5c,
      moonbell: 0xbba9ff,
      sunflower: 0xffd25e,
      snowdrop: 0xf1f4ff,
      lily: 0xffb9d2,
      starflower: 0xffe592,
    },
    crystal: 0x8ff5ea,
    lamp: 0xffcf7a,
    snow: 0xffffff,
    leaves: { round: 0xffffff, pine: 0x8fd8c0, blossom: 0xffb8c8 },
  },
  variants: {
    rainbow: ["#ff7f98", "#ffb35c", "#ffe95c", "#7fe08c", "#62b4ff", "#b48cff"],
    moonlit: ["#e9e4ff", "#a99bff", "#6f8cf5"],
    frosted: ["#ffffff", "#bfe6ff", "#7fc0f2"],
  },
  aurora: ["#7cf2c8", "#8fd8ff", "#c9a4ff"],
  rainbow: ["#ff9aa8", "#ffc48a", "#fff0a0", "#b4ecb0", "#a4d4ff", "#c9b4ff"],
} as const;

/** One 0xRRGGBB tint on top of another. */
export function multiply(a: number, b: number): number {
  const channel = (shift: number): number =>
    Math.round((((a >> shift) & 0xff) * ((b >> shift) & 0xff)) / 255) << shift;
  return channel(16) | channel(8) | channel(0);
}

/** Linear interpolation between two 0xRRGGBB colours. */
export function mixColor(a: number, b: number, t: number): number {
  const k = Math.max(0, Math.min(1, t));
  const channel = (shift: number): number => {
    const from = (a >> shift) & 0xff;
    const to = (b >> shift) & 0xff;
    return Math.round(from + (to - from) * k) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}
