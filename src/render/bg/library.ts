import hollowmere from '@data/art/backgrounds/hollowmere_waystation.json';
import quillhavenStacks from '@data/art/backgrounds/quillhaven_stacks.json';
import theWhite from '@data/art/backgrounds/the_white.json';
import paleShore from '@data/art/backgrounds/pale_shore.json';
import belltower from '@data/art/backgrounds/waystation_belltower.json';
import { RecipeSchema, type BgRecipe } from './schema';

export const RAW_BACKGROUNDS: Record<string, unknown> = {
  hollowmere_waystation: hollowmere,
  quillhaven_stacks: quillhavenStacks,
  the_white: theWhite,
  pale_shore: paleShore,
  waystation_belltower: belltower,
};

const cache = new Map<string, BgRecipe>();
export function background(id: string): BgRecipe {
  let r = cache.get(id);
  if (!r) {
    const raw = RAW_BACKGROUNDS[id];
    if (!raw) throw new Error(`unknown background "${id}"`);
    r = RecipeSchema.parse(raw);
    cache.set(id, r);
  }
  return r;
}
