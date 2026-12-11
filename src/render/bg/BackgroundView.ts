import { Container, Graphics, Sprite, Texture, TilingSprite } from 'pixi.js';
import { Rng } from '../../core/rng';
import { ValueNoise } from '../noise';
import { gradientTexture, paperGrainTexture } from '../textures/generated';
import type { BgLayer, BgRecipe } from './schema';

/**
 * Renders a background recipe as parallax layers (art_direction_spec.md §5).
 * Layers are redrawn on resize only; per frame we just move them (camera + fog drift).
 */
const hex = (h: string) => parseInt(h.slice(1), 16);
/** How far the camera may pan either way, in px; layers are drawn this much wider. */
export const CAMERA_RANGE = 160;

interface LayerView {
  def: BgLayer;
  node: Container;
  drift?: { sprite: TilingSprite; speed: number };
}

/**
 * Runs of static layers are merged into one container cached as a texture, so the GPU fills a few
 * quads instead of eleven overlapping layers (fill rate dominates on integrated GPUs).
 * Only drifting layers (fog) stay live. Panning re-renders the caches, which is cheap and rare.
 */
export class BackgroundView extends Container {
  private layers: LayerView[] = [];
  private groups: Container[] = [];
  private w = 0;
  private h = 0;
  private camX = 0;
  private time = 0;
  private readonly grain: TilingSprite;

  constructor(readonly recipe: BgRecipe) {
    super();
    this.grain = new TilingSprite({ texture: paperGrainTexture(), width: 1, height: 1 });
    this.grain.blendMode = 'multiply';
    this.grain.alpha = 0.35;
  }

  /** Floor line in px (where unit feet go). */
  get floorY(): number {
    return this.h * this.recipe.floorY;
  }

  resize(w: number, h: number): void {
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    for (const g of this.groups) g.destroy({ children: true });
    this.removeChildren();
    this.layers = this.recipe.layers.map((def) => this.build(def));
    this.groups = [];
    let run: Container | undefined;
    for (const l of this.layers) {
      if (l.drift) {
        run = undefined;
        const live = new Container();
        live.addChild(l.node);
        this.groups.push(live);
      } else {
        if (!run) {
          run = new Container();
          run.cacheAsTexture(true);
          this.groups.push(run);
        }
        run.addChild(l.node);
      }
    }
    for (const g of this.groups) this.addChild(g);
    this.grain.width = w;
    this.grain.height = h;
    this.addChild(this.grain);
    this.setCamera(this.camX);
  }

  setCamera(x: number): void {
    this.camX = Math.max(-CAMERA_RANGE, Math.min(CAMERA_RANGE, x));
    for (const l of this.layers) if ('depth' in l.def) l.node.x = -this.camX * l.def.depth;
    for (const g of this.groups) if (g.isCachedAsTexture) g.updateCacheTexture();
  }

  /** Number of draw groups (cached runs + live layers), for diagnostics. */
  get groupCount(): number {
    return this.groups.length;
  }

  update(dt: number): void {
    this.time += dt;
    for (const l of this.layers)
      if (l.drift) l.drift.sprite.tilePosition.x = -this.time * l.drift.speed;
  }

