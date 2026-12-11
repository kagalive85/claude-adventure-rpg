/**
 * Conservative bounds of an SVG path `d` string (absolute and relative M/L/H/V/C/S/Q/T/Z).
 * Curve control points are included, so the box may be slightly larger than the curve: fine for baking.
 */
export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function emptyBounds(): Bounds {
  return { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
}

export function addPoint(b: Bounds, x: number, y: number): void {
  if (x < b.minX) b.minX = x;
  if (y < b.minY) b.minY = y;
  if (x > b.maxX) b.maxX = x;
  if (y > b.maxY) b.maxY = y;
}

const ARGS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, Z: 0, A: 7 };

export function tokenizePath(d: string): (string | number)[] {
  const out: (string | number)[] = [];
  const re = /([MLHVCSQTAZmlhvcsqtaz])|(-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/g;
  for (const m of d.matchAll(re)) out.push(m[1] ?? Number(m[2]));
  return out;
}

export function pathBounds(d: string, into: Bounds = emptyBounds()): Bounds {
  const tokens = tokenizePath(d);
  let i = 0;
  let cmd = '';
  let x = 0,
    y = 0,
    sx = 0,
    sy = 0;
  while (i < tokens.length) {
    const tok = tokens[i];
    if (typeof tok === 'string') {
      cmd = tok;
      i++;
      if (cmd === 'Z' || cmd === 'z') {
        x = sx;
        y = sy;
        continue;
      }
    }
    const up = cmd.toUpperCase();
    const n = ARGS[up];
    if (n === undefined) throw new Error(`unsupported path command "${cmd}"`);
    if (n === 0) {
      i++;
      continue;
    }
    const a = tokens.slice(i, i + n) as number[];
    if (a.length < n || a.some((v) => typeof v !== 'number'))
      throw new Error(`bad args for "${cmd}" in path`);
    i += n;
    const rel = cmd !== up;
    const ox = rel ? x : 0,
      oy = rel ? y : 0;
    switch (up) {
      case 'M':
      case 'L':
      case 'T':
        x = ox + a[0]!;
        y = oy + a[1]!;
        addPoint(into, x, y);
        if (up === 'M') {
          sx = x;
          sy = y;
          cmd = rel ? 'l' : 'L'; // implicit lineto after moveto
        }
        break;
      case 'H':
        x = (rel ? x : 0) + a[0]!;
        addPoint(into, x, y);
        break;
      case 'V':
        y = (rel ? y : 0) + a[0]!;
        addPoint(into, x, y);
        break;
      case 'C':
        addPoint(into, ox + a[0]!, oy + a[1]!);
        addPoint(into, ox + a[2]!, oy + a[3]!);
        x = ox + a[4]!;
        y = oy + a[5]!;
        addPoint(into, x, y);
        break;
      case 'S':
      case 'Q':
        addPoint(into, ox + a[0]!, oy + a[1]!);
        x = ox + a[2]!;
        y = oy + a[3]!;
        addPoint(into, x, y);
        break;
      case 'A': {
        // Conservative: include endpoint ± radius.
        const ex = ox + a[5]!,
          ey = oy + a[6]!;
        const r = Math.max(a[0]!, a[1]!);
        addPoint(into, x - r, y - r);
        addPoint(into, x + r, y + r);
        addPoint(into, ex, ey);
        x = ex;
        y = ey;
        break;
      }
    }
  }
  return into;
}
