import bastian from '@data/art/rigs/bastian.json';
import pip from '@data/art/rigs/pip.json';
import smudge from '@data/art/rigs/smudge.json';
import blot from '@data/art/rigs/blot.json';
import ilse from '@data/art/rigs/ilse.json';
import orrin from '@data/art/rigs/orrin.json';
import gloam from '@data/art/rigs/gloam.json';
import shadow from '@data/art/faces/shadow.json';
import chibi from '@data/art/faces/chibi.json';
import humanoid from '@data/art/clips/humanoid.json';
import {
  ClipLibrarySchema,
  FaceLibrarySchema,
  RigSchema,
  type ClipLibrary,
  type FaceLibrary,
  type RigDef,
} from './schema';

/** Raw art data, keyed by id. New rigs are registered here. */
export const RAW_RIGS: Record<string, unknown> = { bastian, pip, smudge, blot, ilse, orrin, gloam };
export const RAW_FACES: Record<string, unknown> = { chibi, shadow };
export const RAW_CLIPS: Record<string, unknown> = { humanoid };

export interface ArtLibrary {
  rigs: ReadonlyMap<string, RigDef>;
  faces: ReadonlyMap<string, FaceLibrary>;
  clips: ReadonlyMap<string, ClipLibrary>;
}

export function buildArtLibrary(
  raw = { rigs: RAW_RIGS, faces: RAW_FACES, clips: RAW_CLIPS },
): ArtLibrary {
  const parse = <T>(src: Record<string, unknown>, schema: { parse(v: unknown): T }) =>
    new Map(Object.entries(src).map(([k, v]) => [k, schema.parse(v)] as const));
  return {
    rigs: parse(raw.rigs, RigSchema),
    faces: parse(raw.faces, FaceLibrarySchema),
    clips: parse(raw.clips, ClipLibrarySchema),
  };
}

let cached: ArtLibrary | undefined;
export function art(): ArtLibrary {
  cached ??= buildArtLibrary();
  return cached;
}
