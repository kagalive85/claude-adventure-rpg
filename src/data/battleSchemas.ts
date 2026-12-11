import { z } from 'zod';
import { IdSchema, InkSchema, RoleSchema, StatProfileSchema } from './schemas';

/**
 * Battle content contracts (combat_spec.md, hero_kits.md, enemies_spec.md).
 * Kits are a small declarative effect language interpreted by src/sim. Numbers are data.
 */

export const STATUSES = [
  'atkUp',
  'atkDown',
  'defUp',
  'defDown',
  'spdUp',
  'spdDown',
  'critUp',
  'regen',
  'inspired',
  'ward',
  'taunt',
  'burn',
  'bleed',
  'bramble',
  'stun',
  'silence',
  'slow',
  'smudged',
  'marked',
  'blank',
] as const;
export const StatusIdSchema = z.enum(STATUSES);
export type StatusId = z.infer<typeof StatusIdSchema>;

export const STAT_KEYS = [
  'hp',
  'atk',
  'def',
  'spd',
  'crit',
  'cdmg',
  'eff',
  'res',
  'heal',
  'inkGain',
] as const;
export const StatKeySchema = z.enum(STAT_KEYS);
export type StatKey = z.infer<typeof StatKeySchema>;

/** How an action picks its primary target (combat_spec.md §5). */
export const PRIMARY_SELECTORS = [
  'default',
  'self',
  'lowestHpPct',
  'highestHpPct',
  'highestAtk',
  'random',
  'backRowFirst',
  'allyLowestHpPct',
  'allyHighestAtk',
] as const;
export const PrimarySelectorSchema = z.enum(PRIMARY_SELECTORS);
export type PrimarySelector = z.infer<typeof PrimarySelectorSchema>;

/** Who an effect lands on, relative to the action's primary target. `ally:<heroId>` names a teammate. */
export const AREA_SELECTORS = [
  'primary',
  'self',
  'adjacent',
  'primaryLane',
  'primaryRow',
  'frontRow',
  'backRow',
  'allEnemies',
  'allAllies',
  'allyLowestHpPct',
  'allyLowest2HpPct',
  'allyHighestAtk',
] as const;
export const AreaSelectorSchema = z.union([
  z.enum(AREA_SELECTORS),
  z.string().regex(/^ally:[a-z][a-z0-9_]*$/),
]);
export type AreaSelector = z.infer<typeof AreaSelectorSchema>;

export const EffectSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('damage'),
    mult: z.number().positive(),
    to: AreaSelectorSchema.default('primary'),
    true: z.boolean().optional(),
    /** +perStack damage per stack of a status on the target (e.g. Thessaly vs Bramble). */
    bonusPerStack: z.object({ status: StatusIdSchema, perStack: z.number() }).optional(),
  }),
  z.object({
    kind: z.literal('heal'),
    mult: z.number().positive(),
    to: AreaSelectorSchema.default('primary'),
  }),
  z.object({
    kind: z.literal('shield'),
    pctMaxHp: z.number().positive(),
    to: AreaSelectorSchema.default('self'),
    duration: z.number().positive().default(10),
  }),
  z.object({
    kind: z.literal('status'),
    status: StatusIdSchema,
    /** Magnitude: fraction for stat mods, × source ATK per second for DoTs/regen, % max HP for bramble. */
    value: z.number().default(0),
    duration: z.number().positive(),
    chance: z.number().min(0).max(1).default(1),
    to: AreaSelectorSchema.default('primary'),
  }),
  z.object({
    kind: z.literal('cleanse'),
    count: z.number().int().positive(),
    to: AreaSelectorSchema,
  }),
  z.object({
    kind: z.literal('stack'),
    key: z.string(),
    max: z.number().int().positive(),
    stat: StatKeySchema,
    perStack: z.number(),
  }),
  /** Spend all stacks of `key` for bonus crit damage on the damage effects that follow. */
  z.object({ kind: z.literal('consumeStacks'), key: z.string(), cdmgPerStack: z.number() }),
  z.object({ kind: z.literal('ink'), amount: z.number(), to: AreaSelectorSchema.default('self') }),
]);
export type Effect = z.infer<typeof EffectSchema>;

export const ActionSchema = z.object({
  id: IdSchema,
  name: z.string(),
  /** Seconds the unit is locked; defaults per action kind in balance data. */
  castTime: z.number().positive().optional(),
  /** Fraction of castTime at which effects resolve. */
  hitFrame: z.number().min(0).max(1).optional(),
  cooldown: z.number().positive().optional(),
  initialCooldown: z.number().min(0).optional(),
  target: PrimarySelectorSchema.default('default'),
  effects: z.array(EffectSchema).min(1),
  /** One-line description for tooltips and the battle log. */
  text: z.string().default(''),
});
export type ActionDef = z.infer<typeof ActionSchema>;

