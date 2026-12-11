import { Container, Graphics, Sprite, Texture, TilingSprite } from 'pixi.js';
import { Rng } from '../../core/rng';
import { ValueNoise } from '../noise';
import { glowTexture, gradientTexture, paperGrainTexture } from '../textures/generated';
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
      case 'window': {
        const rng = new Rng(def.seed);
        const g = new Graphics();
        const wx = w * (def.x - def.w / 2),
          wy = h * def.y,
          ww = w * def.w,
          wh = h * def.h;
        const r = ww / 2;
        const archTop = wy + r;
        const opening = (gfx: Graphics) =>
          gfx
            .moveTo(wx, wy + wh)
            .lineTo(wx, archTop)
            .arc(wx + r, archTop, r, Math.PI, 0)
            .lineTo(wx + ww, wy + wh)
            .closePath();
        opening(g).fill(hex(def.sky));
        // Stars.
        for (let i = 0; i < 24; i++)
          g.circle(
            wx + rng.next() * ww,
            wy + r * 0.4 + rng.next() * wh * 0.4,
            0.6 + rng.next(),
          ).fill({ color: 0xf3e9d2, alpha: 0.4 + rng.next() * 0.5 });
        // Towers and bridges of the library-city.
        const skyline = wy + wh * 0.62;
        for (let x = wx + 2; x < wx + ww - 4;) {
          const tw = ww * (0.06 + rng.next() * 0.08);
          const th = wh * (0.08 + rng.next() * 0.22);
          const tx = Math.min(x, wx + ww - tw - 2);
          g.rect(tx, skyline - th, tw, th + 2).fill(hex(def.city));
          if (rng.chance(0.6))
            g.poly([
              tx - 2,
              skyline - th,
              tx + tw / 2,
              skyline - th - tw * 1.1,
              tx + tw + 2,
              skyline - th,
            ]).fill(hex(def.city));
          if (rng.chance(0.7))
            g.rect(tx + tw * 0.35, skyline - th * 0.6, tw * 0.3, tw * 0.4).fill({
              color: hex(def.lantern),
              alpha: 0.8,
            });
          x += tw + ww * 0.02;
        }
        // Empty street, then the canal full of lantern boats.
        g.rect(wx, skyline, ww, wh * 0.1).fill({ color: hex(def.city), alpha: 0.85 });
        const canalY = skyline + wh * 0.1;
        g.rect(wx, canalY, ww, wy + wh - canalY).fill({ color: hex(def.sky), alpha: 0.9 });
        for (let i = 0; i < def.boats; i++) {
          const bx = wx + 6 + rng.next() * (ww - 12);
          const by = canalY + 6 + rng.next() * (wy + wh - canalY - 10);
          g.circle(bx, by, 7).fill({ color: hex(def.lantern), alpha: 0.18 });
          g.circle(bx, by, 2.2).fill(hex(def.lantern));
          g.moveTo(bx, by + 3)
            .lineTo(bx, by + 7)
            .stroke({ color: hex(def.lantern), width: 1, alpha: 0.4 });
        }
        // Mullions and frame.
        const fc = hex(def.frame);
        g.moveTo(wx + r, wy)
          .lineTo(wx + r, wy + wh)
          .moveTo(wx, wy + wh * 0.55)
          .lineTo(wx + ww, wy + wh * 0.55);
        g.stroke({ color: fc, width: 5 });
        opening(g).stroke({ color: fc, width: 12 });
        opening(g).stroke({ color: 0x2b2238, width: 2, alpha: 0.7 });
        g.rect(wx - 14, wy + wh, ww + 28, 10)
          .fill(fc)
          .stroke({ color: 0x2b2238, width: 1.5, alpha: 0.7 });
        node.addChild(g);
        return { def, node };
      }
      case 'shelves': {
        const rng = new Rng(def.seed);
        const g = new Graphics();
        const top = h * def.top,
          bottom = h * def.bottom;
        const left = def.xMin <= 0 ? x0 : w * def.xMin,
          right = def.xMax >= 1 ? x1 : w * def.xMax;
        const rowH = (bottom - top) / def.rows;
        const wood = hex(def.wood);
        const a = def.alpha;
        g.rect(left, top, right - left, bottom - top).fill({ color: wood, alpha: a * 0.55 });
        for (let r = 0; r < def.rows; r++) {
          const y0 = top + r * rowH;
          const shelfY = y0 + rowH;
          for (let x = left + 6; x < right - 6;) {
            if (rng.chance(0.06)) {
              x += 10 + rng.next() * 30; // a gap where a book was taken
              continue;
            }
            const bw = 7 + rng.next() * 9;
            const bh = rowH * (0.6 + rng.next() * 0.32);
            const color = hex(rng.pick(def.spines));
            const lean = rng.chance(0.07) ? (rng.next() - 0.5) * 10 : 0;
            g.poly([
              x,
              shelfY - 3,
              x + lean,
              shelfY - 3 - bh,
              x + lean + bw,
              shelfY - 3 - bh,
              x + bw,
              shelfY - 3,
            ])
              .fill({ color, alpha: a })
              .stroke({ color: 0x2b2238, width: 1, alpha: 0.45 * a });
            if (rng.chance(0.5))
              g.rect(x + lean * 0.3 + 1.5, shelfY - 3 - bh * 0.75, bw - 3, 2).fill({
                color: 0xd9a441,
                alpha: 0.5 * a,
              });
            x += bw + 1;
          }
          g.rect(left, shelfY - 4, right - left, 7)
            .fill({ color: wood, alpha: a })
            .stroke({ color: 0x2b2238, width: 1.2, alpha: 0.5 * a });
        }
        for (let x = left; x <= right; x += Math.max(140, (right - left) / 4))
          g.rect(x - 4, top, 8, bottom - top).fill({ color: wood, alpha: a });
        node.addChild(g);
        return { def, node };
      }
      case 'glow': {
        const s = new Sprite(glowTexture(256));
        s.anchor.set(0.5);
        s.position.set(w * def.x, h * def.y);
        s.width = s.height = h * def.r * 2;
        s.tint = hex(def.color);
        s.alpha = def.alpha;
        s.blendMode = 'add';
        node.addChild(s);
        return { def, node };
      }
      case 'hole': {
        // Canvas 2D: a noisy ellipse of bare paper, pencil fray, letters drifting off the rim.
        const rng = new Rng(def.seed);
        const n = new ValueNoise(def.seed);
        const hw = w * def.w,
          hh = h * def.h;
        const pad = 60;
        const c = document.createElement('canvas');
        c.width = Math.ceil(hw + pad * 2);
        c.height = Math.ceil(hh + pad * 2);
        const ctx = c.getContext('2d')!;
        const cx = c.width / 2,
          cy = c.height / 2;
        const rim = (a: number) =>
          1 + (n.fbm2(Math.cos(a) * 1.4 + 3, Math.sin(a) * 1.4 + 3, 3) - 0.5) * 0.35;
        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, hw / 2 + pad);
        glow.addColorStop(0, 'rgba(251,250,247,0.55)');
        glow.addColorStop(1, 'rgba(251,250,247,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.beginPath();
        for (let i = 0; i <= 96; i++) {
          const a = (i / 96) * Math.PI * 2;
          const k = rim(a);
          const px = cx + Math.cos(a) * (hw / 2) * k,
            py = cy + Math.sin(a) * (hh / 2) * k;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = '#fbfaf7';
        ctx.fill();
        ctx.strokeStyle = 'rgba(185,180,170,0.9)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 70; i++) {
          const a = rng.next() * Math.PI * 2;
          const k = rim(a);
          const px = cx + Math.cos(a) * (hw / 2) * k,
            py = cy + Math.sin(a) * (hh / 2) * k;
          const len = 6 + rng.next() * 18;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len * 0.6);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(120,112,130,0.75)';
        ctx.font = '11px serif';
        const glyphs = 'abcdefghijklmnopqrstuvwxyzQH';
        for (let i = 0; i < 26; i++) {
          const a = rng.next() * Math.PI * 2;
          const d = 1.05 + rng.next() * 0.5;
          ctx.globalAlpha = 1.2 - d * 0.6;
          ctx.fillText(
            rng.pick([...glyphs]),
            cx + Math.cos(a) * (hw / 2) * d,
            cy + Math.sin(a) * (hh / 2) * d,
          );
        }
        const s = new Sprite(Texture.from(c));
        s.anchor.set(0.5);
        s.position.set(w * def.x, h * def.y);
        node.addChild(s);
        return { def, node };
      }
      case 'arch': {
        const rng = new Rng(def.seed);
        const g = new Graphics();
        const ow = w * def.open;
        const ox = (w - ow) / 2;
        const r = ow / 2;
        const oy = h * 0.06 + r;
        const stone = hex(def.stone);
        g.rect(x0, -10, x1 - x0, h + 20).fill(stone);
        g.moveTo(ox, h + 20)
          .lineTo(ox, oy)
          .arc(ox + r, oy, r, Math.PI, 0)
          .lineTo(ox + ow, h + 20)
          .closePath()
          .cut();
        // Block joints and a worn sill.
        for (let y = 0; y < h; y += 48)
          for (let x = x0 + ((y / 48) % 2) * 40; x < x1; x += 80) {
            const inside = x > ox - 10 && x < ox + ow + 10 && y > oy - r - 10;
            if (!inside) g.rect(x, y, 80, 48);
          }
        g.stroke({ color: 0x2b2238, width: 1, alpha: 0.35 });
        g.moveTo(ox, h)
          .lineTo(ox, oy)
          .arc(ox + r, oy, r, Math.PI, 0)
          .lineTo(ox + ow, h)
          .stroke({ color: 0x2b2238, width: 4, alpha: 0.8 });
        g.rect(ox - 30, h * 0.9, ow + 60, h * 0.1 + 10)
          .fill(stone)
          .stroke({ color: 0x2b2238, width: 2, alpha: 0.7 });
        for (let i = 0; i < 12; i++)
          g.circle(
            ox - 20 + rng.next() * (ow + 40),
            h * 0.92 + rng.next() * h * 0.06,
            1 + rng.next() * 2,
          ).fill({
            color: 0x2b2238,
            alpha: 0.25,
          });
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
