import type { Graphics } from 'pixi.js';
import { PALETTE } from '../palette';

/**
 * Ink icons use shape AND colour (art_direction_spec.md §2, colourblind-safe):
 * Flame = teardrop, Wild = leaf/diamond, Stone = square, Storm = four-point star, Tide = wave circle.
 */
export const INK_COLORS: Record<string, { primary: number; light: number; dark: number }> =
  PALETTE.inks;

export function drawInkIcon(g: Graphics, ink: string, x: number, y: number, r: number): void {
  const c = INK_COLORS[ink]?.primary ?? 0x888888;
  const outline = { color: PALETTE.ink.outline, width: Math.max(1, r * 0.22) };
  switch (ink) {
    case 'flame':
      g.moveTo(x, y - r * 1.1)
        .quadraticCurveTo(x + r * 1.1, y + r * 0.1, x, y + r)
        .quadraticCurveTo(x - r * 1.1, y + r * 0.1, x, y - r * 1.1)
        .fill(c)
        .stroke(outline);
      break;
    case 'wild':
      g.poly([x, y - r, x + r * 0.75, y, x, y + r, x - r * 0.75, y])
        .fill(c)
        .stroke(outline);
      break;
    case 'stone':
      g.roundRect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6, r * 0.2)
        .fill(c)
        .stroke(outline);
      break;
    case 'storm': {
      const pts: number[] = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
        const rr = i % 2 === 0 ? r * 1.05 : r * 0.38;
        pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      g.poly(pts).fill(c).stroke(outline);
      break;
    }
    case 'tide':
      g.circle(x, y, r * 0.9)
        .fill(c)
        .stroke(outline);
      g.moveTo(x - r * 0.6, y + r * 0.1)
        .quadraticCurveTo(x - r * 0.3, y - r * 0.3, x, y + r * 0.1)
        .quadraticCurveTo(x + r * 0.3, y + r * 0.5, x + r * 0.6, y + r * 0.1)
        .stroke({ color: 0xffffff, width: Math.max(1, r * 0.18) });
      break;
    default:
      g.circle(x, y, r * 0.8)
        .fill(0xcccccc)
        .stroke(outline);
  }
}

/** Blotling body colours per Ink: the Ink's dark tone, pushed toward night ink. */
export function blotPalette(ink: string): Record<string, string> {
  const c = INK_COLORS[ink];
  if (!c) return {};
  const mix = (a: number, b: number, t: number) => {
    const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
    return (ch(16) << 16) | (ch(8) << 8) | ch(0);
  };
  const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
  return { body: hex(mix(c.dark, PALETTE.night.ink, 0.35)), sheen: hex(c.light) };
}

export const STATUS_STYLE: Record<string, { color: number; glyph: string }> = {
  atkUp: { color: 0xe0533d, glyph: '⚔' },
  atkDown: { color: 0x7a5a5a, glyph: '⚔' },
  defUp: { color: 0x9c7b5b, glyph: '⛨' },
  defDown: { color: 0x6b6070, glyph: '⛨' },
  spdUp: { color: 0x5fa34a, glyph: '»' },
  spdDown: { color: 0x6b6070, glyph: '«' },
  critUp: { color: 0xd9a441, glyph: '✦' },
  regen: { color: 0x5fa34a, glyph: '+' },
  inspired: { color: 0x8a6bd6, glyph: '♪' },
  ward: { color: 0x3e8fc4, glyph: '◈' },
  taunt: { color: 0xd8402f, glyph: '!' },
  burn: { color: 0xe0533d, glyph: '▲' },
  bleed: { color: 0x8e2a22, glyph: '◆' },
  bramble: { color: 0x2f5e2a, glyph: '✿' },
  stun: { color: 0xf6d38a, glyph: '✷' },
  silence: { color: 0xb9b4aa, glyph: '…' },
  slow: { color: 0x3e8fc4, glyph: '◔' },
  smudged: { color: 0x1c1830, glyph: '●' },
  marked: { color: 0xd8402f, glyph: '◎' },
  blank: { color: 0xfbfaf7, glyph: '○' },
};
