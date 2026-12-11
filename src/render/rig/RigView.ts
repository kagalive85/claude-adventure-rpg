import { ColorMatrixFilter, Container, Matrix, Sprite } from 'pixi.js';
import { HOLD_CLIPS, makeJitter, type Actor, type ActorEvent, type PlayOptions } from './actor';
import { REST_POSE, eventsBetween, mixPose, sampleClip, type Pose } from './anim';
import type { Baked, RigBaker } from './baker';
import type { ArtLibrary } from './library';
import type { Clip, FaceLibrary, HumanoidRig, PartDef, Shape } from './schema';
import { IDENTITY, localMatrix, multiply, topoOrder, type Mat } from './transform';

/**
 * A humanoid chibi rig (art_direction_spec.md §3): parts baked once to textures, drawn flat in z
 * order, posed each frame by composing the part hierarchy manually. Faces are swappable sprite
 * sets on the head; springs add secondary motion to plumes, slings and hair.
 */
interface PartState {
  def: PartDef;
  parentIdx: number;
  sprite: Sprite;
  baked: Baked;
  world: Mat;
  spring?: { angle: number; vel: number };
}

interface FaceSprites {
  container: Container;
  eyeL: Sprite;
  eyeR: Sprite;
  browL: Sprite;
  browR: Sprite;
  mouth: Sprite;
  extras: Sprite[];
}

export interface RigViewOptions {
  misprint?: boolean;
  /** Seed for blink timing / idle phase. */
  seed?: string;
}

const BLINKLESS = new Set(['closed', 'happy', 'squeeze']);
const tmpMatrix = new Matrix();

function setSpriteMatrix(sprite: Sprite, m: Mat, baked: Baked): void {
  // sprite = m · translate(baked.x, baked.y) · scale(1/res)
  const k = 1 / baked.resolution;
  tmpMatrix.set(
    m[0] * k,
    m[1] * k,
    m[2] * k,
    m[3] * k,
    m[0] * baked.x + m[2] * baked.y + m[4],
    m[1] * baked.x + m[3] * baked.y + m[5],
  );
  sprite.setFromMatrix(tmpMatrix);
}

export class RigView implements Actor {
  readonly view = new Container();
  /** Facing flip lives here so `view` keeps a clean position. */
  private readonly body = new Container();
  private readonly parts: PartState[] = [];
  private readonly partIndex = new Map<string, number>();
  private readonly face: FaceSprites;
  private readonly faceLib: FaceLibrary;
  private readonly clips: ReadonlyMap<string, Clip>;
  private readonly palette: Record<string, string>;
  private readonly listeners = new Set<(e: ActorEvent, clip: string) => void>();
  private readonly jitter: () => number;
  private readonly flashFilter = new ColorMatrixFilter();

  private current = 'idle';
  private elapsed = 0;
  private speed = 1;
  private then: string | null = null;
  private ended = false;
  private prev: { clip: Clip; elapsed: number } | undefined;
  private fade = 0;
  private fadeDur = 0;

  private expression = 'neutral';
  private eyeVariant = 'open';
  private blinkIn: number;
  private blinkLeft = 0;

  private flashLeft = 0;
  private lastRootX = 0;
  private rootVel = 0;

  constructor(
    readonly def: HumanoidRig,
    lib: ArtLibrary,
    private readonly baker: RigBaker,
    private readonly opts: RigViewOptions = {},
  ) {
    const faceLib = lib.faces.get(def.faceLibrary);
    const clipLib = lib.clips.get(def.clipLibrary);
    if (!faceLib || !clipLib) throw new Error(`rig ${def.id}: missing face/clip library`);
    this.faceLib = faceLib;
    this.clips = new Map(Object.entries(clipLib.clips));
    this.palette = { ...faceLib.palette, ...def.palette };
    this.jitter = makeJitter(opts.seed ?? def.id);
    this.blinkIn = 1 + this.jitter() * 3;
    this.elapsed = this.jitter() * 2; // desync idle loops

    const ordered = topoOrder(def.parts);
    ordered.forEach((p, i) => this.partIndex.set(p.id, i));
    for (const p of ordered) {
      const baked = this.bake(`${def.id}:part:${p.id}`, p.shapes);
      const sprite = new Sprite(baked.texture);
      sprite.zIndex = p.z;
      this.parts.push({
        def: p,
        parentIdx: p.parent ? this.partIndex.get(p.parent)! : -1,
        sprite,
        baked,
        world: IDENTITY,
        spring: p.spring ? { angle: 0, vel: 0 } : undefined,
      });
      this.body.addChild(sprite);
    }

    const fc = new Container();
    fc.zIndex = def.face.z;
    const mk = () => fc.addChild(new Sprite());
    this.face = {
      container: fc,
      eyeL: mk(),
      eyeR: mk(),
      browL: mk(),
      browR: mk(),
      mouth: mk(),
      extras: [],
    };
    this.body.addChild(fc);
    this.body.sortableChildren = true;
    this.view.addChild(this.body);
    this.setExpression('neutral');
    this.update(0);
  }

