import { Container, Graphics, Sprite, Text, TilingSprite } from 'pixi.js';
import { Rng } from '../../core/rng';
import { PALETTE } from '../palette';
import { glowTexture, paperGrainTexture } from '../textures/generated';

/** Reusable ambient elements shared by title and hub backdrops. */

export class PaperGrain {
  readonly sprite: TilingSprite;
  constructor(alpha = 0.55) {
    this.sprite = new TilingSprite({ texture: paperGrainTexture(), width: 1, height: 1 });
    this.sprite.blendMode = 'multiply';
    this.sprite.alpha = alpha;
  }
  resize(w: number, h: number): void {
    this.sprite.width = w;
    this.sprite.height = h;
  }
}

interface Page {
  g: Graphics;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  phase: number;
}

/** Loose pages drifting across the screen like leaves. */
export class DriftingPages {
  readonly root = new Container();
  private pages: Page[] = [];
  private w = 1;
  private h = 1;

  constructor(
    count: number,
    private readonly rng = new Rng('pages'),
  ) {
    for (let i = 0; i < count; i++) {
      const g = new Graphics();
      const pw = this.rng.range(14, 26);
      const ph = pw * 1.3;
      g.rect(-pw / 2, -ph / 2, pw, ph).fill({ color: PALETTE.paper.base });
      g.rect(-pw / 2, -ph / 2, pw, ph).stroke({ color: PALETTE.ink.outline, width: 1, alpha: 0.5 });
      for (let l = 0; l < 4; l++) {
        const y = -ph / 2 + ph * (0.22 + l * 0.17);
        g.moveTo(-pw * 0.32, y)
          .lineTo(pw * (0.32 - this.rng.range(0, 0.25)), y)
          .stroke({ color: PALETTE.ink.outline, width: 1, alpha: 0.35 });
      }
      this.root.addChild(g);
      this.pages.push({
        g,
        x: this.rng.next(),
        y: this.rng.next(),
        vx: this.rng.range(0.008, 0.025),
        vy: this.rng.range(-0.004, 0.012),
        rot: this.rng.range(0, Math.PI * 2),
        vr: this.rng.range(-0.6, 0.6),
        phase: this.rng.range(0, Math.PI * 2),
      });
    }
  }

  resize(w: number, h: number): void {
    this.w = w;
    this.h = h;
  }

  update(dt: number, time: number, motion: number): void {
    for (const p of this.pages) {
      p.x += p.vx * dt * motion;
      p.y += (p.vy + Math.sin(time * 0.7 + p.phase) * 0.006) * dt * motion;
      p.rot += p.vr * dt * motion;
      if (p.x > 1.05) {
        p.x = -0.05;
        p.y = this.rng.range(0, 0.8);
      }
      if (p.y > 1.05) p.y = -0.05;
      if (p.y < -0.05) p.y = 1.05;
      p.g.position.set(p.x * this.w, p.y * this.h);
      p.g.rotation = p.rot;
      // Fake 3D flutter by squashing X.
      p.g.scale.x = 0.35 + 0.65 * Math.abs(Math.cos(time * 1.3 + p.phase));
    }
  }
}

interface Glyph {
  t: Text;
  life: number;
  max: number;
  vx: number;
  vy: number;
}

/** Letters peeling away and rising: the signature "going vellum" effect. */
export class GlyphEmitter {
  readonly root = new Container();
  private glyphs: Glyph[] = [];
  private pool: Text[] = [];
  private acc = 0;
  private readonly letters = 'abcdefghijklmnopqrstuvwxyzæþð&';
  x = 0;
  y = 0;
  radius = 40;

  constructor(
    private readonly rate: number,
    private readonly color: number,
    private readonly rng = new Rng('glyphs'),
  ) {}

  update(dt: number, motion: number): void {
    this.acc += dt * this.rate * motion;
    while (this.acc >= 1) {
      this.acc -= 1;
      this.spawn();
    }
    for (let i = this.glyphs.length - 1; i >= 0; i--) {
      const g = this.glyphs[i]!;
      g.life += dt;
      const k = g.life / g.max;
      g.t.x += g.vx * dt;
      g.t.y += g.vy * dt;
      g.t.rotation += g.vx * 0.002;
      g.t.alpha = Math.sin(Math.PI * Math.min(1, k)) * 0.85;
      if (k >= 1) {
        this.root.removeChild(g.t);
        this.pool.push(g.t);
        this.glyphs.splice(i, 1);
      }
    }
  }

  private spawn(): void {
    const t =
      this.pool.pop() ??
      new Text({
        text: 'a',
        style: { fontFamily: 'Cormorant Garamond, serif', fontSize: 18, fill: this.color },
      });
    t.text = this.letters[this.rng.int(0, this.letters.length - 1)]!;
    t.anchor.set(0.5);
    const a = this.rng.range(0, Math.PI * 2);
    t.position.set(
      this.x + Math.cos(a) * this.radius * this.rng.range(0.3, 1),
      this.y + Math.sin(a) * this.radius * 0.5,
    );
    t.scale.set(this.rng.range(0.6, 1.3));
    t.alpha = 0;
    this.root.addChild(t);
    this.glyphs.push({
      t,
      life: 0,
      max: this.rng.range(2.5, 5),
      vx: this.rng.range(-12, 12),
      vy: this.rng.range(-30, -14),
    });
  }
}

/** A warm flickering light (lamps, Gloam's lantern). */
export class Glow {
  readonly sprite = new Sprite(glowTexture());
  constructor(
    color: number,
    private readonly base: number,
    private readonly seed = 0,
  ) {
    this.sprite.anchor.set(0.5);
    this.sprite.tint = color;
    this.sprite.blendMode = 'add';
  }
  update(time: number, motion: number): void {
    const flicker =
      1 + motion * (0.06 * Math.sin(time * 7.3 + this.seed) + 0.04 * Math.sin(time * 13.1));
    this.sprite.width = this.sprite.height = this.base * flicker;
  }
}
