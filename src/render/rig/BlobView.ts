import { ColorMatrixFilter, Container, Sprite } from 'pixi.js';
import { HOLD_CLIPS, makeJitter, type Actor, type ActorEvent, type PlayOptions } from './actor';
import { ease, eventsBetween } from './anim';
import type { Baked, RigBaker } from './baker';
import { blobBodyShapes, blobDripShapes, blobEyeShapes } from './blobShape';
import type { BlobRig } from './schema';

/**
 * Ink-blob actors (Smudge, Blots). No skeleton: one baked body squashed and stretched by
 * procedural clips that mirror the humanoid clip names and event timings (hit at 0.3 s etc.).
 */
interface BlobClip {
  duration: number;
  loop: boolean;
  events: { t: number; name: string }[];
}

const CLIPS: Record<string, BlobClip> = {
  idle: { duration: 1.6, loop: true, events: [] },
  walk: { duration: 0.5, loop: true, events: [] },
  attack_melee: { duration: 0.5, loop: false, events: [{ t: 0.3, name: 'hit' }] },
  attack_ranged: { duration: 0.5, loop: false, events: [{ t: 0.3, name: 'hit' }] },
  cast: { duration: 0.8, loop: false, events: [{ t: 0.5, name: 'hit' }] },
  hit: { duration: 0.25, loop: false, events: [{ t: 0, name: 'flash' }] },
  victory: { duration: 1.5, loop: false, events: [] },
  defeat: { duration: 1.0, loop: false, events: [] },
};

interface BlobPose {
  x: number;
  y: number;
  sx: number;
  sy: number;
  rot: number;
  lookX: number;
  eyesClosed: boolean;
}

function pose(clip: string, t: number, d: number): BlobPose {
  const u = Math.min(1, t / d);
  const p: BlobPose = { x: 0, y: 0, sx: 1, sy: 1, rot: 0, lookX: 0, eyesClosed: false };
  const TAU = Math.PI * 2;
  switch (clip) {
    case 'idle': {
      const b = Math.sin(u * TAU);
      p.sx = 1 + b * 0.035;
      p.sy = 1 - b * 0.035;
      break;
    }
    case 'walk': {
      const hop = Math.abs(Math.sin(u * Math.PI));
      p.y = -hop * 9;
      p.sy = 1 + (hop - 0.5) * 0.14;
      p.sx = 2 - p.sy;
      p.rot = Math.sin(u * TAU) * 4;
      break;
    }
    case 'attack_melee':
    case 'attack_ranged': {
      const lunge = clip === 'attack_melee' ? 34 : 10;
      if (u < 0.4) {
        const k = ease('out', u / 0.4); // wind up: squash back
        p.x = -6 * k;
        p.sx = 1 + 0.18 * k;
        p.sy = 1 - 0.16 * k;
      } else if (u < 0.65) {
        const k = ease('back', (u - 0.4) / 0.25);
        p.x = -6 + (lunge + 6) * k;
        p.y = -10 * Math.sin(k * Math.PI);
        p.sx = 1.18 - 0.38 * k;
        p.sy = 0.84 + 0.38 * k;
      } else {
        const k = ease('inOut', (u - 0.65) / 0.35);
        p.x = lunge * (1 - k);
        p.sx = 0.8 + 0.2 * k;
        p.sy = 1.22 - 0.22 * k;
      }
      p.lookX = 1;
      break;
    }
    case 'cast': {
      const k = Math.sin(Math.min(1, u / 0.6) * Math.PI);
      p.sy = 1 + 0.22 * k;
      p.sx = 1 - 0.12 * k;
      p.y = -4 * k;
      p.eyesClosed = u > 0.2 && u < 0.55;
      break;
    }
    case 'hit': {
      const k = 1 - ease('out', u);
      p.x = -10 * k;
      p.sx = 1 - 0.18 * k;
      p.sy = 1 + 0.12 * k;
      p.rot = -10 * k;
      p.eyesClosed = u < 0.7;
      break;
    }
    case 'victory': {
      const hop = Math.abs(Math.sin(u * Math.PI * 3)) * (1 - u * 0.4);
      p.y = -hop * 18;
      p.sy = 1 + hop * 0.15;
      p.sx = 1 - hop * 0.1;
      p.eyesClosed = true;
      break;
    }
    case 'defeat': {
      const k = ease('in', u);
      p.sy = 1 - 0.62 * k;
      p.sx = 1 + 0.45 * k;
      p.rot = 0;
      p.eyesClosed = u > 0.15;
      break;
    }
  }
  return p;
}

export interface BlobViewOptions {
  misprint?: boolean;
  seed?: string;
}

export class BlobView implements Actor {
  readonly view = new Container();
  private readonly body = new Container();
  private readonly bodySprite: Sprite;
  private readonly bodyBaked: Baked;
  private readonly eyes: [Sprite, Sprite];
  private readonly openEye: Baked;
  private readonly closedEye: Baked;
  private readonly happyEye: Baked;
  private readonly drips: { sprite: Sprite; x: number; phase: number }[] = [];
  private readonly dripBaked: Baked;
  private readonly listeners = new Set<(e: ActorEvent, clip: string) => void>();
  private readonly jitter: () => number;
  private readonly flashFilter = new ColorMatrixFilter();
  private current = 'idle';
  private elapsed = 0;
  private then: string | null = null;
  private ended = false;
  private speed = 1;
  private blinkIn = 2;
  private blinkLeft = 0;
  private flashLeft = 0;
  private time = 0;
  private expressionClosed = false;

