import { Texture } from 'pixi.js';
import { ValueNoise } from '../noise';

/**
 * Boot-time generated textures (art_direction_spec.md §5, §8).
 * Drawn on 2D canvases, uploaded once, cached.
 */
const cache = new Map<string, Texture>();

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  return [c, ctx];
}

/** Tileable paper grain: fine fibres + blotchy tone. Neutral grey for multiply blending. */
export function paperGrainTexture(size = 512): Texture {
  const key = `grain:${size}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [c, ctx] = canvas(size, size);
  const img = ctx.createImageData(size, size);
  const n = new ValueNoise('paper-grain');
  const period = 8; // noise cells per tile, wrapped for seamless tiling
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = (x / size) * period,
        v = (y / size) * period;
      // Wrap by blending four offsets → seamless tile.
      const fx = x / size,
        fy = y / size;
      const blotch =
        n.fbm2(u, v, 3) * (1 - fx) * (1 - fy) +
        n.fbm2(u - period, v, 3) * fx * (1 - fy) +
        n.fbm2(u, v - period, 3) * (1 - fx) * fy +
        n.fbm2(u - period, v - period, 3) * fx * fy;
      const fibre = n.noise2(x * 0.9, y * 0.07) * 0.5 + n.noise2(x * 0.05, y * 0.8) * 0.5;
      const speck = n.noise2(x * 2.3, y * 2.3);
      const val = 222 + (blotch - 0.5) * 40 + (fibre - 0.5) * 22 + (speck > 0.93 ? -30 : 0);
      const i = (y * size + x) * 4;
      const g = Math.max(0, Math.min(255, val));
      img.data[i] = g;
      img.data[i + 1] = g * 0.985;
      img.data[i + 2] = g * 0.95;
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  const tex = Texture.from(c);
  cache.set(key, tex);
  return tex;
}

/** Vertical gradient strip (1px wide), stretched by sprites. */
export function gradientTexture(stops: [number, string][], height = 256): Texture {
  const key = `grad:${height}:${stops.map((s) => s.join('@')).join('|')}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [c, ctx] = canvas(1, height);
  const g = ctx.createLinearGradient(0, 0, 0, height);
  for (const [at, color] of stops) g.addColorStop(at, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1, height);
  const tex = Texture.from(c);
  cache.set(key, tex);
  return tex;
}

/** Soft radial glow, white centre → transparent; tint it with sprite.tint. */
export function glowTexture(size = 128): Texture {
  const key = `glow:${size}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [c, ctx] = canvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = Texture.from(c);
  cache.set(key, tex);
  return tex;
}
