import type { CombatBalance, HeroDef, Rarity } from '../data/schemas';
import type { EnemyDef, StatKey } from '../data/battleSchemas';
import type { Stats } from './types';

/** combat_spec.md §2.2 stat scaling and enemies_spec.md §1 tiers (pure). */
export function emptyStats(): Stats {
  return { hp: 0, atk: 0, def: 0, spd: 0, crit: 0, cdmg: 0, eff: 0, res: 0, heal: 0, inkGain: 0 };
}

export function heroStats(hero: HeroDef, level: number, stars: number, bal: CombatBalance): Stats {
  const base = bal.roleBase[hero.role]!;
  const grow = 1 + bal.levelGrowth * (level - 1);
  const mult =
    grow *
    bal.starMult[Math.max(0, Math.min(5, stars - 1))]! *
    bal.rarityMult[hero.rarity as Rarity]!;
  return {
    ...emptyStats(),
    hp: base.hp * hero.profile.hp * mult,
    atk: base.atk * hero.profile.atk * mult,
    def: base.def * hero.profile.def * mult,
    spd: base.spd * hero.profile.spd,
    crit: bal.baseCrit,
    cdmg: bal.baseCritDmg,
  };
}

export function enemyStats(enemy: EnemyDef, level: number, bal: CombatBalance): Stats {
  const base = bal.roleBase[enemy.role]!;
  const grow = 1 + bal.levelGrowth * (level - 1);
  const tier = bal.tierMult[enemy.tier];
  const m = enemy.statMult ?? {
    hp: enemy.tier === 'boss' ? bal.bossHpMult : tier,
    atk: tier,
    def: tier,
  };
  return {
    ...emptyStats(),
    hp: base.hp * enemy.profile.hp * grow * m.hp,
    atk: base.atk * enemy.profile.atk * grow * m.atk,
    def: base.def * enemy.profile.def * grow * m.def,
    spd: base.spd * enemy.profile.spd,
    crit: bal.baseCrit,
    cdmg: bal.baseCritDmg,
  };
}

/** Apply fractional bonuses: hp/atk/def/spd multiply; the rest add. */
export function applyBonuses(s: Stats, bonus: Partial<Record<StatKey, number>>): Stats {
  const out = { ...s };
  for (const [k, v] of Object.entries(bonus) as [StatKey, number][]) {
    if (k === 'hp' || k === 'atk' || k === 'def' || k === 'spd') out[k] = out[k] * (1 + v);
    else out[k] = out[k] + v;
  }
  return out;
}

/** Team synergy bonuses (combat_spec.md §7 Elemental Accord, §9 Volume Resonance, §9.2 Duets). */
export function teamBonuses(
  team: readonly HeroDef[],
  bal: CombatBalance,
): Map<string, Partial<Record<StatKey, number>>> {
  const out = new Map<string, Partial<Record<StatKey, number>>>();
  const add = (id: string, k: StatKey, v: number) => {
    const b = out.get(id) ?? {};
    b[k] = (b[k] ?? 0) + v;
    out.set(id, b);
  };
  const ids = new Set(team.map((h) => h.id));
  // Elemental Accord: highest tier reached, only for heroes of that Ink.
  const byInk = new Map<string, HeroDef[]>();
  for (const h of team) byInk.set(h.ink, [...(byInk.get(h.ink) ?? []), h]);
  for (const hs of byInk.values()) {
    const tier = [...bal.elementalAccord].reverse().find((t) => hs.length >= t.count);
    if (tier) for (const h of hs) add(h.id, 'atk', tier.atk);
  }
  // Volume Resonance: team-wide; for each stat the highest reached tier that defines it.
  const byVol = new Map<string, number>();
  for (const h of team) byVol.set(h.volume, (byVol.get(h.volume) ?? 0) + 1);
  for (const [vol, count] of byVol) {
    const best: Partial<Record<StatKey, number>> = {};
    for (const tier of bal.volumeResonance[vol as keyof typeof bal.volumeResonance] ?? [])
      if (count >= tier.count) Object.assign(best, tier.stats);
    for (const h of team) for (const [k, v] of Object.entries(best)) add(h.id, k as StatKey, v);
  }
  // Duets.
  for (const h of team)
    if (h.duets.some((d) => ids.has(d))) {
      add(h.id, 'atk', bal.duet.atk);
      add(h.id, 'hp', bal.duet.hp);
    }
  return out;
}

export function activeDuets(team: readonly HeroDef[]): [string, string][] {
  const ids = new Set(team.map((h) => h.id));
  const out: [string, string][] = [];
  for (const h of team) for (const d of h.duets) if (ids.has(d) && h.id < d) out.push([h.id, d]);
  return out;
}
