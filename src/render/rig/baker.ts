import { Texture } from 'pixi.js';
import { lightOf, misprintOf, resolveColor, shadeOf } from './colors';
import { addPoint, emptyBounds, pathBounds, type Bounds } from './pathBounds';
import type { Shape } from './schema';

/**
 * Bakes rig shapes to textures with Canvas 2D (art_direction_spec.md §3.2–3.3):
 * flat fill → cel-shade crescent (away from the top-left key light) → rim light → ink outline.
 * Baking happens once per part/variant; animation then only moves sprites.
 */
export interface Baked {
  texture: Texture;
  /** Top-left of the texture in part space (world units). */
  x: number;
  y: number;
  /** Texture pixels per world unit. */
  resolution: number;
}

export interface BakeOptions {
  misprint?: boolean;
  /** Mirror horizontally (left eye/brow copies). */
  mirror?: boolean;
}

const OUTLINE = '#2b2238';
export const DEFAULT_STROKE = 2.2;
const SHADE_ALPHA = 0.38;
const RIM_ALPHA = 0.55;

function shapeBounds(s: Shape, b: Bounds): void {
  switch (s.type) {
    case 'circle':
      addPoint(b, s.cx - s.r, s.cy - s.r);
      addPoint(b, s.cx + s.r, s.cy + s.r);
      break;
    case 'ellipse':
      addPoint(b, s.cx - s.rx, s.cy - s.ry);
      addPoint(b, s.cx + s.rx, s.cy + s.ry);
      break;
    case 'rect':
      addPoint(b, s.x, s.y);
      addPoint(b, s.x + s.w, s.y + s.h);
      break;
    case 'path':
      pathBounds(s.d, b);
      break;
  }
}

function toPath2D(s: Shape): Path2D {
  const p = new Path2D();
  switch (s.type) {
    case 'circle':
      p.arc(s.cx, s.cy, s.r, 0, Math.PI * 2);
      break;
    case 'ellipse':
      p.ellipse(s.cx, s.cy, s.rx, s.ry, 0, 0, Math.PI * 2);
      break;
    case 'rect':
      if (s.r) p.roundRect(s.x, s.y, s.w, s.h, Math.min(s.r, s.w / 2, s.h / 2));
      else p.rect(s.x, s.y, s.w, s.h);
      break;
    case 'path':
      return new Path2D(s.d);
  }
  return p;
}

export class RigBaker {
  private readonly cache = new Map<string, Baked>();
  private scratch: HTMLCanvasElement | undefined;

  constructor(readonly resolution: number) {}

  /** Bake a set of shapes. `key` caches the result (e.g. "bastian:part:helm"). */
  bake(
    key: string,
    shapes: readonly Shape[],
    palette: Record<string, string>,
    opts: BakeOptions = {},
  ): Baked {
    const fullKey = `${key}|${opts.misprint ? 'm' : ''}${opts.mirror ? 'r' : ''}@${this.resolution}`;
    const hit = this.cache.get(fullKey);
    if (hit) return hit;

    const color = (ref: string) => {
      const c = resolveColor(ref, palette);
      return opts.misprint ? misprintOf(c) : c;
    };

    const b = emptyBounds();
    let maxStroke = 0;
    for (const s of shapes) {
      shapeBounds(s, b);
      if (s.stroke) maxStroke = Math.max(maxStroke, s.strokeWidth ?? DEFAULT_STROKE);
    }
    if (!Number.isFinite(b.minX)) throw new Error(`bake ${key}: no shapes`);
    const pad = maxStroke / 2 + 2;
    let x0 = Math.floor(b.minX - pad),
      x1 = Math.ceil(b.maxX + pad);
    const y0 = Math.floor(b.minY - pad),
      y1 = Math.ceil(b.maxY + pad);
    if (opts.mirror) [x0, x1] = [-x1, -x0];
    const res = this.resolution;
    const w = Math.max(1, Math.ceil((x1 - x0) * res));
    const h = Math.max(1, Math.ceil((y1 - y0) * res));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(res, 0, 0, res, -x0 * res, -y0 * res);
    if (opts.mirror) ctx.scale(-1, 1);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    for (const s of shapes) {
      const p = toPath2D(s);
      ctx.globalAlpha = s.alpha ?? 1;
      if (s.fill) {
        const base = color(s.fill);
        ctx.fillStyle = base;
        ctx.fill(p);
        const sb = emptyBounds();
        shapeBounds(s, sb);
        const sw = sb.maxX - sb.minX,
          sh = sb.maxY - sb.minY;
        if (s.rim)
          this.crescent(
            ctx,
            canvas,
            p,
            lightOf(base),
            1.4,
            1.4,
            RIM_ALPHA * (s.alpha ?? 1),
            opts.mirror,
          );
        if (s.shade)
          this.crescent(
            ctx,
            canvas,
            p,
            shadeOf(base),
            -Math.max(1.5, sw * 0.12),
            -Math.max(1.5, sh * 0.1),
            SHADE_ALPHA * (s.alpha ?? 1),
            opts.mirror,
          );
      }
      if (s.stroke) {
        ctx.globalAlpha = s.alpha ?? 1;
        ctx.strokeStyle =
          s.stroke === true ? (opts.misprint ? misprintOf(OUTLINE) : OUTLINE) : color(s.stroke);
        ctx.lineWidth = s.strokeWidth ?? DEFAULT_STROKE;
        ctx.stroke(p);
      }
    }
    ctx.globalAlpha = 1;

    const baked: Baked = { texture: Texture.from(canvas), x: x0, y: y0, resolution: res };
    this.cache.set(fullKey, baked);
    return baked;
  }

  /**
   * Paint `shape minus shape-shifted-by-(dx,dy)` in `color`. With a negative shift this is the
   * bottom-right shade crescent; with a positive shift, the top-left rim light.
   * When mirrored the key light stays top-left, so the shift flips with the drawing.
   */
  private crescent(
    ctx: CanvasRenderingContext2D,
    main: HTMLCanvasElement,
    p: Path2D,
    color: string,
    dx: number,
    dy: number,
    alpha: number,
    mirrored = false,
  ): void {
    const tmp = (this.scratch ??= document.createElement('canvas'));
    tmp.width = main.width;
    tmp.height = main.height;
    const t = tmp.getContext('2d')!;
    t.setTransform(ctx.getTransform());
    t.fillStyle = color;
    t.fill(p);
    t.globalCompositeOperation = 'destination-out';
    t.translate(mirrored ? -dx : dx, dy);
    t.fill(p);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = alpha;
    ctx.drawImage(tmp, 0, 0);
    ctx.restore();
  }

  clear(): void {
    for (const b of this.cache.values()) b.texture.destroy(true);
    this.cache.clear();
  }
}
