import { readFileSync } from 'node:fs';
import { validateContent } from '../src/data/validate';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

const errors = validateContent({
  heroes: JSON.parse(read('data/heroes.json')),
  combat: JSON.parse(read('data/balance/combat.json')),
  characterBibleMd: read('docs/truth/character_bible.md'),
});

if (errors.length) {
  console.error(`✗ Content validation failed (${errors.length}):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log('✓ Content valid');
