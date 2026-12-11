import hollowmere from '@data/art/backgrounds/hollowmere_waystation.json';
import { RecipeSchema, type BgRecipe } from './schema';

export const RAW_BACKGROUNDS: Record<string, unknown> = { hollowmere_waystation: hollowmere };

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
