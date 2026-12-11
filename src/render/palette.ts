/** Palette tokens from art_direction_spec.md §2. Rig/scene code must use these, not raw hex. */
export const PALETTE = {
  ink: { outline: 0x2b2238 },
  paper: { base: 0xf3e9d2, shade: 0xe2d3b0, deep: 0xc9b58c },
  gold: { leaf: 0xd9a441 },
  pale: { white: 0xfbfaf7, pencil: 0xb9b4aa },
  night: { ink: 0x1c1830 },
  ilse: { indigo: 0x3c4a9e },
  inks: {
    flame: { primary: 0xe0533d, light: 0xf6a26b, dark: 0x8e2a22 },
    wild: { primary: 0x5fa34a, light: 0xa9d57b, dark: 0x2f5e2a },
    stone: { primary: 0x9c7b5b, light: 0xcdb497, dark: 0x5a4433 },
    storm: { primary: 0x8a6bd6, light: 0xc3b1f2, dark: 0x4b3790 },
    tide: { primary: 0x3e8fc4, light: 0x8cc8e8, dark: 0x1f4f75 },
  },
} as const;

export function lerpColor(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 255,
    ag = (a >> 8) & 255,
    ab = a & 255;
  const br = (b >> 16) & 255,
    bg = (b >> 8) & 255,
    bb = b & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

export function toCss(c: number): string {
  return `#${c.toString(16).padStart(6, '0')}`;
}
