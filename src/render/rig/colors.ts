/** Colour helpers for rigs (pure). Shade/light tones are derived, so rigs author one colour per key. */
export const GLOBAL_TOKENS: Record<string, string> = {
  $outline: '#2b2238',
  $white: '#ffffff',
  $paper: '#f3e9d2',
  $pale: '#fbfaf7',
  $pencil: '#b9b4aa',
  $gold: '#d9a441',
  $blush: '#f08a8a',
  $tear: '#8cc8e8',
  $ink: '#1c1830',
  $anger: '#d8402f',
};

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: [number, number, number]): string {
  const c = (v: number) =>
    Math.round(Math.max(0, Math.min(255, v)))
      .toString(16)
      .padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

export function mixHex(a: string, b: string, t: number): string {
  const A = hexToRgb(a),
    B = hexToRgb(b);
  return rgbToHex([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
}

/** Cel-shade tone: toward the warm-purple outline colour, as ink-wash shading does. */
export function shadeOf(hex: string): string {
  return mixHex(hex, '#2b2238', 0.38);
}

export function lightOf(hex: string): string {
  return mixHex(hex, '#fff8ea', 0.45);
}

/** Resolve a colour ref against a palette (rig palette over face defaults) and global tokens. */
export function resolveColor(ref: string, palette: Record<string, string>): string {
  if (ref.startsWith('$')) {
    const v = GLOBAL_TOKENS[ref];
    if (!v) throw new Error(`unknown global colour token ${ref}`);
    return v;
  }
  const v = palette[ref];
  if (!v) throw new Error(`colour key "${ref}" missing from palette`);
  return v;
}

/** Desaturate and pale a colour (Misprint variant, art spec §3.6). */
export function misprintOf(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  const grey = 0.3 * r + 0.59 * g + 0.11 * b;
  const desat = rgbToHex([r + (grey - r) * 0.6, g + (grey - g) * 0.6, b + (grey - b) * 0.6]);
  return mixHex(desat, '#fbfaf7', 0.25);
}
