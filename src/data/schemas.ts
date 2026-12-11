import { z } from 'zod';

/** Enumerations are canon: see docs/truth/character_bible.md §3 and combat_spec.md §7. */
export const INKS = ['flame', 'wild', 'stone', 'storm', 'tide'] as const;
export const ROLES = ['vanguard', 'striker', 'arcanist', 'warden', 'support'] as const;
export const VOLUMES = ['aurelian', 'wildsong', 'tidebound', 'ember', 'hollow'] as const;
export const RARITIES = ['tale', 'epic', 'legend'] as const;

export const InkSchema = z.enum(INKS);
export const RoleSchema = z.enum(ROLES);
export const VolumeSchema = z.enum(VOLUMES);
export const RaritySchema = z.enum(RARITIES);
export type Ink = z.infer<typeof InkSchema>;
export type Role = z.infer<typeof RoleSchema>;
export type Volume = z.infer<typeof VolumeSchema>;
export type Rarity = z.infer<typeof RaritySchema>;

export const IdSchema = z.string().regex(/^[a-z][a-z0-9_]*$/, 'ids are snake_case');

export const StatProfileSchema = z.object({
  hp: z.number().min(0.8).max(1.2),
  atk: z.number().min(0.8).max(1.2),
  def: z.number().min(0.8).max(1.2),
  spd: z.number().min(0.8).max(1.2),
});

export const AcquisitionSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('story'), stage: z.string().regex(/^(P|\d+)-\d+$/) }),
  z.object({ kind: z.literal('recall') }),
]);

/** Hero identity + profile. Skills are added in M3 (hero_kits.md). */
export const HeroDefSchema = z.object({
  id: IdSchema,
  name: z.string().min(1),
  title: z.string().min(1),
  rarity: RaritySchema,
  ink: InkSchema,
  role: RoleSchema,
  volume: VolumeSchema,
  range: z.enum(['melee', 'ranged']),
  profile: StatProfileSchema,
  ultAI: z.enum(['asap', 'heal', 'burst', 'defensive', 'control']),
  duets: z.array(IdSchema),
  acquisition: AcquisitionSchema,
});
export type HeroDef = z.infer<typeof HeroDefSchema>;

export const HeroListSchema = z.array(HeroDefSchema);

const RoleBase = z.object({
  hp: z.number().positive(),
  atk: z.number().positive(),
  def: z.number().positive(),
  spd: z.number().positive(),
});

/** combat_spec.md numbers live in data, never in code. */
export const CombatBalanceSchema = z.object({
  ticksPerSecond: z.number().int().positive(),
  roleBase: z.record(RoleSchema, RoleBase),
  levelGrowth: z.number().positive(),
  rarityMult: z.record(RaritySchema, z.number().positive()),
  starMult: z.array(z.number().positive()).length(6),
  baseCrit: z.number(),
  baseCritDmg: z.number(),
  elementAdvantage: z.object({
    damage: z.number(),
    critBonus: z.number(),
    accuracyBonus: z.number(),
    disadvantageDamage: z.number(),
  }),
  inkBeats: z.record(InkSchema, InkSchema),
  inkGain: z.object({
    basic: z.number(),
    skill: z.number(),
    damageTakenScale: z.number(),
    kill: z.number(),
    perSecond: z.number(),
  }),
  waveInkCarry: z.number().min(0).max(1),
  waveTimeLimitSec: z.number().positive(),
  bossTimeLimitSec: z.number().positive(),
  actions: z.object({
    basicCast: z.number().positive(),
    skillCast: z.number().positive(),
    ultCast: z.number().positive(),
    hitFrame: z.number().min(0).max(1),
    initialCooldownFrac: z.number().min(0).max(1),
  }),
  agMax: z.number().positive(),
  startAgMax: z.number().min(0),
  defK: z.object({ base: z.number().positive(), perLevel: z.number().min(0) }),
  variance: z.tuple([z.number().positive(), z.number().positive()]),
  modsClamp: z.tuple([z.number().positive(), z.number().positive()]),
  debuffChance: z.tuple([z.number().min(0), z.number().max(1)]),
  smudgedRandomChance: z.number().min(0).max(1),
  waveTransitionSec: z.number().min(0),
  tierMult: z.object({
    minion: z.number().positive(),
    standard: z.number().positive(),
    elite: z.number().positive(),
    boss: z.number().positive(),
  }),
  bossHpMult: z.number().positive(),
  bossControl: z.object({ durationMult: z.number().min(0), immunitySec: z.number().min(0) }),
  bossTelegraphSec: z.number().min(0),
  duet: z.object({ atk: z.number(), hp: z.number() }),
  elementalAccord: z.array(z.object({ count: z.number().int().positive(), atk: z.number() })),
  volumeResonance: z.record(
    VolumeSchema,
    z.array(
      z.object({ count: z.number().int().positive(), stats: z.record(z.string(), z.number()) }),
    ),
  ),
  autoUlt: z.object({
    healAnyBelow: z.number(),
    healTwoBelow: z.number(),
    defensiveBelow: z.number(),
    burstHoldSec: z.number(),
  }),
  mvp: z.object({ damage: z.number(), healing: z.number(), mitigation: z.number() }),
});
export type CombatBalance = z.infer<typeof CombatBalanceSchema>;
