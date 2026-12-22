// Dark ink for light sidebars and pastel ink for dark ones, following bb's color scheme.
const accents = [
  "light-dark(#116672, #67e8f9)",
  "light-dark(#166534, #86efac)",
  "light-dark(#9d174d, #f9a8d4)",
  "light-dark(#3f6212, #bef264)",
  "light-dark(#6b21a8, #d8b4fe)",
  "light-dark(#9a3412, #ffab91)",
  "light-dark(#075985, #7dd3fc)",
  "light-dark(#854d0e, #fcd34d)",
  "light-dark(#5b21b6, #c4b5fd)",
  "light-dark(#904210, #fdba74)",
  "light-dark(#9f1239, #fda4af)",
  "light-dark(#1e40af, #93c5fd)",
  "light-dark(#115e59, #5eead4)",
  "light-dark(#86198f, #f0abfc)",
];

/** Stable across renames, filtering and reordering. */
export function treeColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash, 31) ^ id.charCodeAt(i);
  return accents[(hash >>> 0) % accents.length];
}

/** Folder history is append-only on the server, independent of sidebar sorting. */
export function projectColors(history: readonly string[], visible: readonly string[]): Map<string, string> {
  const colors = new Map<string, string>();
  const used = new Set<string>();
  for (const id of [...history, ...visible]) {
    if (colors.has(id)) continue;
    const preferred = treeColor(id);
    let color = used.has(preferred) ? accents.find((accent) => !used.has(accent)) : preferred;
    if (!color) {
      // Spread extra shades around the hue wheel instead of restarting the palette.
      const hue = ((colors.size - accents.length) * 137.508) % 360;
      color = `light-dark(hsl(${hue.toFixed(3)} 72% 27%), hsl(${hue.toFixed(3)} 82% 78%))`;
    }
    colors.set(id, color);
    used.add(color);
  }
  return colors;
}
