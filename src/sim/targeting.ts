import type { Unit } from './types';

/** Default targeting (combat_spec.md §5.1). Pure: takes candidate units, returns ordered picks. */
function laneOrder(fromLane: number): number[] {
  const adj = [fromLane - 1, fromLane + 1].filter((l) => l >= 0 && l <= 2).sort((a, b) => a - b);
  const far = [0, 1, 2].filter((l) => l !== fromLane && !adj.includes(l));
  return [fromLane, ...adj, ...far];
}

export function defaultTarget(attacker: Unit, foes: readonly Unit[]): Unit | undefined {
  const alive = foes.filter((u) => u.alive);
  if (alive.length === 0) return undefined;
  const at = (lane: number, row: number) => alive.find((u) => u.lane === lane && u.row === row);
  const order = laneOrder(attacker.lane);
  if (attacker.range === 'melee') {
    for (const row of [0, 1])
      for (const lane of order) {
        const u = at(lane, row);
        if (u) return u;
      }
    return undefined;
  }
  for (const lane of order) {
    const u = at(lane, 0) ?? at(lane, 1);
    if (u) return u;
  }
  return alive[0];
}

export function hpPct(u: Unit): number {
  return u.hp / u.maxHp;
}

/** Stable "lowest by key" with uid as tiebreak, so picks are deterministic. */
export function minBy<T extends { uid: number }>(
  xs: readonly T[],
  key: (x: T) => number,
): T | undefined {
  let best: T | undefined;
  let bk = Infinity;
  for (const x of xs) {
    const k = key(x);
    if (k < bk || (k === bk && best && x.uid < best.uid)) {
      best = x;
      bk = k;
    }
  }
  return best;
}

export function rowOf(units: readonly Unit[], row: number): Unit[] {
  const r = units.filter((u) => u.alive && u.row === row);
  return r.length ? r : units.filter((u) => u.alive && u.row !== row);
}

/** Primary target plus its orthogonal neighbours on the same side (excluding the primary). */
export function adjacentOf(primary: Unit, side: readonly Unit[]): Unit[] {
  return side.filter(
    (u) =>
      u.alive &&
      u !== primary &&
      ((u.row === primary.row && Math.abs(u.lane - primary.lane) === 1) ||
        (u.lane === primary.lane && u.row !== primary.row)),
  );
}
