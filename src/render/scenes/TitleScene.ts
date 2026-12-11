import { Container, Graphics, Sprite } from 'pixi.js';
import { Rng } from '../../core/rng';
import { ValueNoise } from '../noise';
import { PALETTE, lerpColor } from '../palette';
import { Scene } from '../pixi/scene';
import { gradientTexture } from '../textures/generated';
import { DriftingPages, Glow, GlyphEmitter, PaperGrain } from './ambient';

/**
 * Title backdrop: dusk over the moor road. On the far ridge, the towers of Quillhaven,
 * half swallowed by a white hole in the world. A lantern waits on the road.
 * (story_bible.md, Prologue P-3 image.)
 */
export class TitleScene extends Scene {
  private sky!: Sprite;
  private stars = new Graphics();
  private layers: Graphics[] = [];
  private city = new Graphics();
  private blank = new Graphics();
  private road = new Graphics();
  private lantern = new Glow(0xbfd8ff, 90, 1.7);
  private lanternCore = new Glow(0xffffff, 18, 0.3);
  private glyphs = new GlyphEmitter(6, PALETTE.pale.pencil);
  private pages = new DriftingPages(9);
  private grain = new PaperGrain(0.5);
  private noise = new ValueNoise('title-ridges');
  private time = 0;
  private starSeeds: { x: number; y: number; r: number; p: number }[] = [];
  private blankCentre = { x: 0, y: 0, r: 0 };

  build(): void {
    this.sky = new Sprite(
      gradientTexture([
        [0, '#1c1830'],
        [0.38, '#3c4a9e'],
        [0.66, '#c98f7a'],
        [0.8, '#efc89a'],
        [1, '#f3e9d2'],
      ]),
    );
    const rng = new Rng('stars');
    for (let i = 0; i < 90; i++)
      this.starSeeds.push({
        x: rng.next(),
        y: rng.next() * 0.42,
        r: rng.range(0.6, 1.8),
        p: rng.range(0, 6.28),
      });
    for (let i = 0; i < 3; i++) this.layers.push(new Graphics());
    const world = new Container();
    world.addChild(
      this.sky,
      this.stars,
      this.layers[0]!,
      this.city,
      this.blank,
      this.glyphs.root,
      this.layers[1]!,
      this.road,
      this.layers[2]!,
      this.lantern.sprite,
      this.lanternCore.sprite,
      this.pages.root,
    );
    this.root.addChild(world, this.grain.sprite);
  }

  layout(): void {
    const { width: w, height: h } = this.ctx;
    this.sky.width = w;
    this.sky.height = h;
    this.grain.resize(w, h);
    this.pages.resize(w, h);

    const ridge = (
      g: Graphics,
      base: number,
      amp: number,
      freq: number,
      seed: number,
      color: number,
    ) => {
      g.clear();
      const pts: number[] = [];
      const steps = 80;
      for (let i = 0; i <= steps; i++) {
        const x = (i / steps) * w;
        const n = this.noise.fbm1((i / steps) * freq + seed, 4);
        pts.push(x, h * base - (n - 0.5) * amp * h);
      }
      g.poly([...pts, w, h, 0, h]).fill({ color });
      // Ink line along the crest, thickness gently varying for a hand-inked feel.
      g.moveTo(pts[0]!, pts[1]!);
      for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!);
      g.stroke({ color: PALETTE.ink.outline, width: 2, alpha: 0.55 });
      return pts;
    };

    const far = ridge(
      this.layers[0]!,
      0.6,
      0.12,
      3,
      11,
      lerpColor(0x8d7fae, PALETTE.paper.shade, 0.35),
    );
    ridge(this.layers[1]!, 0.72, 0.1, 4, 37, lerpColor(0x4b4466, 0x6b5a5a, 0.4));
    ridge(this.layers[2]!, 0.86, 0.08, 5, 71, lerpColor(PALETTE.ink.outline, 0x3a2f3a, 0.3));

    // Quillhaven on the far ridge at ~68% across.
    const cx = w * 0.68;
    const idx = Math.round((cx / w) * 80) * 2;
    const groundY = far[idx + 1] ?? h * 0.6;
    this.drawCity(cx, groundY, Math.min(w, h * 1.8) * 0.16);

