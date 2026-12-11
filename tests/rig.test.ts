import { describe, expect, it } from 'vitest';
import { RAW_BACKGROUNDS } from '@/render/bg/library';
import { validateBackgrounds } from '@/render/bg/schema';
import { REST_POSE, clipTime, ease, eventsBetween, mixPose, sampleTrack } from '@/render/rig/anim';
import { makeJitter } from '@/render/rig/actor';
import { blobOutline, blobBodyShapes, smoothClosedPath } from '@/render/rig/blobShape';
import {
  hexToRgb,
  lightOf,
  misprintOf,
  mixHex,
  resolveColor,
  rgbToHex,
  shadeOf,
} from '@/render/rig/colors';
import { RAW_CLIPS, RAW_FACES, RAW_RIGS, buildArtLibrary } from '@/render/rig/library';
import { pathBounds, tokenizePath } from '@/render/rig/pathBounds';
import type { Clip } from '@/render/rig/schema';
import { iou, normalizeMask, pairwiseIoU, type Mask } from '@/render/rig/silhouette';
import { applyToPoint, localMatrix, multiply, topoOrder, IDENTITY } from '@/render/rig/transform';
import { validateArt } from '@/render/rig/validateArt';

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const raw = () => ({ rigs: clone(RAW_RIGS), faces: clone(RAW_FACES), clips: clone(RAW_CLIPS) });

describe('pathBounds', () => {
  it('tokenizes compact numbers', () => {
    expect(tokenizePath('M1-2.5.5L3e1,4')).toEqual(['M', 1, -2.5, 0.5, 'L', 30, 4]);
  });
  it('bounds absolute and relative commands', () => {
    const b = pathBounds('M 0 0 L 10 5 l -20 3 H 30 v -12 Z');
    expect([b.minX, b.minY, b.maxX, b.maxY]).toEqual([-10, -4, 30, 8]);
  });
  it('includes curve control points (conservative)', () => {
    const b = pathBounds('M 0 0 Q 5 -10 10 0');
    expect(b.minY).toBeLessThanOrEqual(-5);
    expect(b.maxX).toBe(10);
  });
});

describe('anim', () => {
  it('eases hit their endpoints', () => {
    for (const e of ['linear', 'in', 'out', 'inOut', 'back'] as const) {
      expect(ease(e, 0)).toBeCloseTo(0);
      expect(ease(e, 1)).toBeCloseTo(1);
    }
    expect(ease('snap', 0.99)).toBe(0);
  });
  it('samples each channel between the keys that define it', () => {
    const keys = [
      { t: 0, x: 0, rot: 10 },
      { t: 1, x: 10 },
      { t: 2, rot: 30 },
    ];
    const p = sampleTrack(keys, 0.5);
    expect(p.x).toBeCloseTo(5);
    expect(p.rot).toBeCloseTo(15); // 10 → 30 over 0..2
    expect(p.sx).toBe(1);
    expect(sampleTrack(keys, 5).x).toBe(10); // holds last
  });
  const clip: Clip = {
    duration: 1,
    loop: true,
    events: [
      { t: 0, name: 'start' },
      { t: 0.5, name: 'hit' },
    ],
    tracks: {},
  };
  it('fires events across loop wraps and at t = 0', () => {
    expect(eventsBetween(clip, 0, 0.6)).toEqual(['start', 'hit']);
    expect(eventsBetween(clip, 0.6, 1.55)).toEqual(['start', 'hit']);
    expect(eventsBetween(clip, 0.2, 0.3)).toEqual([]);
    expect(eventsBetween({ ...clip, loop: false }, 0.4, 3)).toEqual(['hit']);
  });
  it('wraps and clamps clip time', () => {
    expect(clipTime(clip, 2.25)).toBeCloseTo(0.25);
    expect(clipTime({ ...clip, loop: false }, 2.25)).toBe(1);
  });
  it('mixes poses', () => {
    expect(mixPose(REST_POSE, { x: 10, y: 0, rot: 90, sx: 2, sy: 1 }, 0.5)).toEqual({
      x: 5,
      y: 0,
      rot: 45,
      sx: 1.5,
      sy: 1,
    });
  });
});

describe('transform', () => {
  it('composes parent·child', () => {
    const parent = localMatrix(10, 0, 90, 1, 1);
    const child = localMatrix(5, 0, 0, 1, 1);
    const [x, y] = applyToPoint(multiply(parent, child), 0, 0);
    expect(x).toBeCloseTo(10);
    expect(y).toBeCloseTo(5); // +x rotated 90° clockwise (y down) → +y
    expect(multiply(IDENTITY, parent)).toEqual(parent);
  });
  it('orders parents first and rejects cycles / unknown parents', () => {
    const order = topoOrder([{ id: 'c', parent: 'b' }, { id: 'b', parent: 'a' }, { id: 'a' }]).map(
      (p) => p.id,
    );
    expect(order).toEqual(['a', 'b', 'c']);
    expect(() =>
      topoOrder([
        { id: 'a', parent: 'b' },
        { id: 'b', parent: 'a' },
      ]),
    ).toThrow(/cycle/);
    expect(() => topoOrder([{ id: 'a', parent: 'zz' }])).toThrow(/unknown parent/);
  });
});

