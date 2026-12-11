import { readFileSync, readdirSync } from 'node:fs';
import { basename } from 'node:path';
import { validateContent } from '../src/data/validate';
import { validateArt } from '../src/render/rig/validateArt';
import { validateBackgrounds } from '../src/render/bg/schema';
import { validateBattleContent } from '../src/data/validateBattle';

const url = (p: string) => new URL(`../${p}`, import.meta.url);
const read = (p: string) => readFileSync(url(p), 'utf8');
const readDir = (dir: string): Record<string, unknown> =>
  Object.fromEntries(
    readdirSync(url(dir))
      .filter((f) => f.endsWith('.json'))
      .map((f) => [basename(f, '.json'), JSON.parse(read(`${dir}/${f}`)) as unknown]),
  );

const errors = [
  ...validateContent({
    heroes: JSON.parse(read('data/heroes.json')),
    combat: JSON.parse(read('data/balance/combat.json')),
    characterBibleMd: read('docs/truth/character_bible.md'),
  }),
  ...validateArt({
    rigs: readDir('data/art/rigs'),
    faces: readDir('data/art/faces'),
    clips: readDir('data/art/clips'),
  }),
  ...validateBackgrounds(readDir('data/art/backgrounds')),
  ...validateBattleContent({
    heroes: JSON.parse(read('data/heroes.json')),
    kits: JSON.parse(read('data/kits.json')),
    enemies: JSON.parse(read('data/enemies.json')),
    stages: JSON.parse(read('data/stages.json')),
    rigIds: Object.keys(readDir('data/art/rigs')),
  }),
];

if (errors.length) {
  console.error(`✗ Content validation failed (${errors.length}):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log('✓ Content valid (data, kits, enemies, stages, rigs, faces, clips, backgrounds)');