  get clip(): string {
    return this.current;
  }

  private bake(key: string, shapes: readonly Shape[], mirror = false): Baked {
    return this.baker.bake(key, shapes, this.palette, { misprint: this.opts.misprint, mirror });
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
    const clip = this.clips.get(name);
    if (!clip) throw new Error(`rig ${this.def.id}: unknown clip "${name}"`);
    const old = this.clips.get(this.current);
    if (old) this.prev = { clip: old, elapsed: this.elapsed };
    this.fadeDur = this.fade = opts.fade ?? 0.12;
    this.current = name;
    this.elapsed = 0;
    this.ended = false;
    this.speed = opts.speed ?? 1;
    this.then =
      opts.then !== undefined ? opts.then : clip.loop || HOLD_CLIPS.has(name) ? null : 'idle';
  }

  setFacing(dir: 1 | -1): void {
    this.body.scale.x = dir;
  }

  flash(): void {
    this.flashLeft = 0.14;
  }

  setExpression(expression: string): void {
    const ex = this.faceLib.expressions[expression];
    if (!ex) throw new Error(`face ${this.faceLib.id}: unknown expression "${expression}"`);
    this.expression = expression;
    this.eyeVariant = ex.eyes;
    this.applyEyes(ex.eyes);
    const { face } = this.def;
    const brow = this.faceLib.brows[ex.brows]!;
    this.place(
      this.face.browR,
      this.bake(`${this.def.id}:face:brow:${ex.brows}`, brow.shapes),
      face.eyeSpacing / 2,
      face.browY,
    );
    this.place(
      this.face.browL,
      this.bake(`${this.def.id}:face:brow:${ex.brows}`, brow.shapes, brow.mirror),
      -face.eyeSpacing / 2,
      face.browY,
    );
    const mouth = this.faceLib.mouths[ex.mouth]!;
    this.place(
      this.face.mouth,
      this.bake(`${this.def.id}:face:mouth:${ex.mouth}`, mouth.shapes),
      0,
      face.mouthY,
    );

    for (const s of this.face.extras) s.destroy();
    this.face.extras = [];
    for (const name of [...face.alwaysExtras, ...ex.extras]) {
      const extra = this.faceLib.extras[name]!;
      const s = new Sprite();
      this.face.container.addChild(s);
      this.place(s, this.bake(`${this.def.id}:face:extra:${name}`, extra.shapes), 0, 0);
      this.face.extras.push(s);
    }
  }

  get currentExpression(): string {
    return this.expression;
  }

  private applyEyes(variant: string): void {
    const { face } = this.def;
    const eye = this.faceLib.eyes[variant]!;
    this.place(
      this.face.eyeR,
      this.bake(`${this.def.id}:face:eye:${variant}`, eye.shapes),
      face.eyeSpacing / 2,
      face.eyeY,
    );
    this.place(
      this.face.eyeL,
      this.bake(`${this.def.id}:face:eye:${variant}`, eye.shapes, eye.mirror),
      -face.eyeSpacing / 2,
      face.eyeY,
    );
  }

  /** Position a face sprite in face space (face container carries head transform + scale). */
  private place(s: Sprite, b: Baked, x: number, y: number): void {
    s.texture = b.texture;
    s.scale.set(1 / b.resolution);
    s.position.set(x + b.x, y + b.y);
  }

