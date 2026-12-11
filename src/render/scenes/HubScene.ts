import { Graphics, Sprite } from 'pixi.js';
import { PALETTE } from '../palette';
import { Scene } from '../pixi/scene';
import { gradientTexture } from '../textures/generated';
import { DriftingPages, Glow, PaperGrain } from './ambient';

/**
 * Placeholder Scriptorium (M1): the Reading Desk alone in the margin, lit by one lamp.
 * The full diorama arrives in M5 (scriptorium_idle_spec.md §1).
 */
export class HubScene extends Scene {
  private sky!: Sprite;
  private island = new Graphics();
  private desk = new Graphics();
  private lamp = new Glow(0xffc46b, 260, 2.2);
  private pages = new DriftingPages(14);
  private grain = new PaperGrain(0.45);
  private time = 0;
  private lampBaseY = 0;

  build(): void {
    this.sky = new Sprite(
      gradientTexture([
        [0, '#2b2238'],
        [0.55, '#5a4f86'],
        [1, '#e2d3b0'],
      ]),
    );
    this.root.addChild(
      this.sky,
      this.pages.root,
      this.island,
      this.desk,
      this.lamp.sprite,
      this.grain.sprite,
    );
  }

  layout(): void {
    const { width: w, height: h } = this.ctx;
    this.sky.width = w;
    this.sky.height = h;
    this.grain.resize(w, h);
    this.pages.resize(w, h);

    // A floating island of vellum: a torn-edged page curling at the corners.
    const cx = w * 0.5,
      cy = h * 0.72,
      iw = Math.min(w * 0.6, 900),
      ih = iw * 0.16;
    this.island.clear();
    this.island
      .ellipse(cx, cy, iw / 2, ih / 2)
      .fill({ color: PALETTE.paper.base })
      .stroke({ color: PALETTE.ink.outline, width: 3 });
    this.island
      .ellipse(cx, cy + ih * 0.18, iw / 2.05, ih / 2.6)
      .fill({ color: PALETTE.paper.shade, alpha: 0.7 });

    // The Reading Desk silhouette.
    const dw = iw * 0.22,
      dh = dw * 0.45,
      dx = cx - dw / 2,
      dy = cy - dh - ih * 0.1;
    this.desk.clear();
    this.desk
      .rect(dx, dy, dw, dh * 0.18)
      .fill({ color: 0x5a4433 })
      .stroke({ color: PALETTE.ink.outline, width: 2 });
    for (const lx of [dx + dw * 0.08, dx + dw * 0.86])
      this.desk.rect(lx, dy + dh * 0.18, dw * 0.06, dh * 0.82).fill({ color: 0x4a3828 });
    // Open book on the desk.
    this.desk
      .poly([cx - dw * 0.2, dy, cx, dy - dh * 0.12, cx + dw * 0.2, dy, cx, dy + 2])
      .fill({ color: PALETTE.paper.base })
      .stroke({ color: PALETTE.ink.outline, width: 1.5 });
    // Lamp post.
    const lampX = dx + dw * 0.85,
      lampY = dy - dh * 0.55;
    this.desk.rect(lampX - 2, lampY, 4, dh * 0.55).fill({ color: PALETTE.ink.outline });
    this.desk
      .circle(lampX, lampY, 7)
      .fill({ color: 0xffe2a8 })
      .stroke({ color: PALETTE.ink.outline, width: 2 });
    this.lamp.sprite.position.set(lampX, lampY);
    this.lampBaseY = lampY;
  }

  update(dt: number): void {
    const motion = this.ctx.reduceMotion ? 0.25 : 1;
    this.time += dt * motion;
    this.lamp.update(this.time, motion);
    this.pages.update(dt, this.time, motion);
    const bob = Math.sin(this.time * 0.6) * 4 * motion;
    this.island.y = this.desk.y = bob;
    this.lamp.sprite.y = this.lampBaseY + bob;
  }
}
