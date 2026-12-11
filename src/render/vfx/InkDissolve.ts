import { Container, Sprite, Texture, type Rectangle } from 'pixi.js';
import { makeJitter } from '../rig/actor';

/**
 * Defeat effect (art_direction_spec.md §6): the unit's ink lifts off the page as droplets that
 * drift up and fade, while the figure itself bleaches out. Nothing dies, it is "unwritten".
 */
let dotTex: Texture | undefined;
function dotTexture(): Texture {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(8, 8, 7, 0, Math.PI * 2);
  ctx.fill();
  dotTex = Texture.from(c);
  return dotTex;
}

interface Drop {
  s: Sprite;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
}

const INK = [0x2b2238, 0x3c4a9e, 0x1c1830, 0x4b3790];

export class InkDissolve {
  readonly layer = new Container();
  private readonly drops: Drop[] = [];
  private t = 0;
  done = false;

  constructor(
    private readonly target: Container,
    private readonly duration = 0.9,
    seed = 'ink',
  ) {
    const j = makeJitter(seed);
    const b: Rectangle = target.getLocalBounds().rectangle;
    const n = Math.round(Math.min(60, Math.max(18, (b.width * b.height) / 90)));
    for (let i = 0; i < n; i++) {
      const s = new Sprite(dotTexture());
      s.anchor.set(0.5);
      s.tint = INK[i % INK.length]!;
      s.position.set(target.x + b.x + j() * b.width, target.y + b.y + j() * b.height);
      const size = 0.15 + j() * 0.35;
      s.scale.set(size);
      s.alpha = 0;
      this.layer.addChild(s);
      this.drops.push({
        s,
        vx: (j() - 0.5) * 30,
        vy: -20 - j() * 50,
        life: -j() * duration * 0.6,
        max: 0.6 + j() * 0.6,
        size,
      });
    }
  }

  update(dt: number): void {
    if (this.done) return;
    this.t += dt;
    const k = Math.min(1, this.t / this.duration);
    this.target.alpha = 1 - k;
    let alive = 0;
    for (const d of this.drops) {
      d.life += dt;
      if (d.life < 0) {
        alive++;
        continue;
      }
      const u = d.life / d.max;
      if (u >= 1) {
        d.s.visible = false;
        continue;
      }
      alive++;
      d.vy -= 25 * dt;
      d.s.x += d.vx * dt;
      d.s.y += d.vy * dt;
      d.s.alpha = Math.sin(u * Math.PI) * 0.85;
      d.s.scale.set(d.size * (1 - u * 0.6));
    }
    if (k >= 1 && alive === 0) {
      this.done = true;
      this.layer.destroy({ children: true });
    }
  }
}
