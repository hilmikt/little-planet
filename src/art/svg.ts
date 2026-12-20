/** The SVG sources are bundled as text, so the game never fetches anything. */
const sources = import.meta.glob<string>(
  ["../../assets/sprites/**/*.svg", "../../assets/icons/*.svg"],
  { query: "?raw", import: "default", eager: true },
);

/** Source of a drawing, such as `plants/tulip` or `icons/rainbow`. */
export function svgOf(name: string): string {
  const folder = name.startsWith("icons/") ? "" : "sprites/";
  const svg = sources[`../../assets/${folder}${name}.svg`];
  if (svg === undefined) throw new Error(`Missing artwork: ${name}.svg`);
  return svg;
}
