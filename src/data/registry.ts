import heroesJson from '@data/heroes.json';
import combatJson from '@data/balance/combat.json';
import kitsJson from '@data/kits.json';
import enemiesJson from '@data/enemies.json';
import stagesJson from '@data/stages.json';
import charactersJson from '@data/story/characters.json';
import chaptersJson from '@data/story/chapters.json';
import bastianBarks from '@data/barks/bastian.json';
import pipBarks from '@data/barks/pip.json';
import {
  EnemyListSchema,
  KitMapSchema,
  StageListSchema,
  type EnemyDef,
  type KitDef,
  type StageDef,
} from './battleSchemas';
import {
  BarkMapSchema,
  ChapterListSchema,
  CharacterMapSchema,
  type BarkTable,
  type ChapterDef,
  type CharacterDef,
} from './storySchemas';
import { CombatBalanceSchema, HeroListSchema, type CombatBalance, type HeroDef } from './schemas';

/** Parsed, validated game content. Throws at boot if data is malformed. */
export interface ContentRegistry {
  heroes: ReadonlyMap<string, HeroDef>;
  heroList: readonly HeroDef[];
  combat: CombatBalance;
  kits: Readonly<Record<string, KitDef>>;
  enemies: ReadonlyMap<string, EnemyDef>;
  stages: ReadonlyMap<string, StageDef>;
  stageList: readonly StageDef[];
  characters: ReadonlyMap<string, CharacterDef>;
  chapters: readonly ChapterDef[];
  barks: ReadonlyMap<string, BarkTable>;
}

export interface RawContent {
  heroes: unknown;
  combat: unknown;
  kits?: unknown;
  enemies?: unknown;
  stages?: unknown;
  characters?: unknown;
  chapters?: unknown;
  barks?: unknown;
}

export function buildRegistry(raw: RawContent): ContentRegistry {
  const heroList = HeroListSchema.parse(raw.heroes);
  const combat = CombatBalanceSchema.parse(raw.combat);
  const kits = KitMapSchema.parse(raw.kits ?? {});
  const enemyList = EnemyListSchema.parse(raw.enemies ?? []);
  const stageList = StageListSchema.parse(raw.stages ?? []);
  const characters = CharacterMapSchema.parse(raw.characters ?? {});
  const chapters = ChapterListSchema.parse(raw.chapters ?? []);
  const barks = BarkMapSchema.parse(raw.barks ?? {});
  return {
    heroList,
    heroes: new Map(heroList.map((h) => [h.id, h])),
    combat,
    kits,
    enemies: new Map(enemyList.map((e) => [e.id, e])),
    stages: new Map(stageList.map((s) => [s.id, s])),
    stageList,
    characters: new Map(Object.entries(characters)),
    chapters,
    barks: new Map(Object.entries(barks)),
  };
}

export const RAW_CONTENT: RawContent = {
  heroes: heroesJson,
  combat: combatJson,
  kits: kitsJson,
  enemies: enemiesJson,
  stages: stagesJson,
  characters: charactersJson,
  chapters: chaptersJson,
  barks: { bastian: bastianBarks, pip: pipBarks },
};

let cached: ContentRegistry | undefined;
export function content(): ContentRegistry {
  cached ??= buildRegistry(RAW_CONTENT);
  return cached;
}
