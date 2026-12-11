import { z } from 'zod';

/**
 * Rig data format (art_direction_spec.md §3). Pure data, validated at build time.
 * Coordinates are battle-scale pixels; y grows downward; feet at y = 0; rigs face right (+x).
 * Each part's shapes are authored in the part's own space with its pivot at (0, 0).
 */

/** A colour reference: a key of the rig palette, or a global token prefixed with `$`. */
export const ColorRefSchema = z.string().regex(/^(\$[a-z]+(\.[a-z]+)?|[a-zA-Z][a-zA-Z0-9]*)$/);

const ShapeStyle = {
  fill: ColorRefSchema.optional(),
  /** `true` = standard ink outline; a colour ref = custom stroke colour; false/omitted = none. */
  stroke: z.union([z.boolean(), ColorRefSchema]).optional(),
  strokeWidth: z.number().positive().optional(),
  /** Cel shade crescent on the side away from the key light. */
  shade: z.boolean().optional(),
  /** Thin rim light on the key-light side. */
  rim: z.boolean().optional(),
  alpha: z.number().min(0).max(1).optional(),
};

export const ShapeSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('circle'),
    cx: z.number(),
    cy: z.number(),
    r: z.number().positive(),
    ...ShapeStyle,
  }),
  z.object({
    type: z.literal('ellipse'),
    cx: z.number(),
    cy: z.number(),
    rx: z.number().positive(),
    ry: z.number().positive(),
    ...ShapeStyle,
  }),
  z.object({
    type: z.literal('rect'),
    x: z.number(),
    y: z.number(),
    w: z.number().positive(),
    h: z.number().positive(),
    r: z.number().min(0).optional(),
    ...ShapeStyle,
  }),
  z.object({ type: z.literal('path'), d: z.string().min(3), ...ShapeStyle }),
]);
export type Shape = z.infer<typeof ShapeSchema>;

export const SpringSchema = z.object({
  /** Degrees of swing per px/s of root velocity. */
  gain: z.number(),
  stiffness: z.number().positive(),
  damping: z.number().min(0),
  /** Max swing in degrees. */
  limit: z.number().positive().default(35),
});

export const PartSchema = z.object({
  id: z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/),
  parent: z.string().optional(),
  /** Pivot position in the parent's space (root space if no parent). */
  at: z.tuple([z.number(), z.number()]),
  /** Rest rotation in degrees. */
  rot: z.number().default(0),
  /** Global draw order (higher = in front). Parts are drawn flat, sorted by z. */
  z: z.number(),
  shapes: z.array(ShapeSchema).min(1),
  spring: SpringSchema.optional(),
});
export type PartDef = z.infer<typeof PartSchema>;

export const FaceSlotSchema = z.object({
  /** Face anchor in the head part's space. */
  part: z.string(),
  at: z.tuple([z.number(), z.number()]),
  z: z.number(),
  eyeSpacing: z.number().positive(),
  eyeY: z.number(),
  browY: z.number(),
  mouthY: z.number(),
  scale: z.number().positive().default(1),
  /** Extras always shown (e.g. freckles). */
  alwaysExtras: z.array(z.string()).default([]),
});

