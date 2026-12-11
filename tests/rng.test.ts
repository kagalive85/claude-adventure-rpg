import { describe, expect, it } from 'vitest';
import { Rng, hashSeed } from '../src/core/rng';

describe('Rng', () => {
  it('is deterministic for the same seed', () => {
    const a = new Rng('ilse'),
      b = new Rng('ilse');
    for (let i = 0; i < 1000; i++) expect(a.nextU32()).toBe(b.nextU32());
  });

  it('diverges for different seeds', () => {
    const a = new Rng('ilse'),
      b = new Rng('ilsf');
    const sa = Array.from({ length: 8 }, () => a.nextU32());
    const sb = Array.from({ length: 8 }, () => b.nextU32());
    expect(sa).not.toEqual(sb);
  });

  it('resumes exactly from a saved state', () => {
    const a = new Rng('orrin');
    for (let i = 0; i < 37; i++) a.next();
    const b = new Rng(a.getState());
    for (let i = 0; i < 100; i++) expect(b.next()).toBe(a.next());
  });

  it('produces floats in [0,1) with a sane mean', () => {
    const r = new Rng('mean');
    let sum = 0;
    const n = 100_000;
    for (let i = 0; i < n; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      sum += v;
    }
    expect(sum / n).toBeCloseTo(0.5, 2);
  });

  it('int() covers the inclusive range uniformly', () => {
    const r = new Rng('dice');
    const counts = new Array(6).fill(0);
    for (let i = 0; i < 60_000; i++) counts[r.int(1, 6) - 1]++;
    for (const c of counts) expect(c).toBeGreaterThan(9_400);
    for (const c of counts) expect(c).toBeLessThan(10_600);
  });

  it('hashSeed yields four u32 words', () => {
    const s = hashSeed('smudge');
    expect(s).toHaveLength(4);
    for (const w of s) expect(w >>> 0).toBe(w);
  });

  it('pick throws on empty input', () => {
    expect(() => new Rng('x').pick([])).toThrow();
  });
});
