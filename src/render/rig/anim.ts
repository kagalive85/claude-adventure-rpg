import type { Clip, Key } from './schema';

/** Animation sampling (pure). Poses are offsets added to a part's rest transform. */
export interface Pose {
  x: number;
  y: number;
  rot: number;
  sx: number;
  sy: number;
}

export const REST_POSE: Readonly<Pose> = { x: 0, y: 0, rot: 0, sx: 1, sy: 1 };

export function ease(name: Key['ease'], t: number): number {
  switch (name) {
    case 'in':
      return t * t;
    case 'out':
      return 1 - (1 - t) * (1 - t);
    case 'inOut':
      return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    case 'back': {
      const c = 1.70158;
      return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
    }
    case 'snap':
      return t < 1 ? 0 : 1;
    case 'linear':
    default:
      return t;
  }
}

type Channel = 'x' | 'y' | 'rot' | 'sx' | 'sy';
const DEFAULTS: Record<Channel, number> = { x: 0, y: 0, rot: 0, sx: 1, sy: 1 };

/**
 * Sample one channel of a track at time t. Keys that omit the channel are skipped,
 * so each channel interpolates between the keys that define it. The ease of the
 * *destination* key shapes the segment.
 */
function sampleChannel(keys: readonly Key[], ch: Channel, t: number): number {
  let prev: Key | undefined;
  for (const k of keys) {
    const v = k[ch];
    if (v === undefined) continue;
    if (k.t >= t) {
      if (!prev) return v;
      const pv = prev[ch]!;
      const span = k.t - prev.t;
      const u = span <= 0 ? 1 : (t - prev.t) / span;
      return pv + (v - pv) * ease(k.ease, u);
    }
    prev = k;
  }
  return prev ? prev[ch]! : DEFAULTS[ch];
}

export function sampleTrack(keys: readonly Key[], t: number): Pose {
  return {
    x: sampleChannel(keys, 'x', t),
    y: sampleChannel(keys, 'y', t),
    rot: sampleChannel(keys, 'rot', t),
    sx: sampleChannel(keys, 'sx', t),
    sy: sampleChannel(keys, 'sy', t),
  };
}

/** Map clip-local time for looping/non-looping clips. */
export function clipTime(clip: Clip, elapsed: number): number {
  if (clip.loop) return ((elapsed % clip.duration) + clip.duration) % clip.duration;
  return Math.min(elapsed, clip.duration);
}

export function sampleClip(clip: Clip, elapsed: number): Map<string, Pose> {
  const t = clipTime(clip, elapsed);
  const out = new Map<string, Pose>();
  for (const [part, keys] of Object.entries(clip.tracks)) out.set(part, sampleTrack(keys, t));
  return out;
}

/** Events crossed while advancing from `from` to `to` (elapsed seconds; handles loop wrap). */
export function eventsBetween(
  clip: Pick<Clip, 'duration' | 'loop' | 'events'>,
  from: number,
  to: number,
): string[] {
  if (to <= from || clip.events.length === 0) return [];
  const out: string[] = [];
  // An event at t = 0 fires on the first advance after the clip starts.
  const after = (at: number) => at > from || (from === 0 && at === 0);
  if (!clip.loop) {
    for (const e of clip.events) if (after(e.t) && e.t <= to) out.push(e.name);
    return out;
  }
  const d = clip.duration;
  const startCycle = Math.floor(from / d);
  const endCycle = Math.floor(to / d);
  for (let c = startCycle; c <= endCycle; c++)
    for (const e of clip.events) {
      const at = c * d + e.t;
      if (after(at) && at <= to) out.push(e.name);
    }
  return out;
}

/** Blend two poses (used to crossfade between clips). */
export function mixPose(a: Pose, b: Pose, t: number): Pose {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    rot: a.rot + (b.rot - a.rot) * t,
    sx: a.sx + (b.sx - a.sx) * t,
    sy: a.sy + (b.sy - a.sy) * t,
  };
}