export const HumanoidRigSchema = z.object({
  kind: z.literal('humanoid'),
  id: z.string(),
  name: z.string(),
  /** Total height in battle px (for layout and silhouette tests). */
  height: z.number().positive(),
  face: FaceSlotSchema,
  faceLibrary: z.string().default('chibi'),
  clipLibrary: z.string().default('humanoid'),
  palette: z.record(z.string(), z.string().regex(/^#[0-9a-fA-F]{6}$/)),
  parts: z.array(PartSchema).min(1),
});
export type HumanoidRig = z.infer<typeof HumanoidRigSchema>;

export const BlobRigSchema = z.object({
  kind: z.literal('blob'),
  id: z.string(),
  name: z.string(),
  height: z.number().positive(),
  palette: z.record(z.string(), z.string().regex(/^#[0-9a-fA-F]{6}$/)),
  body: z.object({
    radius: z.number().positive(),
    /** Vertical stretch of the resting body (1 = round). */
    stretch: z.number().positive().default(1),
    /** Pointy top (teardrop) amount, 0..1. */
    peak: z.number().min(0).max(1).default(0),
    /** Number of wobble lobes. */
    lobes: z.number().int().min(2).max(9).default(5),
    wobble: z.number().min(0).max(0.4).default(0.08),
    /** Ear-like tufts (Smudge). */
    tufts: z.number().int().min(0).max(4).default(0),
    drips: z.boolean().default(true),
  }),
  eyes: z.object({ spacing: z.number(), y: z.number(), size: z.number().positive() }),
});
export type BlobRig = z.infer<typeof BlobRigSchema>;

export const RigSchema = z.discriminatedUnion('kind', [HumanoidRigSchema, BlobRigSchema]);
export type RigDef = z.infer<typeof RigSchema>;

// ---------------------------------------------------------------- Faces

const FaceVariant = z.object({
  shapes: z.array(ShapeSchema),
  /** Draw the left copy mirrored (brows) or simply translated (eyes keep highlights top-left). */
  mirror: z.boolean().default(true),
});

export const EXPRESSIONS = [
  'neutral',
  'happy',
  'laugh',
  'sad',
  'angry',
  'surprised',
  'worried',
  'determined',
  'smug',
  'hurt',
] as const;
export type Expression = (typeof EXPRESSIONS)[number] | (string & {});

/** Moods a blob rig can show (BlobView maps them to eye and body shapes). */
export const BLOB_MOODS = [...EXPRESSIONS, 'proud', 'tearful', 'stare'] as const;
export type BlobMood = (typeof BLOB_MOODS)[number];

export const FaceLibrarySchema = z.object({
  id: z.string(),
  /** Defaults for face colour keys; a rig's palette overrides these. */
  palette: z.record(z.string(), z.string().regex(/^#[0-9a-fA-F]{6}$/)),
  eyes: z.record(z.string(), FaceVariant),
  brows: z.record(z.string(), FaceVariant),
  mouths: z.record(z.string(), z.object({ shapes: z.array(ShapeSchema) })),
  extras: z.record(z.string(), z.object({ shapes: z.array(ShapeSchema) })),
  expressions: z.record(
    z.string(),
    z.object({
      eyes: z.string(),
      brows: z.string(),
      mouth: z.string(),
      extras: z.array(z.string()).default([]),
    }),
  ),
});
export type FaceLibrary = z.infer<typeof FaceLibrarySchema>;

// ---------------------------------------------------------------- Clips

export const EASES = ['linear', 'in', 'out', 'inOut', 'back', 'snap'] as const;
export const KeySchema = z.object({
  t: z.number().min(0),
  x: z.number().optional(),
  y: z.number().optional(),
  rot: z.number().optional(),
  sx: z.number().optional(),
  sy: z.number().optional(),
  ease: z.enum(EASES).optional(),
});
export type Key = z.infer<typeof KeySchema>;

export const ClipSchema = z.object({
  duration: z.number().positive(),
  loop: z.boolean().default(false),
  /** Named moments, e.g. `hit` at the impact frame (combat_spec.md §3 hitFrame). */
  events: z.array(z.object({ t: z.number().min(0), name: z.string() })).default([]),
  /** Track per part id; `root` moves the whole rig. */
  tracks: z.record(z.string(), z.array(KeySchema).min(1)),
});
export type Clip = z.infer<typeof ClipSchema>;

export const ClipLibrarySchema = z.object({
  id: z.string(),
  clips: z.record(z.string(), ClipSchema),
});
export type ClipLibrary = z.infer<typeof ClipLibrarySchema>;

export const REQUIRED_CLIPS = [
  'idle',
  'walk',
  'attack_melee',
  'attack_ranged',
  'cast',
  'hit',
  'victory',
  'defeat',
] as const;
