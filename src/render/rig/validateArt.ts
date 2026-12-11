import type { z } from 'zod';
import { GLOBAL_TOKENS } from './colors';
import { pathBounds } from './pathBounds';
import {
  ClipLibrarySchema,
  EXPRESSIONS,
  FaceLibrarySchema,
  REQUIRED_CLIPS,
  RigSchema,
  type Shape,
} from './schema';
import { topoOrder } from './transform';

/** Art data checks (art_direction_spec.md §10 consistency test + structural integrity). */
export const REQUIRED_HUMANOID_PARTS = ['body', 'head', 'armF', 'armB', 'legF', 'legB'] as const;

function zodErrors(prefix: string, e: z.ZodError): string[] {
  return e.issues.map((i) => `${prefix}: ${i.path.join('.') || '(root)'} — ${i.message}`);
}

function colorRefs(s: Shape): string[] {
  const out: string[] = [];
  if (s.fill) out.push(s.fill);
  if (typeof s.stroke === 'string') out.push(s.stroke);
  return out;
}

export function validateArt(raw: {
  rigs: Record<string, unknown>;
  faces: Record<string, unknown>;
  clips: Record<string, unknown>;
}): string[] {
  const errors: string[] = [];
  const faces = new Map<string, z.infer<typeof FaceLibrarySchema>>();
  const clips = new Map<string, z.infer<typeof ClipLibrarySchema>>();

  for (const [id, v] of Object.entries(raw.faces)) {
    const r = FaceLibrarySchema.safeParse(v);
    if (!r.success) {
      errors.push(...zodErrors(`face ${id}`, r.error));
      continue;
    }
    const f = r.data;
    faces.set(id, f);
    for (const e of EXPRESSIONS)
      if (!f.expressions[e]) errors.push(`face ${id}: missing required expression "${e}"`);
    for (const [name, ex] of Object.entries(f.expressions)) {
      if (!f.eyes[ex.eyes]) errors.push(`face ${id}.${name}: unknown eyes "${ex.eyes}"`);
      if (!f.brows[ex.brows]) errors.push(`face ${id}.${name}: unknown brows "${ex.brows}"`);
      if (!f.mouths[ex.mouth]) errors.push(`face ${id}.${name}: unknown mouth "${ex.mouth}"`);
      for (const x of ex.extras)
        if (!f.extras[x]) errors.push(`face ${id}.${name}: unknown extra "${x}"`);
    }
    if (!f.eyes.closed) errors.push(`face ${id}: needs a "closed" eye variant for blinking`);
  }

  for (const [id, v] of Object.entries(raw.clips)) {
    const r = ClipLibrarySchema.safeParse(v);
    if (!r.success) {
      errors.push(...zodErrors(`clips ${id}`, r.error));
      continue;
    }
    clips.set(id, r.data);
    for (const c of REQUIRED_CLIPS)
      if (!r.data.clips[c]) errors.push(`clips ${id}: missing required clip "${c}"`);
    for (const [name, clip] of Object.entries(r.data.clips)) {
      for (const e of clip.events)
        if (e.t > clip.duration)
          errors.push(`clips ${id}.${name}: event "${e.name}" after clip end`);
      for (const [part, keys] of Object.entries(clip.tracks))
        for (let i = 1; i < keys.length; i++)
          if (keys[i]!.t < keys[i - 1]!.t)
            errors.push(`clips ${id}.${name}.${part}: keys out of order`);
    }
  }

  for (const [id, v] of Object.entries(raw.rigs)) {
    const r = RigSchema.safeParse(v);
    if (!r.success) {
      errors.push(...zodErrors(`rig ${id}`, r.error));
      continue;
    }
    const rig = r.data;
    if (rig.id !== id) errors.push(`rig ${id}: id field "${rig.id}" does not match its key`);
    if (rig.kind === 'blob') {
      for (const k of ['body', 'sheen', 'eyeWhite', 'pupil'])
        if (!rig.palette[k]) errors.push(`rig ${id}: blob palette needs "${k}"`);
      continue;
    }
    const face = faces.get(rig.faceLibrary);
    if (!face) errors.push(`rig ${id}: unknown face library "${rig.faceLibrary}"`);
    if (!clips.has(rig.clipLibrary))
      errors.push(`rig ${id}: unknown clip library "${rig.clipLibrary}"`);
    try {
      topoOrder(rig.parts);
    } catch (e) {
      errors.push(`rig ${id}: ${(e as Error).message}`);
    }
    const ids = new Set(rig.parts.map((p) => p.id));
    if (ids.size !== rig.parts.length) errors.push(`rig ${id}: duplicate part ids`);
    for (const req of REQUIRED_HUMANOID_PARTS)
      if (!ids.has(req)) errors.push(`rig ${id}: missing part "${req}"`);
    if (!ids.has(rig.face.part))
      errors.push(`rig ${id}: face anchored to unknown part "${rig.face.part}"`);
    // Palette-token rule: every colour ref resolves to the rig palette (+face defaults) or a global token.
    const palette = { ...(face?.palette ?? {}), ...rig.palette };
    const check = (where: string, shapes: Shape[]) => {
      for (const s of shapes) {
        for (const ref of colorRefs(s)) {
          const ok = ref.startsWith('$') ? ref in GLOBAL_TOKENS : ref in palette;
          if (!ok) errors.push(`rig ${id}: ${where} uses unknown colour "${ref}"`);
        }
        if (!s.fill && !s.stroke)
          errors.push(`rig ${id}: ${where} has a shape with neither fill nor stroke`);
        if (s.type === 'path') {
          try {
            pathBounds(s.d);
          } catch (e) {
            errors.push(`rig ${id}: ${where} path error: ${(e as Error).message}`);
          }
        }
      }
    };
    for (const p of rig.parts) check(`part ${p.id}`, p.shapes);
    if (face) {
      for (const [k, v] of Object.entries(face.eyes)) check(`face eyes.${k}`, v.shapes);
      for (const [k, v] of Object.entries(face.brows)) check(`face brows.${k}`, v.shapes);
      for (const [k, v] of Object.entries(face.mouths)) check(`face mouths.${k}`, v.shapes);
      for (const [k, v] of Object.entries(face.extras)) check(`face extras.${k}`, v.shapes);
      for (const x of rig.face.alwaysExtras)
        if (!face.extras[x]) errors.push(`rig ${id}: unknown always-extra "${x}"`);
    }
  }
  return errors;
}
