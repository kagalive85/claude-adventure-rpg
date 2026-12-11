import { Container } from 'pixi.js';

export interface SceneContext {
  width: number;
  height: number;
  reduceMotion: boolean;
}

/** A full-screen Pixi scene. Exactly one is active at a time. */
export abstract class Scene {
  readonly root = new Container();
  protected ctx: SceneContext = { width: 1, height: 1, reduceMotion: false };

  /** Build display objects. Called once before first enter. */
  abstract build(): void;
  /** Per-frame update, dt in seconds. */
  abstract update(dt: number): void;
  /** Re-layout for a new viewport size. */
  abstract layout(): void;

  setContext(ctx: SceneContext): void {
    const sizeChanged = ctx.width !== this.ctx.width || ctx.height !== this.ctx.height;
    this.ctx = ctx;
    if (sizeChanged) this.layout();
  }

  destroy(): void {
    this.root.destroy({ children: true });
  }
}
