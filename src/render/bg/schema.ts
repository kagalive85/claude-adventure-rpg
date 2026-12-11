import { z } from 'zod';

/**
 * Background recipes (art_direction_spec.md §5): layered generators with parallax.
 * Positions are fractions of the viewport (x 0..1 left→right, y 0..1 top→bottom).
 * `depth` is the parallax factor: 0 = fixed sky, 1 = moves with the camera.
 */
const Hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const Depth = z.number().min(0).max(1.2);

export const LayerSchema = z.discriminatedUnion('gen', [
  z.object({
    gen: z.literal('sky'),
    stops: z.array(z.tuple([z.number().min(0).max(1), Hex])).min(2),
  }),
  z.object({
    gen: z.literal('clouds'),
    seed: z.string(),
    count: z.number().int().min(1).max(40),
    yMin: z.number(),
    yMax: z.number(),
    color: Hex,
    alpha: z.number().min(0).max(1),
    depth: Depth,
  }),
  z.object({
    gen: z.literal('ridge'),
    seed: z.string(),
    base: z.number(),
    amp: z.number(),
    freq: z.number().positive(),
    color: Hex,
    outline: z.number().min(0).max(1).default(0.5),
    depth: Depth,
  }),
  z.object({
    gen: z.literal('fog'),
    y: z.number(),
    height: z.number().positive(),
    color: Hex,
    alpha: z.number().min(0).max(1),
    speed: z.number().default(6),
    depth: Depth,
  }),
  z.object({
    gen: z.literal('chapel'),
    x: z.number(),
    base: z.number(),
    scale: z.number().positive(),
    stone: Hex,
    roof: Hex,
    window: Hex,
    depth: Depth,
  }),
  z.object({
    gen: z.literal('waystones'),
    seed: z.string(),
    count: z.number().int().min(1).max(20),
    xMin: z.number(),
    xMax: z.number(),
    base: z.number(),
    scale: z.number().positive(),
    color: Hex,
    depth: Depth,
  }),
  z.object({
    gen: z.literal('deadTrees'),
    seed: z.string(),
    count: z.number().int().min(1).max(12),
    xMin: z.number(),
    xMax: z.number(),
    base: z.number(),
    scale: z.number().positive(),
    color: Hex,
    depth: Depth,
  }),
  z.object({
    gen: z.literal('ground'),
    seed: z.string(),
    base: z.number(),
    color: Hex,
    tuft: Hex,
    tufts: z.number().int().min(0).max(200),
    depth: Depth,
  }),
  z.object({
    /** Arched window onto a night city: towers, a canal of lantern boats, empty streets. */
    gen: z.literal('window'),
    seed: z.string(),
    x: z.number(),
    y: z.number(),
    w: z.number().positive(),
    h: z.number().positive(),
    frame: Hex,
    sky: Hex,
    city: Hex,
    lantern: Hex,
    boats: z.number().int().min(0).max(60),
    depth: Depth,
  }),
  z.object({
    /** Bookshelf bays with seeded spines. `gap` leaves a span free (e.g. for a window). */
    gen: z.literal('shelves'),
    seed: z.string(),
    top: z.number(),
    bottom: z.number(),
    xMin: z.number(),
    xMax: z.number(),
    rows: z.number().int().min(1).max(10),
    wood: Hex,
    spines: z.array(Hex).min(1),
    alpha: z.number().min(0).max(1).default(1),
    depth: Depth,
  }),
  z.object({
    /** Soft radial light. */
    gen: z.literal('glow'),
    x: z.number(),
    y: z.number(),
    r: z.number().positive(),
    color: Hex,
    alpha: z.number().min(0).max(1),
    depth: Depth,
  }),
  z.object({
    /** The white hole where a place was Unwritten: bare paper, frayed pencil edge, drifting letters. */
    gen: z.literal('hole'),
    seed: z.string(),
    x: z.number(),
    y: z.number(),
    w: z.number().positive(),
    h: z.number().positive(),
    depth: Depth,
  }),
  z.object({
    /** Foreground stone archway framing the view (a tower window). */
    gen: z.literal('arch'),
    seed: z.string(),
    stone: Hex,
    open: z.number().min(0.3).max(0.95),
    depth: Depth,
  }),
  z.object({
    gen: z.literal('blanking'),
    seed: z.string(),
    side: z.enum(['left', 'right']),
    width: z.number().min(0).max(0.6),
    depth: Depth,
  }),
]);
export type BgLayer = z.infer<typeof LayerSchema>;

export const RecipeSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Horizontal battle floor line (fraction of height) where units stand. */
  floorY: z.number().min(0.4).max(0.95),
  layers: z.array(LayerSchema).min(1),
});
export type BgRecipe = z.infer<typeof RecipeSchema>;

export function validateBackgrounds(raw: Record<string, unknown>): string[] {
  const errors: string[] = [];
  for (const [id, v] of Object.entries(raw)) {
    const r = RecipeSchema.safeParse(v);
    if (!r.success) {
      errors.push(
        ...r.error.issues.map((i) => `background ${id}: ${i.path.join('.')} — ${i.message}`),
      );
      continue;
    }
    if (r.data.id !== id)
      errors.push(`background ${id}: id field "${r.data.id}" does not match its key`);
    if (r.data.layers[0]?.gen !== 'sky') errors.push(`background ${id}: first layer must be "sky"`);
  }
  return errors;
}
