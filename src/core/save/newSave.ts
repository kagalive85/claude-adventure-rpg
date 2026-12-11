import { hashSeed } from '../rng';
import type { Clock } from '../clock';
import { SAVE_VERSION, type SaveData } from './schema';

/** Starting state for a brand-new tale. Onboarding grants arrive through the story (M4+). */
export function createNewSave(clock: Clock, seed: string, scribeName = 'Ilse'): SaveData {
  const now = clock.now();
  return {
    version: SAVE_VERSION,
    saveId: `tus-${hashSeed(seed)
      .map((n) => n.toString(36))
      .join('')}`,
    createdAt: now,
    lastSeenAt: now,
    lastClaimAt: now,
    playTimeMs: 0,
    rng: { recall: hashSeed(`${seed}:recall`), idle: hashSeed(`${seed}:idle`) },
    account: { scribeName, rank: 1, xp: 0 },
    currencies: { gilt: 0, lore: 0, starlitInk: 0, recallQuills: 0 },
    roster: [],
    progress: {
      stageStars: {},
      flags: [],
      inkVars: {},
      seenScenes: [],
      seenLines: [],
      pendingAffinity: {},
    },
    pity: {},
  };
}