export const PassiveSchema = z.discriminatedUnion('trigger', [
  z.object({ trigger: z.literal('onKill'), name: z.string(), effects: z.array(EffectSchema) }),
  /** A stat bonus held by the receivers while the owner is alive. */
  z.object({
    trigger: z.literal('aura'),
    name: z.string(),
    to: z.enum(['self', 'allAllies', 'allyHighestAtk']),
    stat: StatKeySchema,
    value: z.number(),
  }),
  /** Runs after the owner's Skill resolves; `requires` = a hero that must be on the team (Duet perks). */
  z.object({
    trigger: z.literal('onSkill'),
    name: z.string(),
    requires: IdSchema.optional(),
    effects: z.array(EffectSchema),
  }),
]);
export type PassiveDef = z.infer<typeof PassiveSchema>;

export const KitSchema = z.object({
  basic: ActionSchema,
  skill: ActionSchema.extend({ cooldown: z.number().positive() }).optional(),
  ult: ActionSchema.optional(),
  passives: z.array(PassiveSchema).default([]),
});
export type KitDef = z.infer<typeof KitSchema>;

export const KitMapSchema = z.record(IdSchema, KitSchema);

export const TIERS = ['minion', 'standard', 'elite', 'boss'] as const;
export const TierSchema = z.enum(TIERS);
export type Tier = z.infer<typeof TierSchema>;

export const MechanicSchema = z.discriminatedUnion('kind', [
  /** Blot-Hulk: periodically absorb a live ally of `family` to heal and grow. */
  z.object({
    kind: z.literal('absorb'),
    every: z.number().positive(),
    family: z.string(),
    healPct: z.number(),
    maxHpUpPct: z.number(),
    telegraph: z.number().min(0).default(1.5),
    text: z.string(),
  }),
]);
export type MechanicDef = z.infer<typeof MechanicSchema>;

export const EnemyDefSchema = z.object({
  id: IdSchema,
  name: z.string(),
  family: z.string(),
  tier: TierSchema,
  role: RoleSchema,
  range: z.enum(['melee', 'ranged']),
  ink: InkSchema,
  profile: StatProfileSchema,
  /** Art rig id and display scale. */
  rig: z.string(),
  scale: z.number().positive().default(1),
  kit: KitSchema,
  /** Replaces the tier multipliers (e.g. a gentler tutorial boss). */
  statMult: z
    .object({ hp: z.number().positive(), atk: z.number().positive(), def: z.number().positive() })
    .optional(),
  /** Enemies with Ink cast their Ult on AI rules; bosses telegraph it. */
  usesInk: z.boolean().default(false),
  mechanics: z.array(MechanicSchema).default([]),
});
export type EnemyDef = z.infer<typeof EnemyDefSchema>;
export const EnemyListSchema = z.array(EnemyDefSchema);

const Cell = z.tuple([z.number().int().min(0).max(2), z.number().int().min(0).max(1)]);

export const StageSchema = z.object({
  id: z.string().regex(/^(P|\d+)-\d+$/),
  name: z.string(),
  level: z.number().int().min(1),
  boss: z.boolean().default(false),
  background: z.string(),
  /** Seconds for the third star. */
  parTime: z.number().positive(),
  /** Story-fixed party (prologue) — heroes, levels and starting cells. */
  party: z.array(z.object({ hero: IdSchema, level: z.number().int().min(1), cell: Cell })).min(1),
  /** Whether the player may rearrange the party before battle. */
  formation: z.boolean().default(true),
  /** ink knots: pre plays before the first attempt, post after the first victory. */
  preScene: z.string().optional(),
  postScene: z.string().optional(),
  waves: z
    .array(
      z.object({
        enemies: z
          .array(
            z.object({
              enemy: IdSchema,
              cell: Cell,
              ink: InkSchema.optional(),
              level: z.number().int().min(1).optional(),
            }),
          )
          .min(1)
          .max(6),
      }),
    )
    .min(1)
    .max(3),
  /** Tutorial hint keys (i18n) shown at battle start. */
  hints: z.array(z.string()).default([]),
  /** Stage that must be cleared first. */
  requires: z.string().optional(),
});
export type StageDef = z.infer<typeof StageSchema>;
export const StageListSchema = z.array(StageSchema);
