import { describe, expect, it } from 'vitest';
import { content } from '@/data/registry';
import { runHeadless } from '@/sim/replay';
import { setupFromStage } from '@/sim/setup';
import type { BattleInput } from '@/sim/types';

/**
 * Sim golden tests (technical_architecture.md §8.3): fixed (seed, team, stage, inputs) → hashed
 * event log. A change here means battle outcomes changed; update snapshots deliberately with
 * `npx vitest run tests/golden.test.ts -u` and say why in the commit.
 */
const c = content();
const cases: { stage: string; seed: string; auto?: boolean; inputs?: BattleInput[] }[] = [
  { stage: 'P-1', seed: 'golden-1' },
  { stage: 'P-2', seed: 'golden-2', auto: true },
  {
    stage: 'P-2',
    seed: 'golden-3',
    inputs: [
      { tick: 120, type: 'ult', slot: 0 },
      { tick: 240, type: 'ult', slot: 1 },
    ],
  },
  { stage: 'P-3', seed: 'golden-4', auto: true },
  {
    stage: 'P-3',
    seed: 'golden-5',
    inputs: [
      { tick: 0, type: 'auto', on: true },
      { tick: 600, type: 'auto', on: false },
    ],
  },
];

describe('golden battles', () => {
  for (const k of cases)
    it(`${k.stage} ${k.seed}`, () => {
      const r = runHeadless(setupFromStage(c.stages.get(k.stage)!, k.seed), c, {
        auto: k.auto,
        inputs: k.inputs,
      });
      expect({
        result: r.result,
        ticks: r.ticks,
        events: r.events.length,
        hash: r.hash,
      }).toMatchSnapshot();
    });
});
