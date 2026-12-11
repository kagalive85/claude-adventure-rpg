import { NineSliceSprite, Texture } from 'pixi.js';
import { ValueNoise } from '../noise';

/**
 * Procedural parchment panel for 9-slice UI frames (art_direction_spec.md §8): warm paper with
 * mottled tone, a darker burnished edge, ink border and gilt corner flourishes.
 */
export const PANEL_SLICE = 28;
const cache = new Map<string, Texture>();

export interface PanelStyle {
  paper: string;
  edge: string;
  ink: string;
  gilt: string;
}

export const PARCHMENT: PanelStyle = {
  paper: '#f3e9d2',
  edge: '#c9b58c',
  ink: '#2b2238',
  gilt: '#d9a441',
};

export function panelTexture(style: PanelStyle = PARCHMENT, size = 128, seed = 'panel'): Texture {
  const key = `${seed}:${size}:${Object.values(style).join()}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const r = 10,
    inset = 3;
  const shape = () => {
    ctx.beginPath();
    ctx.roundRect(inset, inset, size - inset * 2, size - inset * 2, r);
  };
  // Paper body with radial burnish toward the edges.
  shape();
  const g = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.2,
    size / 2,
    size / 2,
    size * 0.75,
  );
  g.addColorStop(0, style.paper);
  g.addColorStop(1, style.edge);
  ctx.fillStyle = g;
  ctx.fill();
  // Mottling (kept inside the centre so the stretched middle stays even).
  ctx.save();
  shape();
  ctx.clip();
  const n = new ValueNoise(seed);
  const img = ctx.getImageData(0, 0, size, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const v = (n.fbm2(x / 18, y / 18, 3) - 0.5) * 18;
      img.data[i] = img.data[i]! + v;
      img.data[i + 1] = img.data[i + 1]! + v;
      img.data[i + 2] = img.data[i + 2]! + v * 0.8;
    }
  ctx.putImageData(img, 0, 0);
  ctx.restore();
  // Ink border + inner hairline.
  shape();
  ctx.strokeStyle = style.ink;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(inset + 6, inset + 6, size - (inset + 6) * 2, size - (inset + 6) * 2, r - 4);
  ctx.strokeStyle = style.gilt;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Gilt corner flourishes (a small leaf curl in each corner).
  ctx.fillStyle = style.gilt;
  ctx.strokeStyle = style.ink;
  ctx.lineWidth = 1;
  for (const [cx, cy, sx, sy] of [
    [inset + 7, inset + 7, 1, 1],
    [size - inset - 7, inset + 7, -1, 1],
    [inset + 7, size - inset - 7, 1, -1],
    [size - inset - 7, size - inset - 7, -1, -1],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(cx + 14 * sx, cy, cx + 15 * sx, cy + 5 * sy);
    ctx.quadraticCurveTo(cx + 6 * sx, cy + 4 * sy, cx + 5 * sx, cy + 15 * sy);
    ctx.quadraticCurveTo(cx, cy + 14 * sy, cx, cy);
    ctx.fill();
    ctx.stroke();
  }
  const tex = Texture.from(c);
  cache.set(key, tex);
  return tex;
}

export function makePanel(width: number, height: number, style?: PanelStyle): NineSliceSprite {
  return new NineSliceSprite({
    texture: panelTexture(style),
    leftWidth: PANEL_SLICE,
    rightWidth: PANEL_SLICE,
    topHeight: PANEL_SLICE,
    bottomHeight: PANEL_SLICE,
    width,
    height,
  });
}