  private build(def: BgLayer): LayerView {
    const { w, h } = this;
    const x0 = -CAMERA_RANGE * 1.2,
      x1 = w + CAMERA_RANGE * 1.2;
    const node = new Container();
    switch (def.gen) {
      case 'sky': {
        const s = new Sprite(gradientTexture(def.stops));
        s.width = w;
        s.height = h;
        node.addChild(s);
        return { def, node };
      }
      case 'clouds': {
        // Canvas 2D so overlapping puffs union into one shape (no darker overlaps).
        const rng = new Rng(def.seed);
        const cw = Math.ceil(x1 - x0),
          ch = Math.ceil(h * def.yMax + 40);
        const c = document.createElement('canvas');
        c.width = cw;
        c.height = ch;
        const ctx = c.getContext('2d')!;
        ctx.beginPath();
        for (let i = 0; i < def.count; i++) {
          const cx = rng.next() * cw;
          const base = h * (def.yMin + rng.next() * (def.yMax - def.yMin)) + 14;
          const len = 60 + rng.next() * 110;
          const puffs = 3 + rng.int(0, 3);
          let rMin = Infinity;
          for (let p = 0; p < puffs; p++) {
            const u = p / (puffs - 1);
            const r = (17 + rng.next() * 14) * (1.2 - Math.abs(u - 0.5) * 1.1);
            rMin = Math.min(rMin, r);
            const px = cx + (u - 0.5) * len;
            ctx.moveTo(px + r, base - r);
            ctx.arc(px, base - r, r, 0, Math.PI * 2);
          }
          ctx.rect(cx - len / 2, base - rMin, len, rMin);
        }
        ctx.fillStyle = def.color;
        ctx.globalAlpha = def.alpha;
        ctx.fill('nonzero');
        const s = new Sprite(Texture.from(c));
        s.position.set(x0, 0);
        node.addChild(s);
        return { def, node };
      }
      case 'ridge': {
        const n = new ValueNoise(def.seed);
        const g = new Graphics();
        const pts: number[] = [];
        for (let x = x0; x <= x1 + 8; x += 8) {
          const y = h * (def.base - def.amp * n.fbm2((x / w) * def.freq, 0.5, 4));
          pts.push(x, y);
        }
        g.moveTo(x0, h);
        for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!);
        g.lineTo(x1 + 8, h)
          .closePath()
          .fill(hex(def.color));
        g.moveTo(pts[0]!, pts[1]!);
        for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!);
        g.stroke({ color: 0x2b2238, width: 2, alpha: def.outline });
        node.addChild(g);
        return { def, node };
      }
      case 'fog': {
        // A soft, horizontally tileable band (periodic noise), drifted via tilePosition.
        const fw = 512,
          fh = Math.max(8, Math.ceil(h * def.height * 2));
        const c = document.createElement('canvas');
        c.width = fw;
        c.height = fh;
        const ctx = c.getContext('2d')!;
        const img = ctx.createImageData(fw, fh);
        const n = new ValueNoise(`fog${def.y}`);
        const [r, g, b] = [1, 3, 5].map((i) => parseInt(def.color.slice(i, i + 2), 16)) as [
          number,
          number,
          number,
        ];
        for (let x = 0; x < fw; x++) {
          const a = (x / fw) * Math.PI * 2;
          const thick = 0.45 + 0.55 * n.fbm2(Math.cos(a) * 1.5 + 5, Math.sin(a) * 1.5 + 5, 3);
          for (let y = 0; y < fh; y++) {
            const v = (y / fh - 0.5) * 2;
            const k = Math.exp(-(v * v) / (0.18 * thick));
            const i = (y * fw + x) * 4;
            img.data[i] = r;
            img.data[i + 1] = g;
            img.data[i + 2] = b;
            img.data[i + 3] = 255 * def.alpha * k * thick;
          }
        }
        ctx.putImageData(img, 0, 0);
        const t = new TilingSprite({ texture: Texture.from(c), width: x1 - x0, height: fh });
        t.position.set(x0, h * (def.y + def.height / 2) - fh / 2);
        node.addChild(t);
        return { def, node, drift: { sprite: t, speed: def.speed } };
      }
      case 'chapel': {
        const g = new Graphics();
        const s = def.scale * (h / 720);
        const cx = w * def.x,
          by = h * def.base;
        // Nave + tower + roof, a little crooked (unfinished world).
        g.rect(cx - 70 * s, by - 70 * s, 110 * s, 70 * s).fill(hex(def.stone));
        g.poly([
          cx - 78 * s,
          by - 68 * s,
          cx - 15 * s,
          by - 112 * s,
          cx + 48 * s,
          by - 68 * s,
        ]).fill(hex(def.roof));
        g.rect(cx + 30 * s, by - 140 * s, 36 * s, 140 * s).fill(hex(def.stone));
        g.poly([
          cx + 24 * s,
          by - 138 * s,
          cx + 48 * s,
          by - 186 * s,
          cx + 72 * s,
          by - 138 * s,
        ]).fill(hex(def.roof));
        // Unfinished: the tower's right edge dissolves into pencil lines.
        for (let i = 0; i < 6; i++)
          g.moveTo(cx + 66 * s, by - (20 + i * 20) * s).lineTo(
            cx + (74 + (i % 3) * 5) * s,
            by - (26 + i * 20) * s,
          );
        g.stroke({ color: 0xb9b4aa, width: 1.2, alpha: 0.8 });
        // Lit windows.
        const win = hex(def.window);
        g.roundRect(cx - 45 * s, by - 52 * s, 14 * s, 24 * s, 7 * s).fill(win);
        g.roundRect(cx - 12 * s, by - 52 * s, 14 * s, 24 * s, 7 * s).fill(win);
        g.circle(cx + 48 * s, by - 112 * s, 8 * s).fill(win);
        g.circle(cx + 48 * s, by - 112 * s, 22 * s).fill({ color: win, alpha: 0.15 });
        g.rect(cx - 70 * s, by - 70 * s, 110 * s, 70 * s).stroke({
          color: 0x2b2238,
          width: 1.5,
          alpha: 0.5,
        });
        node.addChild(g);
        return { def, node };
      }
      case 'waystones': {
        const rng = new Rng(def.seed);
        const g = new Graphics();
        const s = def.scale * (h / 720);
        for (let i = 0; i < def.count; i++) {
          const x =
            w * (def.xMin + ((i + 0.5) / def.count) * (def.xMax - def.xMin)) +
            (rng.next() - 0.5) * 40;
          const by = h * def.base + rng.next() * 6;
          const sh = (34 + rng.next() * 26) * s,
            sw = (12 + rng.next() * 8) * s;
          const lean = (rng.next() - 0.5) * 8 * s;
          g.poly([
            x - sw,
            by,
            x - sw * 0.8 + lean,
            by - sh,
            x + lean,
            by - sh - 6 * s,
            x + sw * 0.8 + lean,
            by - sh * 0.9,
            x + sw,
            by,
          ])
            .fill(hex(def.color))
            .stroke({ color: 0x2b2238, width: 1.6, alpha: 0.7 });
          // A glowing rune: the waystones remember what the world forgot.
          g.circle(x + lean * 0.5, by - sh * 0.55, 3 * s).fill({ color: 0xf6d38a, alpha: 0.9 });
          g.circle(x + lean * 0.5, by - sh * 0.55, 9 * s).fill({ color: 0xf6d38a, alpha: 0.18 });
        }
        node.addChild(g);
        return { def, node };
      }
      case 'deadTrees': {
        const rng = new Rng(def.seed);
        const g = new Graphics();
        const s = def.scale * (h / 720);
        const branch = (x: number, y: number, ang: number, len: number, depth: number) => {
          const ex = x + Math.cos(ang) * len,
            ey = y + Math.sin(ang) * len;
          g.moveTo(x, y)
            .lineTo(ex, ey)
            .stroke({ color: hex(def.color), width: Math.max(1, depth * 1.6 * s), cap: 'round' });
          if (depth <= 0) return;
          const kids = depth > 2 ? 2 : 1 + rng.int(0, 1);
          for (let k = 0; k < kids; k++)
            branch(
              ex,
              ey,
              ang + (rng.next() - 0.5) * 1.1 + (k === 0 ? -0.25 : 0.25),
              len * (0.62 + rng.next() * 0.15),
              depth - 1,
            );
        };
        for (let i = 0; i < def.count; i++) {
          const x = w * (def.xMin + rng.next() * (def.xMax - def.xMin));
          branch(
            x,
            h * def.base,
            -Math.PI / 2 + (rng.next() - 0.5) * 0.25,
            (40 + rng.next() * 25) * s,
            5,
          );
        }
        node.addChild(g);
        return { def, node };
      }
      case 'ground': {
        const rng = new Rng(def.seed);
        const n = new ValueNoise(def.seed);
        const g = new Graphics();
        const by = h * def.base;
        g.moveTo(x0, h);
        for (let x = x0; x <= x1 + 10; x += 10) g.lineTo(x, by + (n.noise2(x / 90, 0) - 0.5) * 8);
        g.lineTo(x1 + 10, h)
          .closePath()
          .fill(hex(def.color));
        g.moveTo(x0, by);
        for (let x = x0; x <= x1 + 10; x += 10) g.lineTo(x, by + (n.noise2(x / 90, 0) - 0.5) * 8);
        g.stroke({ color: 0x2b2238, width: 2, alpha: 0.6 });
        // Paler worn path where the battle line stands.
        g.ellipse(w / 2, by + (h - by) * 0.35, w * 0.48, (h - by) * 0.22).fill({
          color: 0xf3e9d2,
          alpha: 0.08,
        });
        for (let i = 0; i < def.tufts; i++) {
          const x = x0 + rng.next() * (x1 - x0);
          const y = by + 4 + rng.next() * (h - by - 6);
          const t = 4 + rng.next() * 6;
          g.moveTo(x - 3, y)
            .lineTo(x - 4, y - t)
            .moveTo(x, y)
            .lineTo(x + 1, y - t * 1.3)
            .moveTo(x + 3, y)
            .lineTo(x + 5, y - t);
        }
        g.stroke({ color: hex(def.tuft), width: 1.4, alpha: 0.9, cap: 'round' });
        node.addChild(g);
        return { def, node };
      }
      case 'blanking': {
        // The world's unwritten edge: bare paper with pencil construction lines.
        const n = new ValueNoise(def.seed);
        const g = new Graphics();
        const edgeW = w * def.width;
        const left = def.side === 'left';
        const pts: number[] = [];
        for (let y = -10; y <= h + 10; y += 12) {
          const off = edgeW * (0.75 + n.fbm2(y / 120, 0.3, 3) * 0.5);
          pts.push(left ? off : w - off, y);
        }
        const outer = left ? x0 : x1;
        g.moveTo(outer, -10);
        for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!);
        g.lineTo(outer, h + 10)
          .closePath()
          .fill({ color: 0xfbfaf7, alpha: 0.92 });
        for (let i = 0; i < pts.length; i += 2)
          if (i % 6 === 0) {
            const px = pts[i]!,
              py = pts[i + 1]!;
            g.moveTo(px, py).lineTo(px + (left ? 30 : -30) * n.noise2(py / 40, 2), py + 10);
          }
        g.stroke({ color: 0xb9b4aa, width: 1, alpha: 0.7 });
        node.addChild(g);
        return { def, node };
      }
    }
  }
}
