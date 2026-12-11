/** Minimal 2D affine math (pure) for composing part transforms. [a, b, c, d, tx, ty] like CSS/Pixi. */
export type Mat = [number, number, number, number, number, number];

export const IDENTITY: Mat = [1, 0, 0, 1, 0, 0];

/** Build local = translate(x, y) · rotate(deg) · scale(sx, sy). */
export function localMatrix(x: number, y: number, deg: number, sx: number, sy: number): Mat {
  const r = (deg * Math.PI) / 180;
  const cos = Math.cos(r),
    sin = Math.sin(r);
  return [cos * sx, sin * sx, -sin * sy, cos * sy, x, y];
}

/** parent · child */
export function multiply(p: Mat, c: Mat): Mat {
  return [
    p[0] * c[0] + p[2] * c[1],
    p[1] * c[0] + p[3] * c[1],
    p[0] * c[2] + p[2] * c[3],
    p[1] * c[2] + p[3] * c[3],
    p[0] * c[4] + p[2] * c[5] + p[4],
    p[1] * c[4] + p[3] * c[5] + p[5],
  ];
}

export function applyToPoint(m: Mat, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

/** Order parts so every parent precedes its children. Throws on cycles or unknown parents. */
export function topoOrder<T extends { id: string; parent?: string }>(parts: readonly T[]): T[] {
  const byId = new Map(parts.map((p) => [p.id, p]));
  const out: T[] = [];
  const state = new Map<string, 'visiting' | 'done'>();
  const visit = (p: T) => {
    const s = state.get(p.id);
    if (s === 'done') return;
    if (s === 'visiting') throw new Error(`rig part cycle at "${p.id}"`);
    state.set(p.id, 'visiting');
    if (p.parent) {
      const parent = byId.get(p.parent);
      if (!parent) throw new Error(`rig part "${p.id}" has unknown parent "${p.parent}"`);
      visit(parent);
    }
    state.set(p.id, 'done');
    out.push(p);
  };
  for (const p of parts) visit(p);
  return out;
}
