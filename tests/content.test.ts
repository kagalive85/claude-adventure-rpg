import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildRegistry } from '../src/data/registry';
import { parseCanonRoster, validateContent } from '../src/data/validate';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const heroes = JSON.parse(read('data/heroes.json')) as Record<string, unknown>[];
const combat = JSON.parse(read('data/balance/combat.json')) as Record<string, unknown>;
const bible = read('docs/truth/character_bible.md');

describe('content', () => {
  it('parses the full canon roster from the character bible', () => {
    const canon = parseCanonRoster(bible);
    expect(canon).toHaveLength(20);
    expect(canon.find((c) => c.id === 'corvina')).toMatchObject({
      rarity: 'legend',
      ink: 'stone',
      volume: 'aurelian',
    });
  });

  it('shipped data is valid and matches canon', () => {
    expect(validateContent({ heroes, combat, characterBibleMd: bible })).toEqual([]);
  });

  it('detects identity drift from canon', () => {
    const drifted = heroes.map((h) => (h.id === 'maren' ? { ...h, ink: 'storm' } : h));
    const errors = validateContent({ heroes: drifted, combat, characterBibleMd: bible });
    expect(errors.some((e) => e.includes('"maren".ink'))).toBe(true);
    expect(errors.some((e) => e.includes('balance: ink'))).toBe(true);
  });

  it('detects asymmetric duets', () => {
    const broken = heroes.map((h) => (h.id === 'pip' ? { ...h, duets: [] } : h));
    expect(validateContent({ heroes: broken, combat, characterBibleMd: bible })).toContain(
      'duet bastian↔pip is not symmetric',
    );
  });

  it('detects a broken element cycle', () => {
    const bad = {
      ...combat,
      inkBeats: { flame: 'wild', wild: 'flame', stone: 'storm', storm: 'tide', tide: 'stone' },
    };
    expect(validateContent({ heroes, combat: bad, characterBibleMd: bible })).toContain(
      'balance/combat.json: inkBeats is not a single five-way cycle',
    );
  });

  it('builds a registry', () => {
    const reg = buildRegistry({ heroes, combat });
    expect(reg.heroList).toHaveLength(20);
    expect(reg.heroes.get('gloam')?.role).toBe('warden');
    expect(reg.combat.starMult).toHaveLength(6);
  });
});