    // The white hole: an irregular blob with a pencil-grey frayed edge.
    const r = Math.min(w, h) * 0.085;
    this.blankCentre = { x: cx + r * 0.25, y: groundY - r * 1.05, r };
    this.drawBlank();
    this.glyphs.x = this.blankCentre.x;
    this.glyphs.y = this.blankCentre.y - r * 0.3;
    this.glyphs.radius = r;

    // Road winding from the foreground up to the city.
    this.road.clear();
    const roadPts: [number, number][] = [
      [w * 0.18, h],
      [w * 0.34, h * 0.9],
      [w * 0.3, h * 0.82],
      [w * 0.5, h * 0.74],
      [cx - w * 0.02, groundY + h * 0.02],
    ];
    this.road.moveTo(roadPts[0]![0], roadPts[0]![1]);
    for (let i = 1; i < roadPts.length; i++) {
      const [px, py] = roadPts[i - 1]!;
      const [x, y] = roadPts[i]!;
      this.road.quadraticCurveTo((px + x) / 2 + w * 0.03, (py + y) / 2, x, y);
    }
    this.road.stroke({ color: PALETTE.paper.shade, width: Math.max(4, w * 0.012), alpha: 0.35 });

    this.lantern.sprite.position.set(w * 0.31, h * 0.84);
    this.lanternCore.sprite.position.copyFrom(this.lantern.sprite.position);
  }

  private drawCity(cx: number, groundY: number, size: number): void {
    const g = this.city.clear();
    const rng = new Rng('quillhaven');
    const color = lerpColor(0x5b4f7a, PALETTE.paper.shade, 0.25);
    for (let i = 0; i < 11; i++) {
      const x = cx + (i - 5) * size * 0.11 + rng.range(-4, 4);
      const tw = size * rng.range(0.05, 0.09);
      const th = size * rng.range(0.25, 0.75) * (1 - Math.abs(i - 5) / 8);
      g.rect(x - tw / 2, groundY - th, tw, th + 4).fill({ color });
      // Pointed roof (a reading tower's spire).
      g.poly([
        x - tw * 0.65,
        groundY - th,
        x,
        groundY - th - tw * 1.6,
        x + tw * 0.65,
        groundY - th,
      ]).fill({
        color,
      });
      // A few lit windows.
      for (let wv = 0; wv < 3; wv++)
        if (rng.chance(0.5))
          g.rect(x - 1.5, groundY - th * rng.range(0.3, 0.85), 3, 4).fill({
            color: 0xf6d38a,
            alpha: 0.8,
          });
    }
  }

  private drawBlank(): void {
    const { x, y, r } = this.blankCentre;
    const g = this.blank.clear();
    const pts: number[] = [];
    const steps = 64;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const wob =
        0.82 +
        0.3 * this.noise.fbm2(Math.cos(a) * 1.5 + 5, Math.sin(a) * 1.5 + this.time * 0.08, 3);
      pts.push(x + Math.cos(a) * r * wob * 1.25, y + Math.sin(a) * r * wob);
    }
    g.poly(pts).fill({ color: PALETTE.pale.white });
    g.poly(pts).stroke({ color: PALETTE.pale.pencil, width: 1.5, alpha: 0.9 });
    // Hatched pencil fray just outside the edge.
    for (let i = 0; i < pts.length; i += 4) {
      const px = pts[i]!,
        py = pts[i + 1]!;
      const dx = px - x,
        dy = py - y;
      g.moveTo(px, py)
        .lineTo(px + dx * 0.08, py + dy * 0.08)
        .stroke({ color: PALETTE.pale.pencil, width: 1, alpha: 0.6 });
    }
  }

  update(dt: number): void {
    const motion = this.ctx.reduceMotion ? 0.25 : 1;
    this.time += dt * motion;
    const { width: w, height: h } = this.ctx;

    this.stars.clear();
    for (const s of this.starSeeds) {
      const tw = 0.55 + 0.45 * Math.sin(this.time * 1.4 + s.p);
      this.stars.circle(s.x * w, s.y * h, s.r).fill({ color: 0xfff6e0, alpha: tw * 0.9 });
    }
    // The hole breathes slowly; redraw ~10 fps to keep it cheap.
    if (Math.floor(this.time * 10) !== Math.floor((this.time - dt * motion) * 10)) this.drawBlank();

    this.lantern.update(this.time, motion);
    this.lanternCore.update(this.time * 1.3, motion);
    this.glyphs.update(dt, motion);
    this.pages.update(dt, this.time, motion);
  }
}
