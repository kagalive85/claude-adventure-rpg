/**
 * Silhouette readability checks (pure; art_direction_spec.md §3.1 "every unit reads in solid black").
 * Masks are compared after normalising each to its own bounding box, so the test measures
 * shape, not size: two rigs fail only if their outlines are nearly the same.
 */
export interface Mask {
  w: number;
  h: number;
  /** 1 = covered. */
  data: Uint8Array;
}

/** Threshold RGBA pixels on alpha. */
export function maskFromRgba(
  rgba: Uint8Array | Uint8ClampedArray,
  w: number,
  h: number,
  threshold = 96,
): Mask {
  const data = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) data[i] = rgba[i * 4 + 3]! >= threshold ? 1 : 0;
  return { w, h, data };
}

/** Crop to the covered bounding box and resample (nearest) to a grid×grid mask, keeping aspect. */
export function normalizeMask(m: Mask, grid = 64): Mask {
  let minX = m.w,
    minY = m.h,
    maxX = -1,
    maxY = -1;
  for (let y = 0; y < m.h; y++)
    for (let x = 0; x < m.w; x++)
      if (m.data[y * m.w + x]) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
  const out = new Uint8Array(grid * grid);
  if (maxX < 0) return { w: grid, h: grid, data: out };
  const bw = maxX - minX + 1,
    bh = maxY - minY + 1;
  const scale = Math.max(bw, bh) / grid;
  // Bottom-centre alignment: units stand on their feet.
  const offX = (grid - bw / scale) / 2,
    offY = grid - bh / scale;
  for (let gy = 0; gy < grid; gy++)
    for (let gx = 0; gx < grid; gx++) {
      const sx = Math.floor(minX + (gx - offX + 0.5) * scale);
      const sy = Math.floor(minY + (gy - offY + 0.5) * scale);
      if (sx >= minX && sx <= maxX && sy >= minY && sy <= maxY)
        out[gy * grid + gx] = m.data[sy * m.w + sx]!;
    }
  return { w: grid, h: grid, data: out };
}

export function iou(a: Mask, b: Mask): number {
  if (a.w !== b.w || a.h !== b.h) throw new Error('mask size mismatch');
  let inter = 0,
    union = 0;
  for (let i = 0; i < a.data.length; i++) {
    const x = a.data[i]!,
      y = b.data[i]!;
    inter += x & y;
    union += x | y;
  }
  return union === 0 ? 0 : inter / union;
}

export function pairwiseIoU(masks: Record<string, Mask>): { a: string; b: string; iou: number }[] {
  const ids = Object.keys(masks);
  const out: { a: string; b: string; iou: number }[] = [];
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++)
      out.push({ a: ids[i]!, b: ids[j]!, iou: iou(masks[ids[i]!]!, masks[ids[j]!]!) });
  return out;
}
