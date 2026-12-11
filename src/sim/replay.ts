import { Battle, type BattleContent } from './battle';
import type { BattleEvent } from './events';
import type { BattleInput, BattleResult, BattleSetup } from './types';

/** Run a battle headless to the end (sweeps, golden tests, the balance harness). */
export interface HeadlessResult {
  result: BattleResult;
  ticks: number;
  events: BattleEvent[];
  stars: [boolean, boolean, boolean];
  hash: string;
}

export function runHeadless(
  setup: BattleSetup,
  content: BattleContent,
  opts: { inputs?: readonly BattleInput[]; auto?: boolean; maxTicks?: number } = {},
): HeadlessResult {
  const b = new Battle(setup, content);
  if (opts.auto) b.setAuto(true);
  const inputs = [...(opts.inputs ?? [])].sort((a, c) => a.tick - c.tick);
  let i = 0;
  const max = opts.maxTicks ?? 60 * 60 * b.tps;
  while (!b.result && b.tick < max) {
    while (i < inputs.length && inputs[i]!.tick <= b.tick) {
      const inp = inputs[i++]!;
      if (inp.type === 'ult') b.queueUlt(inp.slot);
      else b.setAuto(inp.on);
    }
    b.step();
  }
  const end = b.events.at(-1);
  return {
    result: b.result ?? 'defeat',
    ticks: b.tick,
    events: b.events,
    stars: end?.t === 'end' ? end.stars : [false, false, false],
    hash: hashEvents(b.events),
  };
}

/** cyrb53 over the canonical JSON of the event log. Floats are rounded so the hash is stable. */
export function hashEvents(events: readonly BattleEvent[]): string {
  const text = JSON.stringify(events, (_k, v: unknown) =>
    typeof v === 'number' ? Math.round(v * 1000) / 1000 : v,
  );
  let h1 = 0xdeadbeef,
    h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}