  constructor(
    readonly def: BlobRig,
    private readonly baker: RigBaker,
    private readonly opts: BlobViewOptions = {},
  ) {
    this.jitter = makeJitter(opts.seed ?? def.id);
    this.elapsed = this.jitter() * 1.6;
    this.blinkIn = 1 + this.jitter() * 3;
    const bake = (key: string, shapes: Parameters<RigBaker['bake']>[1]) =>
      baker.bake(`${def.id}:${key}`, shapes, def.palette, { misprint: opts.misprint });
    this.bodyBaked = bake('body', blobBodyShapes(def));
    this.openEye = bake('eye', blobEyeShapes(def));
    this.closedEye = bake('eyeClosed', blobEyeShapes(def, 'closed'));
    this.happyEye = bake('eyeHappy', blobEyeShapes(def, 'happy'));
    this.dripBaked = bake('drip', blobDripShapes(def));

    if (def.body.drips) {
      const R = def.body.radius;
      for (const x of [-R * 0.55, R * 0.25, R * 0.7]) {
        const s = new Sprite(this.dripBaked.texture);
        s.scale.set(1 / this.dripBaked.resolution);
        this.drips.push({ sprite: s, x, phase: this.jitter() * Math.PI * 2 });
        this.body.addChild(s);
      }
    }
    this.bodySprite = new Sprite(this.bodyBaked.texture);
    this.bodySprite.scale.set(1 / this.bodyBaked.resolution);
    this.bodySprite.position.set(this.bodyBaked.x, this.bodyBaked.y);
    this.body.addChild(this.bodySprite);
    this.eyes = [new Sprite(), new Sprite()];
    for (const e of this.eyes) this.body.addChild(e);
    this.view.addChild(this.body);
    this.update(0);
  }

  get clip(): string {
    return this.current;
  }

  on(listener: (event: ActorEvent, clip: string) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(e: ActorEvent): void {
    if (e === 'flash') this.flash();
    for (const l of this.listeners) l(e, this.current);
  }

  play(name: string, opts: PlayOptions = {}): void {
    const c = CLIPS[name];
    if (!c) throw new Error(`blob ${this.def.id}: unknown clip "${name}"`);
    this.current = name;
    this.elapsed = 0;
    this.ended = false;
    this.speed = opts.speed ?? 1;
    this.then =
      opts.then !== undefined ? opts.then : c.loop || HOLD_CLIPS.has(name) ? null : 'idle';
  }

  /** Blobs only distinguish "eyes shut" expressions (happy/laugh/hurt). */
  setExpression(expression: string): void {
    this.expressionClosed = ['happy', 'laugh', 'proud'].includes(expression);
  }

  setFacing(dir: 1 | -1): void {
    this.body.scale.x = dir;
  }

  flash(): void {
    this.flashLeft = 0.14;
  }

  update(dt: number): void {
    this.time += dt;
    const c = CLIPS[this.current]!;
    const before = this.elapsed;
    this.elapsed += dt * this.speed;
    for (const e of eventsBetween(c, before, this.elapsed)) this.emit(e);
    if (!c.loop) {
      if (!this.ended && this.elapsed >= c.duration) {
        this.ended = true;
        this.emit('end');
        if (this.then) this.play(this.then);
      }
    }
    const clip = CLIPS[this.current]!;
    const t = clip.loop ? this.elapsed % clip.duration : Math.min(this.elapsed, clip.duration);
    const p = pose(this.current, t, clip.duration);

    // Body: scale about the feet.
    const s = this.bodySprite;
    const k = 1 / this.bodyBaked.resolution;
    s.scale.set(k * p.sx, k * p.sy);
    s.position.set(p.x + this.bodyBaked.x * p.sx, p.y + this.bodyBaked.y * p.sy);
    s.rotation = 0;
    this.body.rotation = (p.rot * Math.PI) / 180;

    // Eyes ride the body.
    if (this.blinkLeft > 0) this.blinkLeft -= dt;
    else if ((this.blinkIn -= dt) <= 0) {
      this.blinkLeft = 0.12;
      this.blinkIn = 2 + this.jitter() * 3;
    }
    const happy = this.expressionClosed || this.current === 'victory';
    const eb = happy
      ? this.happyEye
      : p.eyesClosed || this.blinkLeft > 0
        ? this.closedEye
        : this.openEye;
    const { spacing, y } = this.def.eyes;
    const cy = -this.def.body.radius * this.def.body.stretch + y;
    const dx = 4 + p.lookX * 2; // eyes sit forward (3/4 view)
    this.eyes.forEach((e, i) => {
      const ex = dx + (i === 0 ? -spacing / 2 : spacing / 2);
      e.texture = eb.texture;
      e.scale.set(k * p.sx, k * p.sy);
      e.position.set(p.x + (ex + eb.x) * p.sx, p.y + (cy + eb.y) * p.sy);
    });

    // Drips stretch and snap back on their own slow loop.
    for (const d of this.drips) {
      const ph = (this.time * 0.6 + d.phase) % (Math.PI * 2);
      const stretch = 0.6 + Math.max(0, Math.sin(ph)) * 0.8;
      const kd = 1 / this.dripBaked.resolution;
      d.sprite.scale.set(kd * p.sx, kd * stretch);
      d.sprite.position.set(p.x + (d.x + this.dripBaked.x) * p.sx, p.y - 3 + this.dripBaked.y);
      d.sprite.visible = this.current !== 'walk' && this.current !== 'victory';
    }

    if (this.flashLeft > 0) {
      this.flashLeft -= dt;
      const f = Math.max(0, this.flashLeft / 0.14) * 0.9;
      this.flashFilter.matrix = [1, 0, 0, 0, f, 0, 1, 0, 0, f, 0, 0, 1, 0, f, 0, 0, 0, 1, 0];
      this.body.filters = f > 0 ? [this.flashFilter] : [];
    }
  }

  destroy(): void {
    this.listeners.clear();
    this.view.destroy({ children: true });
  }
}
