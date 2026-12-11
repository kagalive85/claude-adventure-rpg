import { Rng } from '../core/rng';

/** Seeded value noise (pure; used by texture and background generators). */
export class ValueNoise {
  private readonly perm: Uint8Array;
  private readonly values: Float32Array;

  constructor(seed: string) {
    const rng = new Rng(seed);
    this.values = new Float32Array(256);
    for (let i = 0; i < 256; i++) this.values[i] = rng.next();
    const p = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) {
      const j = rng.int(0, i);
      [p[i], p[j]] = [p[j]!, p[i]!];
    }
    this.perm = new Uint8Array(512);
    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255]!;
  }

  private v(ix: number, iy: number): number {
    return this.values[this.perm[(this.perm[ix & 255]! + iy) & 511]!]!;
  }

  /** 2D value noise in [0,1], smoothstep-interpolated. */
  noise2(x: number, y: number): number {
    const ix = Math.floor(x),
      iy = Math.floor(y);
    const fx = x - ix,
      fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx),
      sy = fy * fy * (3 - 2 * fy);
    const a = this.v(ix, iy),
      b = this.v(ix + 1, iy);
    const c = this.v(ix, iy + 1),
      d = this.v(ix + 1, iy + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }

  /** Fractal sum of octaves, normalised to [0,1]. */
  fbm2(x: number, y: number, octaves = 4, lacunarity = 2, gain = 0.5): number {
    let amp = 1,
      freq = 1,
      sum = 0,
      norm = 0;
    for (let o = 0; o < octaves; o++) {
      sum += amp * this.noise2(x * freq, y * freq);
      norm += amp;
      amp *= gain;
      freq *= lacunarity;
    }
    return sum / norm;
  }

  /** 1D convenience for ridge lines. */
  fbm1(x: number, octaves = 4): number {
    return this.fbm2(x, 0.5, octaves);
  }
}
