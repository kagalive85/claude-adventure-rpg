import type { z } from 'zod';
import { CombatBalanceSchema, HeroListSchema, INKS, ROLES, VOLUMES, type HeroDef } from './schemas';

/**
 * Cross-document content checks (technical_architecture.md §8.4).
 * Pure function: callers supply raw data and the canon markdown.
 */
export interface ContentInput {
  heroes: unknown;
  combat: unknown;
  characterBibleMd: string;
}

const VOLUME_NAMES: Record<string, string> = {
  'Aurelian Chronicle': 'aurelian',
  'Wildsong Ballads': 'wildsong',
  'Tidebound Sagas': 'tidebound',
  'Ember Canticles': 'ember',
  'Hollow Fables': 'hollow',
};

export interface CanonHero {
  id: string;
  name: string;
  title: string;
  rarity: string;
  ink: string;
  role: string;
  volume: string;
  acquisition: string;
}

/** Parse the canonical roster table in character_bible.md §3.0. */
export function parseCanonRoster(md: string): CanonHero[] {
  const rows: CanonHero[] = [];
  const re =
    /^\|\s*\d+\s*\|\s*`([a-z_]+)`\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*(Tale|Epic|Legend)\s*\|\s*(\w+)\s*\|\s*(\w+)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*$/gm;
  for (const m of md.matchAll(re)) {
    const [, id, name, title, rarity, ink, role, volume, acquisition] = m;
    rows.push({
      id: id!,
      name: name!,
      title: title!,
      rarity: rarity!.toLowerCase(),
      ink: ink!.toLowerCase(),
      role: role!.toLowerCase(),
      volume: VOLUME_NAMES[volume!] ?? `?${volume}`,
      acquisition: acquisition!,
    });
  }
  return rows;
}

function formatZod(prefix: string, err: z.ZodError): string[] {
  return err.issues.map((i) => `${prefix}: ${i.path.join('.') || '(root)'} — ${i.message}`);
}

export function validateContent(input: ContentInput): string[] {
  const errors: string[] = [];

  const heroesRes = HeroListSchema.safeParse(input.heroes);
  if (!heroesRes.success) errors.push(...formatZod('heroes.json', heroesRes.error));
  const combatRes = CombatBalanceSchema.safeParse(input.combat);
  if (!combatRes.success) errors.push(...formatZod('balance/combat.json', combatRes.error));
  if (!heroesRes.success) return errors;

  const heroes: HeroDef[] = heroesRes.data;
  const byId = new Map(heroes.map((h) => [h.id, h]));

  // Unique ids
  if (byId.size !== heroes.length) errors.push('heroes.json: duplicate hero ids');

  // Canon identity match
  const canon = parseCanonRoster(input.characterBibleMd);
  if (canon.length === 0) errors.push('character_bible.md: roster table not found');
  for (const c of canon) {
    const h = byId.get(c.id);
    if (!h) {
      errors.push(`hero "${c.id}" is in canon but missing from heroes.json`);
      continue;
    }
    const checks: [string, string, string][] = [
      ['name', h.name, c.name],
      ['title', h.title, c.title],
      ['rarity', h.rarity, c.rarity],
      ['ink', h.ink, c.ink],
      ['role', h.role, c.role],
      ['volume', h.volume, c.volume],
    ];
    for (const [field, got, want] of checks)
      if (got !== want) errors.push(`hero "${c.id}".${field}: data "${got}" ≠ canon "${want}"`);
    const storyStage = c.acquisition.match(/^Story (\S+)$/)?.[1];
    const acq = h.acquisition.kind === 'story' ? h.acquisition.stage : undefined;
    if (storyStage !== acq)
      errors.push(
        `hero "${c.id}".acquisition: data "${acq ?? 'recall'}" ≠ canon "${c.acquisition}"`,
      );
  }
  for (const h of heroes)
    if (!canon.some((c) => c.id === h.id)) errors.push(`hero "${h.id}" is not in canon roster`);

  // Duets are symmetric and reference real heroes
  for (const h of heroes)
    for (const d of h.duets) {
      const other = byId.get(d);
      if (!other) errors.push(`hero "${h.id}" duet "${d}" does not exist`);
      else if (!other.duets.includes(h.id)) errors.push(`duet ${h.id}↔${d} is not symmetric`);
    }

  // Roster balance (decision D-20)
  const count = (key: 'ink' | 'role' | 'volume', v: string) =>
    heroes.filter((h) => h[key] === v).length;
  for (const v of INKS)
    if (count('ink', v) !== 4)
      errors.push(`balance: ink ${v} has ${count('ink', v)} heroes (want 4)`);
  for (const v of ROLES)
    if (count('role', v) !== 4)
      errors.push(`balance: role ${v} has ${count('role', v)} heroes (want 4)`);
  for (const v of VOLUMES) {
    if (count('volume', v) !== 4)
      errors.push(`balance: volume ${v} has ${count('volume', v)} heroes (want 4)`);
    const legends = heroes.filter((h) => h.volume === v && h.rarity === 'legend').length;
    if (legends !== 1) errors.push(`balance: volume ${v} has ${legends} Legends (want 1)`);
  }

  // Element cycle must be a single 5-cycle
  if (combatRes.success) {
    const beats = combatRes.data.inkBeats;
    const seen = new Set<string>();
    let cur: string = INKS[0];
    for (let i = 0; i < INKS.length; i++) {
      seen.add(cur);
      cur = beats[cur as keyof typeof beats];
    }
    if (seen.size !== INKS.length || cur !== INKS[0])
      errors.push('balance/combat.json: inkBeats is not a single five-way cycle');
  }

  return errors;
}
