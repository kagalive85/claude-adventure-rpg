import type { Container } from 'pixi.js';
import type { RigDef } from './schema';

/** Common interface for anything that stands on the battlefield (humanoid rigs, blobs). */
export interface PlayOptions {
  /** Crossfade seconds from the current clip (default 0.12). */
  fade?: number;
  /** Clip to play when a one-shot clip ends; `null` holds the last frame. */
  then?: string | null;
  /** Playback speed multiplier. */
  speed?: number;
}

export type ActorEvent = 'hit' | 'flash' | 'end' | (string & {});

export interface Actor {
  readonly def: RigDef;
  /** Place this in a scene; its origin is the actor's feet. */
  readonly view: Container;
  readonly clip: string;
  play(clip: string, opts?: PlayOptions): void;
  setExpression(expression: string): void;
  /** 1 = faces right (allies), -1 = faces left (enemies). */
  setFacing(dir: 1 | -1): void;
  /** Brief white flash and shake (on taking damage). */
  flash(): void;
  /** Advance by dt seconds. */
  update(dt: number): void;
  on(listener: (event: ActorEvent, clip: string) => void): () => void;
  destroy(): void;
}

/** One-shot clips that hold their last frame instead of returning to idle. */
export const HOLD_CLIPS = new Set(['defeat', 'victory']);

/** Small deterministic LCG so blinks and idle phases differ per actor without Math.random. */
export function makeJitter(seed: string): () => number {
  let s = 2166136261;
  for (let i = 0; i < seed.length; i++) s = Math.imul(s ^ seed.charCodeAt(i), 16777619);
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
