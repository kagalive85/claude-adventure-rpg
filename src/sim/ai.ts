import type { Battle } from './battle';
import { hpPct } from './targeting';
import type { Unit } from './types';

/** Auto-mode Ultimate heuristics (combat_spec.md §4, `ultAI` tags). Pure reads of battle state. */
export function shouldAutoUlt(b: Battle, u: Unit): boolean {
  const rules = b.balance.autoUlt;
  const allies = b.allies().filter((a) => a.alive);
  const foes = b.enemies().filter((e) => e.alive);
  if (foes.length === 0) return false;
  switch (b.heroAI(u)) {
    case 'asap':
      return true;
    case 'heal':
      return (
        allies.some((a) => hpPct(a) < rules.healAnyBelow) ||
        allies.filter((a) => hpPct(a) < rules.healTwoBelow).length >= 2
      );
    case 'defensive': {
      const front = [...allies].sort((a, c) => a.row - c.row || a.slot - c.slot)[0];
      return hpPct(u) < rules.defensiveBelow || (!!front && hpPct(front) < rules.defensiveBelow);
    }
    case 'control': {
      const top = [...foes].sort(
        (a, c) => b.stat(c, 'atk') - b.stat(a, 'atk') || a.uid - c.uid,
      )[0]!;
      return !b.has(top, 'stun') && !b.has(top, 'silence');
    }
    case 'burst': {
      if (foes.length < 2 && !foes.some((f) => f.tier === 'boss')) return false;
      // Hold briefly to sync with another nearly-ready burst Ult.
      const partner = allies.some(
        (a) => a !== u && b.heroAI(a) === 'burst' && a.ink >= 80 && a.ink < 100,
      );
      const waited = (b.tick - u.ultReadySince) / b.tps;
      return !partner || waited >= rules.burstHoldSec;
    }
    default:
      return true;
  }
}
