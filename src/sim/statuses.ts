import type { StatusId } from '../data/battleSchemas';

/** Status rules (combat_spec.md §8). */
export interface StatusRule {
  debuff: boolean;
  /** Max stacks; 1 = refresh only. */
  maxStacks: number;
  control?: boolean;
  dot?: 'atk' | 'maxHp';
}

export const STATUS_RULES: Record<StatusId, StatusRule> = {
  atkUp: { debuff: false, maxStacks: 1 },
  atkDown: { debuff: true, maxStacks: 1 },
  defUp: { debuff: false, maxStacks: 1 },
  defDown: { debuff: true, maxStacks: 1 },
  spdUp: { debuff: false, maxStacks: 1 },
  spdDown: { debuff: true, maxStacks: 1 },
  critUp: { debuff: false, maxStacks: 1 },
  regen: { debuff: false, maxStacks: 1 },
  inspired: { debuff: false, maxStacks: 1 },
  ward: { debuff: false, maxStacks: 2 },
  taunt: { debuff: false, maxStacks: 1 },
  burn: { debuff: true, maxStacks: 3, dot: 'atk' },
  bleed: { debuff: true, maxStacks: 3, dot: 'atk' },
  bramble: { debuff: true, maxStacks: 5, dot: 'maxHp' },
  stun: { debuff: true, maxStacks: 1, control: true },
  silence: { debuff: true, maxStacks: 1, control: true },
  slow: { debuff: true, maxStacks: 1 },
  smudged: { debuff: true, maxStacks: 1 },
  marked: { debuff: true, maxStacks: 1 },
  blank: { debuff: true, maxStacks: 1 },
};

/** Stat modifiers granted by statuses: [stat, sign]. */
export const STATUS_STAT: Partial<
  Record<StatusId, ['atk' | 'def' | 'spd' | 'crit' | 'inkGain', 1 | -1]>
> = {
  atkUp: ['atk', 1],
  atkDown: ['atk', -1],
  defUp: ['def', 1],
  defDown: ['def', -1],
  spdUp: ['spd', 1],
  spdDown: ['spd', -1],
  critUp: ['crit', 1],
  smudged: ['crit', -1],
  inspired: ['inkGain', 1],
};
