import { readFileSync, readdirSync } from 'node:fs';
import { basename } from 'node:path';
import { validateContent } from '../src/data/validate';
import { validateArt } from '../src/render/rig/validateArt';
import { validateBackgrounds } from '../src/render/bg/schema';
import { validateBattleContent } from '../src/data/validateBattle';
import { BLOB_MOODS } from '../src/render/rig/schema';
import { validateStory } from '../src/narrative/validate';
import { compileInk } from './vite/inkPlugin.ts';

const url = (p: string) => new URL(`../${p}`, import.meta.url);
const read = (p: string) => readFileSync(url(p), 'utf8');
const readDir = (dir: string): Record<string, unknown> =>
  Object.fromEntries(
    readdirSync(url(dir))
      .filter((f) => f.endsWith('.json'))
      .map((f) => [basename(f, '.json'), JSON.parse(read(`${dir}/${f}`)) as unknown]),
  );

const rigs = readDir('data/art/rigs') as Record<string, { kind?: string; faceLibrary?: string }>;
const faces = readDir('data/art/faces') as Record<
  string,
  { expressions?: Record<string, unknown> }
>;
const expressionsOf = (lib: string) => Object.keys(faces[lib]?.expressions ?? {});
const stories = Object.fromEntries(
  readdirSync(url('content/story'))
    .filter((f) => f.endsWith('.ink'))
    .map((f) => [f, read(`content/story/${f}`)]),
);
const compileErrors: string[] = [];
for (const [file, src] of Object.entries(stories)) {
  try {
    compileInk(src, file);
  } catch (e) {
    compileErrors.push((e as Error).message);
  }
}

const errors = [
  ...compileErrors,
  ...validateContent({
    heroes: JSON.parse(read('data/heroes.json')),
    combat: JSON.parse(read('data/balance/combat.json')),
    characterBibleMd: read('docs/truth/character_bible.md'),
  }),
  ...validateArt({
    rigs,
    faces,
    clips: readDir('data/art/clips'),
  }),
  ...validateBackgrounds(readDir('data/art/backgrounds')),
  ...validateBattleContent({
    heroes: JSON.parse(read('data/heroes.json')),
    kits: JSON.parse(read('data/kits.json')),
    enemies: JSON.parse(read('data/enemies.json')),
    stages: JSON.parse(read('data/stages.json')),
    rigIds: Object.keys(rigs),
  }),
  ...validateStory({
    stories,
    characters: JSON.parse(read('data/story/characters.json')),
    chapters: JSON.parse(read('data/story/chapters.json')),
    stages: JSON.parse(read('data/stages.json')),
    barks: readDir('data/barks'),
    heroIds: (JSON.parse(read('data/heroes.json')) as { id: string }[]).map((h) => h.id),
    backgroundIds: Object.keys(readDir('data/art/backgrounds')),
    // Blob rigs have body moods instead of a face library.
    expressionsFor: (rig) =>
      !rigs[rig]
        ? undefined
        : rigs[rig].kind === 'blob'
          ? BLOB_MOODS
          : expressionsOf(rigs[rig].faceLibrary ?? 'chibi'),
    secrets: JSON.parse(read('content/secrets.json')),
  }),
];

if (errors.length) {
  console.error(`✗ Content validation failed (${errors.length}):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(
  '✓ Content valid (data, kits, enemies, stages, rigs, faces, clips, backgrounds, story, barks, secrets)',
);
