import type { Actor } from './actor';
import { BlobView } from './BlobView';
import type { RigBaker } from './baker';
import type { ArtLibrary } from './library';
import { RigView } from './RigView';

export interface ActorOptions {
  misprint?: boolean;
  seed?: string;
  /** Palette overrides (e.g. a Blotling tinted by its Ink) and a key that names the variant. */
  palette?: Record<string, string>;
  variant?: string;
}

export function createActor(
  rigId: string,
  lib: ArtLibrary,
  baker: RigBaker,
  opts: ActorOptions = {},
): Actor {
  const base = lib.rigs.get(rigId);
  if (!base) throw new Error(`unknown rig "${rigId}"`);
  // A palette variant gets its own id so baked textures are cached separately.
  const def =
    opts.palette && opts.variant
      ? { ...base, id: `${base.id}~${opts.variant}`, palette: { ...base.palette, ...opts.palette } }
      : base;
  return def.kind === 'humanoid'
    ? new RigView(def, lib, baker, opts)
    : new BlobView(def, baker, opts);
}
