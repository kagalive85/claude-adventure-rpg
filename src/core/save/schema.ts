import { z } from 'zod';

/** Current save format version. Bump together with a migration in migrations.ts. */
export const SAVE_VERSION = 2;

const U32 = z.number().int().min(0).max(0xffffffff);
export const RngStateSchema = z.tuple([U32, U32, U32, U32]);

export const OwnedHeroSchema = z.object({
  id: z.string(),
  level: z.number().int().min(1),
  stars: z.number().int().min(1).max(6),
  xp: z.number().int().min(0),
  tornPages: z.number().int().min(0),
  affinity: z.number().int().min(0),
  obtainedAt: z.number(),
});
export type OwnedHero = z.infer<typeof OwnedHeroSchema>;

export const SaveDataSchema = z.object({
  version: z.literal(SAVE_VERSION),
  saveId: z.string().min(8),
  createdAt: z.number(),
  lastSeenAt: z.number(),
  lastClaimAt: z.number(),
  playTimeMs: z.number().min(0),
  rng: z.object({ recall: RngStateSchema, idle: RngStateSchema }),
  account: z.object({
    scribeName: z.string().min(1).max(24),
    rank: z.number().int().min(1),
    xp: z.number().int().min(0),
  }),
  currencies: z.object({
    gilt: z.number().int().min(0),
    lore: z.number().int().min(0),
    starlitInk: z.number().int().min(0),
    recallQuills: z.number().int().min(0),
  }),
  roster: z.array(OwnedHeroSchema),
  progress: z.object({
    stageStars: z.record(z.string(), z.number().int().min(0).max(3)),
    flags: z.array(z.string()),
    inkVars: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
    /** ink knots the player has finished (pre-scenes play once; Archive replays). */
    seenScenes: z.array(z.string()),
    /** Hashes of lines already read, for "skip seen lines only". */
    seenLines: z.array(z.string()),
    /** Affinity earned with heroes not yet in the roster; applied when they join. */
    pendingAffinity: z.record(z.string(), z.number().int()),
  }),
  pity: z.record(z.string(), z.number().int().min(0)),
});
export type SaveData = z.infer<typeof SaveDataSchema>;

/**
 * Player preferences are global (not per save slot) so they apply on the title screen.
 * See ui_ux_spec.md §9.
 */
export const SettingsSchema = z.object({
  masterVolume: z.number().min(0).max(1),
  musicVolume: z.number().min(0).max(1),
  sfxVolume: z.number().min(0).max(1),
  fontSize: z.enum(['s', 'm', 'l', 'xl']),
  textSpeed: z.number().min(0.25).max(4),
  reduceMotion: z.boolean(),
  colourblindAssist: z.boolean(),
  highContrast: z.boolean(),
  /** Skip also fast-forwards lines never read before (default: seen lines only). */
  skipUnseen: z.boolean(),
  /** Show the small "+Hero" popup when a choice changes affinity. */
  affinityPopups: z.boolean(),
  /** Seconds Auto mode waits after a line finishes. */
  autoDelay: z.number().min(0.3).max(4),
});
export type Settings = z.infer<typeof SettingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  masterVolume: 0.8,
  musicVolume: 0.6,
  sfxVolume: 0.8,
  fontSize: 'm',
  textSpeed: 1,
  reduceMotion: false,
  colourblindAssist: false,
  highContrast: false,
  skipUnseen: false,
  affinityPopups: true,
  autoDelay: 1.2,
};
