import type { Application } from 'pixi.js';
import { Graphics } from 'pixi.js';
import { PALETTE } from '../palette';
import type { Scene, SceneContext } from './scene';

/**
 * Owns the Pixi application and the active scene. Transitions use an ink-wash fade.
 */
export class SceneManager {
  private current: Scene | undefined;
  private built = new WeakSet<Scene>();
  private readonly veil = new Graphics();
  private veilAlpha = 0;
  private veilTarget = 0;
  private ctx: SceneContext;

  constructor(readonly app: Application) {
    this.ctx = { width: app.screen.width, height: app.screen.height, reduceMotion: false };
    app.stage.addChild(this.veil);
    app.ticker.add((t) => this.tick(t.deltaMS / 1000));
  }

  setReduceMotion(v: boolean): void {
    this.ctx = { ...this.ctx, reduceMotion: v };
    this.current?.setContext(this.ctx);
  }

  resize(width: number, height: number): void {
    this.ctx = { ...this.ctx, width, height };
    this.veil.clear().rect(0, 0, width, height).fill({ color: PALETTE.night.ink });
    this.current?.setContext(this.ctx);
  }

  async show(scene: Scene): Promise<void> {
    if (scene === this.current) return;
    if (this.current) {
      await this.fadeTo(1);
      this.app.stage.removeChild(this.current.root);
    }
    if (!this.built.has(scene)) {
      scene.build();
      this.built.add(scene);
    }
    scene.setContext(this.ctx);
    scene.layout();
    this.app.stage.addChildAt(scene.root, 0);
    this.current = scene;
    await this.fadeTo(0);
  }

  private fadeResolve: (() => void) | undefined;
  private fadeTo(target: number): Promise<void> {
    this.veilTarget = target;
    this.fadeResolve?.();
    return new Promise((res) => (this.fadeResolve = res));
  }

  private tick(dt: number): void {
    const speed = this.ctx.reduceMotion ? 8 : 3;
    if (this.veilAlpha !== this.veilTarget) {
      const step = speed * dt;
      this.veilAlpha =
        this.veilAlpha < this.veilTarget
          ? Math.min(this.veilTarget, this.veilAlpha + step)
          : Math.max(this.veilTarget, this.veilAlpha - step);
      if (this.veilAlpha === this.veilTarget) {
        this.fadeResolve?.();
        this.fadeResolve = undefined;
      }
    }
    this.veil.alpha = this.veilAlpha;
    this.veil.visible = this.veilAlpha > 0.001;
    this.current?.update(Math.min(dt, 0.1));
  }
}
