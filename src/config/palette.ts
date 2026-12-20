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
    grassLight: "#b5df74",
    grass: "#86cd68",
    grassDeep: "#5fb668",
    /** What the meadow fades towards while the garden is still young. */
    grassPale: "#cdd987",
    sand: "#f8e3b4",
    sandWet: "#e3c596",
    waterShallow: "#9fe6e0",
    water: "#63c3e6",
    waterDeep: "#4c93dc",
    foam: "#ffffff",
  },
  light: {
    sun: "#fff6e6",
    /** Multiplied into the side of the planet that faces away from the sun. */
    shade: "#8580cc",
    rimDay: "#e9dcff",
    rimNight: "#8f8cf0",
    moonlight: "#6672b8",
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
    },
    leaves: { round: 0xffffff, pine: 0x8fd8c0, blossom: 0xffb8c8 },
  },
  rainbow: ["#ff9aa8", "#ffc48a", "#fff0a0", "#b4ecb0", "#a4d4ff", "#c9b4ff"],
} as const;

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
