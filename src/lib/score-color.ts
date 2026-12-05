// One colour scale for 1–5 scores, used everywhere a score is drawn: red at 1, through orange, amber
// and yellow, to green at 5. Only the hue changes; lightness and chroma come from the theme
// (--score-l, --score-c in globals.css), so the scale reads well in light and dark mode.
// Colour never carries the score alone: the number is always shown next to it.

const RED_HUE = 25;
const GREEN_HUE = 148;

export function scoreColor(score: number): string {
  const t = Math.min(1, Math.max(0, (score - 1) / 4));
  const hue = RED_HUE + t * (GREEN_HUE - RED_HUE);
  return `oklch(var(--score-l) var(--score-c) ${hue.toFixed(0)})`;
}
