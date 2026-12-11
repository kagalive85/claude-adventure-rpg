import type { Actor } from './actor';
import { BlobView } from './BlobView';
import type { RigBaker } from './baker';
import type { ArtLibrary } from './library';
import { RigView } from './RigView';

export interface ActorOptions {
  misprint?: boolean;
  seed?: string;
}

export function createActor(
  rigId: string,
  lib: ArtLibrary,
  baker: RigBaker,
  opts: ActorOptions = {},
): Actor {
  const def = lib.rigs.get(rigId);
  if (!def) throw new Error(`unknown rig "${rigId}"`);
  return def.kind === 'humanoid'
    ? new RigView(def, lib, baker, opts)
    : new BlobView(def, baker, opts);
}
