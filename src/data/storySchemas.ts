import { z } from 'zod';

/** Story data (narrative_systems_spec.md §3, §7). Scenes themselves live in content/story/*.ink. */
const Hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const Id = z.string().regex(/^[a-z][a-z0-9_]*$/);

export const CharacterSchema = z.object({
  name: z.string().min(1),
  /** Art rig shown on the VN stage. */
  rig: z.string(),
  /** Nameplate colour (the character's Volume accent). */
  color: Hex,
  /** Dialogue blip pitch in Hz (optional blips, Q-06). */
  blip: z.number().positive().default(500),
});
export type CharacterDef = z.infer<typeof CharacterSchema>;
export const CharacterMapSchema = z.record(Id, CharacterSchema);

export const StoryNodeSchema = z.discriminatedUnion('kind', [
  z.object({ id: z.string(), kind: z.literal('scene'), title: z.string(), scene: z.string() }),
  z.object({ id: z.string(), kind: z.literal('stage') }),
]);
export type StoryNode = z.infer<typeof StoryNodeSchema>;

export const ChapterSchema = z.object({
  id: Id,
  title: z.string(),
  /** Save flag set when every node of the chapter is done. */
  completeFlag: z.string().optional(),
  /** Played in order: each node unlocks the next. */
  nodes: z.array(StoryNodeSchema).min(1),
});
export type ChapterDef = z.infer<typeof ChapterSchema>;
export const ChapterListSchema = z.array(ChapterSchema);

export const BARK_TRIGGERS = [
  'battleStart',
  'skill',
  'ult',
  'allyDown',
  'kill',
  'lowHp',
  'victory',
  'defeat',
  'hubIdle',
] as const;
export type BarkTrigger = (typeof BARK_TRIGGERS)[number];

const Lines = z.array(z.string().min(1).max(70));
export const BarkTableSchema = z.object({
  battleStart: Lines.default([]),
  skill: Lines.default([]),
  ult: Lines.min(1),
  allyDown: Lines.default([]),
  kill: Lines.default([]),
  lowHp: Lines.default([]),
  victory: Lines.default([]),
  defeat: Lines.default([]),
  hubIdle: Lines.default([]),
  /** partner hero id → exchanges of [this hero's line, partner's reply]. */
  duet: z.record(Id, z.array(z.tuple([z.string().max(70), z.string().max(70)]))).default({}),
});
export type BarkTable = z.infer<typeof BarkTableSchema>;
export const BarkMapSchema = z.record(Id, BarkTableSchema);