  update(dt: number): void {
    const clip = this.clips.get(this.current)!;
    const before = this.elapsed;
    this.elapsed += dt * this.speed;
    for (const e of eventsBetween(clip, before, this.elapsed)) this.emit(e);
    if (!clip.loop && !this.ended && this.elapsed >= clip.duration) {
      this.ended = true;
      this.emit('end');
      if (this.then) this.play(this.then, { fade: 0.15 });
    }

    // Sample (with crossfade).
    const active = this.clips.get(this.current)!;
    const poses = sampleClip(active, this.elapsed);
    if (this.prev && this.fade > 0) {
      this.fade = Math.max(0, this.fade - dt);
      this.prev.elapsed += dt;
      const from = sampleClip(this.prev.clip, this.prev.elapsed);
      const w = 1 - this.fade / this.fadeDur;
      const keys = new Set([...poses.keys(), ...from.keys()]);
      for (const k of keys)
        poses.set(k, mixPose(from.get(k) ?? REST_POSE, poses.get(k) ?? REST_POSE, w));
      if (this.fade === 0) this.prev = undefined;
    }

    // Root.
    const root = poses.get('root') ?? REST_POSE;
    if (dt > 0) {
      const v = (root.x - this.lastRootX) / dt;
      this.rootVel += (v - this.rootVel) * Math.min(1, dt * 12);
    }
    this.lastRootX = root.x;
    const rootMat = localMatrix(root.x, root.y, root.rot, root.sx, root.sy);

    // Parts.
    for (const ps of this.parts) {
      const p = ps.def;
      const pose: Pose = poses.get(p.id) ?? REST_POSE;
      let rot = p.rot + pose.rot;
      if (ps.spring && p.spring) {
        const sp = ps.spring;
        const target = Math.max(
          -p.spring.limit,
          Math.min(p.spring.limit, -this.rootVel * p.spring.gain),
        );
        if (dt > 0) {
          const h = Math.min(dt, 1 / 30);
          sp.vel += (-p.spring.stiffness * (sp.angle - target) - p.spring.damping * sp.vel) * h;
          sp.angle = Math.max(
            -p.spring.limit * 1.5,
            Math.min(p.spring.limit * 1.5, sp.angle + sp.vel * h),
          );
        }
        rot += sp.angle;
      }
      const local = localMatrix(p.at[0] + pose.x, p.at[1] + pose.y, rot, pose.sx, pose.sy);
      ps.world = multiply(ps.parentIdx >= 0 ? this.parts[ps.parentIdx]!.world : rootMat, local);
      setSpriteMatrix(ps.sprite, ps.world, ps.baked);
    }

    // Face follows its head part.
    const { face } = this.def;
    const head = this.parts[this.partIndex.get(face.part)!]!;
    const fm = multiply(head.world, localMatrix(face.at[0], face.at[1], 0, face.scale, face.scale));
    tmpMatrix.set(fm[0], fm[1], fm[2], fm[3], fm[4], fm[5]);
    this.face.container.setFromMatrix(tmpMatrix);

    // Blink.
    if (!BLINKLESS.has(this.eyeVariant) && this.current !== 'defeat') {
      if (this.blinkLeft > 0) {
        this.blinkLeft -= dt;
        if (this.blinkLeft <= 0) this.applyEyes(this.eyeVariant);
      } else {
        this.blinkIn -= dt;
        if (this.blinkIn <= 0) {
          this.applyEyes('closed');
          this.blinkLeft = 0.11;
          this.blinkIn = 1.8 + this.jitter() * 3.2 + (this.jitter() < 0.15 ? -1.5 : 0); // occasional double blink
        }
      }
    }

    // Hit flash + shake.
    if (this.flashLeft > 0) {
      this.flashLeft -= dt;
      const k = Math.max(0, this.flashLeft / 0.14);
      this.flashFilter.matrix = [
        1,
        0,
        0,
        0,
        k * 0.75,
        0,
        1,
        0,
        0,
        k * 0.75,
        0,
        0,
        1,
        0,
        k * 0.75,
        0,
        0,
        0,
        1,
        0,
      ];
      this.body.filters = k > 0 ? [this.flashFilter] : [];
      this.body.x = k > 0 ? Math.sin(this.flashLeft * 140) * 3 * k : 0;
    }
  }

  destroy(): void {
    this.listeners.clear();
    this.view.destroy({ children: true }); // textures are owned by the baker cache
  }
}
