import type { BlobRig, Shape } from './schema';

/**
 * Procedural ink-blob outlines (pure). The body sits on y = 0 (feet) and is authored facing right.
 * Returns shapes ready for the baker, so blobs share the cel-shade/rim/outline treatment.
 */
const f = (n: number) => n.toFixed(2);

export function blobOutline(b: BlobRig['body'], samples = 48): [number, number][] {
  const R = b.radius;
  const cy = -R * b.stretch;
  const pts: [number, number][] = [];
  for (let i = 0; i < samples; i++) {
    const a = (i / samples) * Math.PI * 2 - Math.PI / 2; // start at the top
    const up = Math.max(0, -Math.sin(a)); // 1 at the top
    let r = R * (1 + b.wobble * Math.sin(b.lobes * a + 0.7));
    r *= 1 + b.peak * Math.pow(up, 8) * 0.9; // teardrop point
    let x = Math.cos(a) * r;
    let y = cy + Math.sin(a) * r * b.stretch;
    // Flatten and widen the base where it meets the ground.
    if (y > -2) {
      y = -2 + (y + 2) * 0.25;
      x *= 1.06;
    }
    if (b.peak > 0) x += -Math.pow(up, 6) * b.peak * R * 0.35; // point leans back (faces right)
    pts.push([x, y]);
  }
  return pts;
}

/** Smooth closed path through points (Catmull-Rom → cubic Béziers). */
export function smoothClosedPath(pts: readonly [number, number][]): string {
  const n = pts.length;
  const at = (i: number) => pts[((i % n) + n) % n]!;
  let d = `M ${f(at(0)[0])} ${f(at(0)[1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1),
      p1 = at(i),
      p2 = at(i + 1),
      p3 = at(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${f(c1[0]!)} ${f(c1[1]!)} ${f(c2[0]!)} ${f(c2[1]!)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + ' Z';
}

export function blobBodyShapes(rig: BlobRig): Shape[] {
  const b = rig.body;
  const R = b.radius;
  const top = -R * b.stretch * 2;
  const shapes: Shape[] = [];
  // Tufts (ear-like flicks of ink) drawn first so the body overlaps their roots.
  for (let i = 0; i < b.tufts; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const k = Math.floor(i / 2);
    const bx = side * R * (0.42 - k * 0.2);
    const by = top + R * 0.28;
    const tipX = bx + side * R * 0.38;
    const tipY = top - R * 0.32 + k * 4;
    shapes.push({
      type: 'path',
      d: `M ${f(bx - R * 0.22)} ${f(by + 4)} Q ${f(bx - side * 2)} ${f(tipY + 6)} ${f(tipX)} ${f(tipY)} Q ${f(bx + side * 6)} ${f(by - 2)} ${f(bx + R * 0.22)} ${f(by + 6)} Z`,
      fill: 'body',
      stroke: true,
      shade: true,
    });
  }
  shapes.push({
    type: 'path',
    d: smoothClosedPath(blobOutline(b)),
    fill: 'body',
    stroke: true,
    strokeWidth: 2.4,
    shade: true,
    rim: true,
  });
  // Glossy ink sheen.
  shapes.push({
    type: 'ellipse',
    cx: -R * 0.38,
    cy: -R * b.stretch * 1.35,
    rx: R * 0.2,
    ry: R * 0.12,
    fill: 'sheen',
    alpha: 0.75,
  });
  shapes.push({
    type: 'circle',
    cx: -R * 0.12,
    cy: -R * b.stretch * 1.55,
    r: R * 0.06,
    fill: '$white',
    alpha: 0.8,
  });
  return shapes;
}

export function blobDripShapes(rig: BlobRig): Shape[] {
  const R = rig.body.radius;
  return [
    {
      type: 'path',
      d: `M -3 0 Q -3.5 7 0 9 Q 3.5 7 3 0 Z`,
      fill: 'body',
      stroke: true,
      strokeWidth: 1.6,
    },
    { type: 'ellipse', cx: 0, cy: 0, rx: R * 0.22, ry: 2, fill: 'body', alpha: 0.6 },
  ];
}

export function blobEyeShapes(rig: BlobRig, state: 'open' | 'closed' | 'happy' = 'open'): Shape[] {
  const s = rig.eyes.size;
  if (state === 'closed')
    return [
      {
        type: 'path',
        d: `M ${f(-s * 0.8)} 0 L ${f(s * 0.8)} 0.5`,
        stroke: 'eyeWhite',
        strokeWidth: 1.8,
      },
    ];
  if (state === 'happy')
    return [
      {
        type: 'path',
        d: `M ${f(-s * 0.8)} ${f(s * 0.3)} Q 0 ${f(-s * 0.9)} ${f(s * 0.8)} ${f(s * 0.3)}`,
        stroke: 'eyeWhite',
        strokeWidth: 2,
      },
    ];
  return [
    { type: 'ellipse', cx: 0, cy: 0, rx: s * 0.78, ry: s, fill: 'eyeWhite' },
    { type: 'circle', cx: s * 0.22, cy: s * 0.12, r: s * 0.5, fill: 'pupil' },
    { type: 'circle', cx: s * 0.02, cy: -s * 0.12, r: s * 0.2, fill: '$white' },
  ];
}
