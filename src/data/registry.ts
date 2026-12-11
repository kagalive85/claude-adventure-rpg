import heroesJson from '@data/heroes.json';
import combatJson from '@data/balance/combat.json';
import { CombatBalanceSchema, HeroListSchema, type CombatBalance, type HeroDef } from './schemas';

/** Parsed, validated game content. Throws at boot if data is malformed. */
export interface ContentRegistry {
  heroes: ReadonlyMap<string, HeroDef>;
  heroList: readonly HeroDef[];
  combat: CombatBalance;
}

export function buildRegistry(raw: { heroes: unknown; combat: unknown }): ContentRegistry {
  const heroList = HeroListSchema.parse(raw.heroes);
  const combat = CombatBalanceSchema.parse(raw.combat);
  return { heroList, heroes: new Map(heroList.map((h) => [h.id, h])), combat };
}

let cached: ContentRegistry | undefined;
export function content(): ContentRegistry {
  cached ??= buildRegistry({ heroes: heroesJson, combat: combatJson });
  return cached;
}
