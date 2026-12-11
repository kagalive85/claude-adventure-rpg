import type { z } from 'zod';
import {
  EnemyListSchema,
  KitMapSchema,
  StageListSchema,
  type ActionDef,
  type KitDef,
} from './battleSchemas';
import { HeroListSchema } from './schemas';

/** Cross-checks for kits, enemies and stages (technical_architecture.md §8.4). */
export interface BattleContentInput {
  heroes: unknown;
  kits: unknown;
  enemies: unknown;
  stages: unknown;
  /** Art rig ids, to check enemies have a body. */
  rigIds?: readonly string[];
}

const fmt = (prefix: string, e: z.ZodError) =>
  e.issues.map((i) => `${prefix}: ${i.path.join('.') || '(root)'} — ${i.message}`);

export function validateBattleContent(input: BattleContentInput): string[] {
  const errors: string[] = [];
  const heroes = HeroListSchema.safeParse(input.heroes);
  const kits = KitMapSchema.safeParse(input.kits);
  const enemies = EnemyListSchema.safeParse(input.enemies);
  const stages = StageListSchema.safeParse(input.stages);
  if (!heroes.success) return ['heroes unreadable'];
  if (!kits.success) errors.push(...fmt('kits', kits.error));
  if (!enemies.success) errors.push(...fmt('enemies', enemies.error));
  if (!stages.success) errors.push(...fmt('stages', stages.error));
  if (errors.length) return errors;
  const heroIds = new Set(heroes.data.map((h) => h.id));
  const kitMap = kits.data!;
  const enemyMap = new Map(enemies.data!.map((e) => [e.id, e]));

  const checkKit = (owner: string, kit: KitDef) => {
    const actions = [kit.basic, kit.skill, kit.ult].filter(Boolean) as ActionDef[];
    for (const a of actions) {
      const effects = a.effects;
      for (const e of effects) {
        if (
          'to' in e &&
          typeof e.to === 'string' &&
          e.to.startsWith('ally:') &&
          !heroIds.has(e.to.slice(5))
        )
          errors.push(`${owner}.${a.id}: unknown ally "${e.to}"`);
      }
      const consumeIdx = effects.findIndex((e) => e.kind === 'consumeStacks');
      if (consumeIdx >= 0 && !effects.slice(consumeIdx).some((e) => e.kind === 'damage'))
        errors.push(`${owner}.${a.id}: consumeStacks must come before a damage effect`);
    }
    for (const p of kit.passives)
      if (p.trigger === 'onSkill' && p.requires && !heroIds.has(p.requires))
        errors.push(`${owner}: passive requires unknown hero ${p.requires}`);
  };

  for (const [id, kit] of Object.entries(kitMap)) {
    if (!heroIds.has(id)) errors.push(`kits: "${id}" is not a hero`);
    checkKit(`kit ${id}`, kit);
  }
  const ids = new Set<string>();
  for (const e of enemies.data!) {
    if (ids.has(e.id)) errors.push(`enemies: duplicate id ${e.id}`);
    ids.add(e.id);
    checkKit(`enemy ${e.id}`, e.kit);
    if (input.rigIds && !input.rigIds.includes(e.rig))
      errors.push(`enemy ${e.id}: unknown rig "${e.rig}"`);
    if (e.usesInk && !e.kit.ult) errors.push(`enemy ${e.id}: usesInk but has no ult`);
    for (const m of e.mechanics)
      if (m.kind === 'absorb' && !enemies.data!.some((x) => x.family === m.family && x.id !== e.id))
        errors.push(`enemy ${e.id}: absorb family "${m.family}" has no other members`);
  }
  const stageIds = new Set(stages.data!.map((s) => s.id));
  for (const s of stages.data!) {
    const cells = new Set<string>();
    for (const p of s.party) {
      if (!heroIds.has(p.hero)) errors.push(`stage ${s.id}: unknown hero ${p.hero}`);
      else if (!kitMap[p.hero]) errors.push(`stage ${s.id}: hero ${p.hero} has no kit`);
      const k = p.cell.join(',');
      if (cells.has(k)) errors.push(`stage ${s.id}: two heroes in cell ${k}`);
      cells.add(k);
    }
    if (s.party.length > 5) errors.push(`stage ${s.id}: more than 5 heroes`);
    if (s.requires && !stageIds.has(s.requires))
      errors.push(`stage ${s.id}: requires unknown stage ${s.requires}`);
    s.waves.forEach((w, i) => {
      const wc = new Set<string>();
      for (const e of w.enemies) {
        if (!enemyMap.has(e.enemy))
          errors.push(`stage ${s.id} wave ${i + 1}: unknown enemy ${e.enemy}`);
        const k = e.cell.join(',');
        if (wc.has(k)) errors.push(`stage ${s.id} wave ${i + 1}: two enemies in cell ${k}`);
        wc.add(k);
      }
    });
    const hasBoss = s.waves.some((w) =>
      w.enemies.some((e) => enemyMap.get(e.enemy)?.tier === 'boss'),
    );
    if (s.boss !== hasBoss)
      errors.push(`stage ${s.id}: boss flag (${s.boss}) does not match its waves`);
  }
  return errors;
}
