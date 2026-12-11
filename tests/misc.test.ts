import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { generatePhrase, midiToHz, TITLE_PROGRESSION } from '../src/audio/theory';
import { hasKey, t } from '../src/core/i18n';
import { Rng } from '../src/core/rng';
import { ValueNoise } from '../src/render/noise';
import { lerpColor } from '../src/render/palette';

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

describe('i18n', () => {
  it('interpolates params', () => {
    expect(t('saves.slot', { n: 2 })).toBe('Slot 2');
    expect(t('missing.key')).toBe('⟦missing.key⟧');
  });

  it('every t() key used in src exists', () => {
    const src = new URL('../src', import.meta.url).pathname;
    const missing: string[] = [];
    for (const f of walk(src).filter((p) => /\.(ts|tsx)$/.test(p)))
      for (const m of readFileSync(f, 'utf8').matchAll(/\bt\('([\w.]+)'/g))
        if (!hasKey(m[1]!)) missing.push(`${f}: ${m[1]}`);
    expect(missing).toEqual([]);
  });
});

describe('music theory', () => {
  it('A4 is 440 Hz', () => {
    expect(midiToHz(69)).toBeCloseTo(440);
    expect(midiToHz(81)).toBeCloseTo(880);
  });

  it('phrases are deterministic and stay within the chord length', () => {
    const chord = TITLE_PROGRESSION[0]!;
    const a = generatePhrase(new Rng('m'), chord);
    const b = generatePhrase(new Rng('m'), chord);
    expect(a).toEqual(b);
    for (const n of a) {
      expect(n.beat).toBeGreaterThanOrEqual(0);
      expect(n.beat).toBeLessThan(chord.beats);
      expect(n.velocity).toBeGreaterThan(0);
    }
  });
});

describe('render helpers', () => {
  it('value noise is deterministic and bounded', () => {
    const n1 = new ValueNoise('x'),
      n2 = new ValueNoise('x');
    for (let i = 0; i < 200; i++) {
      const v = n1.fbm2(i * 0.37, i * 0.11);
      expect(v).toBe(n2.fbm2(i * 0.37, i * 0.11));
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });

  it('lerpColor blends channels', () => {
    expect(lerpColor(0x000000, 0xffffff, 0.5)).toBe(0x808080);
    expect(lerpColor(0xff0000, 0x0000ff, 0)).toBe(0xff0000);
  });
});