describe('colors', () => {
  it('round-trips hex and mixes', () => {
    expect(rgbToHex(hexToRgb('#3c4a9e'))).toBe('#3c4a9e');
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
  });
  it('derives darker shade, lighter rim, paler misprint', () => {
    const lum = (h: string) => hexToRgb(h).reduce((a, b) => a + b, 0);
    const base = '#c0392b';
    expect(lum(shadeOf(base))).toBeLessThan(lum(base));
    expect(lum(lightOf(base))).toBeGreaterThan(lum(base));
    expect(lum(misprintOf(base))).toBeGreaterThan(lum(base));
  });
  it('resolves palette keys and global tokens, and fails loudly', () => {
    expect(resolveColor('skin', { skin: '#ffeedd' })).toBe('#ffeedd');
    expect(resolveColor('$gold', {})).toBe('#d9a441');
    expect(() => resolveColor('nope', {})).toThrow();
    expect(() => resolveColor('$nope', {})).toThrow();
  });
});

describe('art data', () => {
  it('ships valid rigs, faces and clips', () => {
    expect(validateArt(raw())).toEqual([]);
    const lib = buildArtLibrary();
    expect([...lib.rigs.keys()].sort()).toEqual([
      'bastian',
      'blot',
      'gloam',
      'ilse',
      'orrin',
      'pip',
      'smudge',
    ]);
  });
  it('catches a missing required part', () => {
    const r = raw();
    const b = r.rigs.bastian as { parts: { id: string }[] };
    b.parts = b.parts.filter((p) => p.id !== 'legF');
    expect(validateArt(r).join('\n')).toMatch(/legF/);
  });
  it('catches an unknown colour key', () => {
    const r = raw();
    const b = r.rigs.pip as { parts: { shapes: { fill?: string }[] }[] };
    b.parts[0]!.shapes[0]!.fill = 'chartreuse';
    expect(validateArt(r).join('\n')).toMatch(/chartreuse/);
  });
  it('catches a missing expression and a broken variant reference', () => {
    const r = raw();
    const f = r.faces.chibi as { expressions: Record<string, { eyes: string }> };
    delete f.expressions.angry;
    f.expressions.happy!.eyes = 'laserEyes';
    const errs = validateArt(r).join('\n');
    expect(errs).toMatch(/angry/);
    expect(errs).toMatch(/laserEyes/);
  });
  it('catches events outside a clip and a missing required clip', () => {
    const r = raw();
    const c = r.clips.humanoid as {
      clips: Record<string, { duration: number; events: { t: number; name: string }[] }>;
    };
    c.clips.hit!.events.push({ t: 9, name: 'late' });
    delete c.clips.walk;
    const errs = validateArt(r).join('\n');
    expect(errs).toMatch(/late|event/);
    expect(errs).toMatch(/walk/);
  });
  it('catches a parent cycle', () => {
    const r = raw();
    const b = r.rigs.bastian as { parts: { id: string; parent?: string }[] };
    b.parts.find((p) => p.id === 'body')!.parent = 'head';
    expect(validateArt(r).join('\n')).toMatch(/cycle/);
  });
});

describe('backgrounds', () => {
  it('ships a valid Hollowmere recipe', () => {
    expect(validateBackgrounds(RAW_BACKGROUNDS)).toEqual([]);
  });
  it('requires sky first and a matching id', () => {
    const r = clone(RAW_BACKGROUNDS.hollowmere_waystation) as { id: string; layers: unknown[] };
    r.layers.reverse();
    r.id = 'elsewhere';
    const errs = validateBackgrounds({ hollowmere_waystation: r }).join('\n');
    expect(errs).toMatch(/sky/);
    expect(errs).toMatch(/does not match/);
  });
});

describe('blob shapes', () => {
  const lib = buildArtLibrary();
  const smudge = lib.rigs.get('smudge')!;
  const blot = lib.rigs.get('blot')!;
  it('sit on the ground and differ in outline', () => {
    if (smudge.kind !== 'blob' || blot.kind !== 'blob') throw new Error('expected blobs');
    const a = blobOutline(smudge.body);
    expect(Math.max(...a.map((p) => p[1]))).toBeLessThanOrEqual(0);
    expect(Math.min(...blobOutline(blot.body).map((p) => p[1]))).toBeLessThan(
      Math.min(...a.map((p) => p[1])),
    );
    expect(smoothClosedPath(a)).toMatch(/^M .* Z$/);
    expect(blobBodyShapes(smudge).length).toBeGreaterThan(blobBodyShapes(blot).length); // tufts
  });
});

describe('silhouette metrics', () => {
  const rect = (w: number, h: number, fill: (x: number, y: number) => boolean): Mask => {
    const data = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[y * w + x] = fill(x, y) ? 1 : 0;
    return { w, h, data };
  };
  it('is scale-invariant after normalising', () => {
    const small = normalizeMask(
      rect(20, 40, (x, y) => x >= 5 && x < 15 && y >= 10),
      32,
    );
    const big = normalizeMask(
      rect(80, 160, (x, y) => x >= 20 && x < 60 && y >= 40),
      32,
    );
    expect(iou(small, big)).toBeGreaterThan(0.9);
  });
  it('separates different shapes', () => {
    const tall = normalizeMask(
      rect(40, 40, (x) => x >= 15 && x < 25),
      32,
    );
    const disc = normalizeMask(
      rect(40, 40, (x, y) => (x - 20) ** 2 + (y - 20) ** 2 < 300),
      32,
    );
    const pairs = pairwiseIoU({ tall, disc });
    expect(pairs).toHaveLength(1);
    expect(pairs[0]!.iou).toBeLessThan(0.6);
  });
});

describe('jitter', () => {
  it('is deterministic per seed and in [0,1)', () => {
    const a = makeJitter('pip'),
      b = makeJitter('pip'),
      c = makeJitter('bastian');
    const xs = Array.from({ length: 50 }, a);
    expect(xs).toEqual(Array.from({ length: 50 }, b));
    expect(xs).not.toEqual(Array.from({ length: 50 }, c));
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
  });
});
