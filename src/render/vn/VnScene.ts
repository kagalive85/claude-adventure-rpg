import { effect } from '@preact/signals-core';
import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import type { AudioEngine } from '../../audio/engine';
import { isSfxName } from '../../audio/names';
import { Rng } from '../../core/rng';
import type { PortraitState, SceneSession, StageEvent } from '../../core/sceneSession';
import type { CharacterDef } from '../../data/storySchemas';
import type { Pos, Weather } from '../../narrative/tags';
import { BackgroundView } from '../bg/BackgroundView';
import { background } from '../bg/library';
import { Scene } from '../pixi/scene';
import type { Actor } from '../rig/actor';
import { RigBaker } from '../rig/baker';
import { createActor } from '../rig/factory';
import { art } from '../rig/library';
import { glowTexture } from '../textures/generated';

/**
 * The visual-novel stage (narrative_systems_spec.md §4): a background, up to three bust-scale
 * portraits (speaker lit, others dimmed and lowered), weather, shake and flash. Reads the scene
 * session's signals; the dialogue box and choices are Preact (ui/screens/SceneScreen.tsx).
 */
interface PortraitView {
  id: string;
  actor: Actor;
  root: Container;
  blob: boolean;
  pos: Pos;
  x: number;
  alpha: number;
  leaving: boolean;
  dim: number;
  lift: number;
  hop: number;
}

interface Particle {
  node: Sprite | Text;
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  life: number;
  max: number;
}

const POS_X: Record<Pos, number> = { L: 0.2, C: 0.5, R: 0.8 };
const FLASH_COLORS = { white: 0xfbfaf7, ink: 0x1c1830, gold: 0xd9a441 } as const;

export class VnScene extends Scene {
  private readonly bgLayer = new Container();
  private readonly stage = new Container();
  private readonly weatherLayer = new Container();
  private readonly vignette = new Sprite(vignetteTexture());
  private readonly flashRect = new Graphics();
  // Busts are drawn ~5–8× battle scale, so bake at a matching resolution to stay crisp.
  private readonly baker = new RigBaker(
    Math.min(12, Math.min(globalThis.devicePixelRatio || 1, 2) * 7),
  );
  private bgs: { view: BackgroundView; alpha: number }[] = [];
  private readonly portraits = new Map<string, PortraitView>();
  private particles: Particle[] = [];
  private weather: Weather = 'none';
  private speaker: string | null = null;
  private shakeLeft = 0;
  private shakeAmp = 0;
  private flashLeft = 0;
  private flashPeak = 0;
  private time = 0;
  private readonly rng = new Rng('vn');
  private disposers: (() => void)[] = [];

  constructor(
    readonly session: SceneSession,
    private readonly characters: ReadonlyMap<string, CharacterDef>,
    private readonly audio?: AudioEngine,
  ) {
    super();
  }

  build(): void {
    this.stage.sortableChildren = true;
    this.vignette.alpha = 0.55;
    this.root.addChild(this.bgLayer, this.stage, this.weatherLayer, this.vignette, this.flashRect);
    this.disposers.push(
      effect(() => this.setBackground(this.session.bg.value)),
      effect(() => this.syncPortraits(this.session.portraits.value)),
      effect(() => this.setSpeaker(this.session.speaker.value)),
      effect(() => this.setWeather(this.session.weather.value)),
      this.session.on((e) => this.onStageEvent(e)),
    );
  }

  layout(): void {
    const { width: w, height: h } = this.ctx;
    for (const b of this.bgs) b.view.resize(w, h);
    this.vignette.width = w;
    this.vignette.height = h;
    this.flashRect.clear().rect(0, 0, w, h).fill(0xffffff);
    for (const p of this.portraits.values()) this.placePortrait(p, true);
  }

  // ------------------------------------------------------------------ background

  private setBackground(id: string | null): void {
    if (!id) return;
    const view = new BackgroundView(background(id));
    view.resize(this.ctx.width, this.ctx.height);
    const first = this.bgs.length === 0;
    view.alpha = first || this.ctx.reduceMotion ? 1 : 0;
    this.bgLayer.addChild(view);
    this.bgs.push({ view, alpha: view.alpha });
    if (first || this.ctx.reduceMotion) this.dropOldBackgrounds();
  }

  private dropOldBackgrounds(): void {
    while (this.bgs.length > 1) this.bgs.shift()!.view.destroy({ children: true });
  }

  // ------------------------------------------------------------------ portraits

  private get unit(): number {
    return this.ctx.height * 0.0058;
  }

  private syncPortraits(list: readonly PortraitState[]): void {
    const keep = new Set(list.map((p) => p.id));
    for (const v of this.portraits.values()) if (!keep.has(v.id)) v.leaving = true;
    for (const p of list) {
      let v = this.portraits.get(p.id);
      if (!v || v.leaving) {
        if (v) this.removePortrait(v);
        v = this.makePortrait(p);
      }
      if (v.pos !== p.pos) v.pos = p.pos;
      v.actor.setExpression(p.expr);
    }
    this.updateFacing();
  }

  private makePortrait(p: PortraitState): PortraitView {
    const ch = this.characters.get(p.id);
    const lib = art();
    const rigId = ch && lib.rigs.has(ch.rig) ? ch.rig : 'smudge';
    const actor = createActor(rigId, lib, this.baker, { seed: `vn-${p.id}` });
    actor.play('idle');
    const root = new Container();
    root.addChild(actor.view);
    this.stage.addChild(root);
    const blob = lib.rigs.get(rigId)?.kind === 'blob';
    const from = p.pos === 'L' ? -0.06 : p.pos === 'R' ? 0.06 : 0;
    const v: PortraitView = {
      id: p.id,
      actor,
      root,
      blob,
      pos: p.pos,
      x: (POS_X[p.pos] + from) * this.ctx.width,
      alpha: 0,
      leaving: false,
      dim: 1,
      lift: 0,
      hop: 0,
    };
    this.portraits.set(p.id, v);
    this.placePortrait(v, false);
    return v;
  }

  private placePortrait(v: PortraitView, snap: boolean): void {
    const { width: w, height: h } = this.ctx;
    const s = this.unit * (v.blob ? 1.6 : 1);
    v.actor.view.scale.set(s);
    if (snap) v.x = POS_X[v.pos] * w;
    v.root.y = (v.blob ? h * 0.7 : h * 1.06) + v.lift;
    v.root.x = v.x;
    v.root.zIndex = v.pos === 'C' ? 2 : 1;
  }

  private removePortrait(v: PortraitView): void {
    v.actor.destroy();
    v.root.destroy({ children: true });
    this.portraits.delete(v.id);
  }

  private setSpeaker(id: string | null): void {
    if (id && id !== this.speaker) {
      const v = this.portraits.get(id);
      if (v && !this.ctx.reduceMotion) v.hop = 1;
    }
    this.speaker = id;
    this.updateFacing();
  }

  /** Side portraits face inward; the centre one faces whoever is talking. */
  private updateFacing(): void {
    const spk = this.speaker ? this.portraits.get(this.speaker) : undefined;
    for (const v of this.portraits.values()) {
      const dir: 1 | -1 =
        v.pos === 'L' ? 1 : v.pos === 'R' ? -1 : spk && spk !== v && spk.pos === 'L' ? -1 : 1;
      v.actor.setFacing(dir);
    }
  }

  // ------------------------------------------------------------------ weather

  private setWeather(w: Weather): void {
    if (w === this.weather) return;
    this.weather = w;
    for (const p of this.particles) p.node.destroy();
    this.particles = [];
  }

  private spawnParticle(): void {
    const { width: w, height: h } = this.ctx;
    const r = this.rng;
    const kind = this.weather;
    let node: Sprite | Text;
    let p: Omit<Particle, 'node'>;
    if (kind === 'letters') {
      const t = new Text({
        text: r.pick([...'abcdefghijklmnopqrstuvwxyzQHAEOR']),
        style: {
          fontFamily: 'Cormorant Garamond, Georgia, serif',
          fontSize: 14 + r.int(0, 16),
          fill: 0x6d6385,
        },
      });
      t.anchor.set(0.5);
      node = t;
      p = {
        x: r.range(0, w),
        y: r.range(h * 0.3, h * 1.05),
        vx: r.range(-12, 12),
        vy: r.range(-40, -18),
        spin: r.range(-1.5, 1.5),
        life: 0,
        max: r.range(3, 6),
      };
    } else {
      const s = new Sprite(glowTexture(64));
      s.anchor.set(0.5);
      node = s;
      const fog = kind === 'fog';
      const size = fog
        ? r.range(h * 0.25, h * 0.5)
        : kind === 'pages'
          ? r.range(8, 14)
          : r.range(3, 7);
      s.width = s.height = size;
      s.tint =
        kind === 'embers' ? 0xf0a050 : kind === 'dust' ? 0xf6d38a : fog ? 0xf3efe8 : 0xfbfaf7;
      p = fog
        ? {
            x: r.range(-0.2 * w, w),
            y: r.range(h * 0.3, h * 0.9),
            vx: r.range(6, 16),
            vy: 0,
            spin: 0,
            life: 0,
            max: r.range(10, 16),
          }
        : kind === 'dust' || kind === 'embers'
          ? {
              x: r.range(0, w),
              y: r.range(h * 0.2, h),
              vx: r.range(-6, 6),
              vy: r.range(-14, -4),
              spin: 0,
              life: 0,
              max: r.range(4, 8),
            }
          : {
              x: r.range(0, w),
              y: -10,
              vx: r.range(-20, 20),
              vy: kind === 'rain' ? 420 : r.range(30, 60),
              spin: r.range(-2, 2),
              life: 0,
              max: 6,
            };
    }
    node.alpha = 0;
    this.weatherLayer.addChild(node);
    this.particles.push({ node, ...p });
  }

  private updateWeather(dt: number): void {
    const target: Record<Weather, number> = {
      none: 0,
      fog: 6,
      dust: 36,
      letters: 34,
      pages: 18,
      embers: 30,
      rain: 60,
      snow: 50,
    };
    const want = this.ctx.reduceMotion
      ? Math.floor(target[this.weather] / 3)
      : target[this.weather];
    if (this.particles.length < want && this.rng.chance(dt * 12)) this.spawnParticle();
    const fogMax = this.weather === 'fog' ? 0.22 : 0.75;
    this.particles = this.particles.filter((p) => {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const u = p.life / p.max;
      p.node.position.set(p.x, p.y);
      p.node.rotation += p.spin * dt;
      p.node.alpha = Math.sin(Math.min(1, u) * Math.PI) * fogMax;
      if (u >= 1) {
        p.node.destroy();
        return false;
      }
      return true;
    });
  }

  // ------------------------------------------------------------------ events

  private onStageEvent(e: StageEvent): void {
    const calm = this.ctx.reduceMotion;
    if (e.t === 'shake') {
      this.shakeAmp = (e.strength === 'heavy' ? 14 : 6) * (calm ? 0.3 : 1);
      this.shakeLeft = 0.4;
    } else if (e.t === 'flash') {
      this.flashRect.tint = FLASH_COLORS[e.color];
      this.flashPeak = calm ? 0.35 : 0.9;
      this.flashLeft = 0.7;
    } else if (e.t === 'sfx' && this.audio && isSfxName(e.id)) this.audio.play(e.id);
  }

  update(dt: number): void {
    this.time += dt;
    this.session.update(dt);
    const { width: w } = this.ctx;

    // Background crossfade.
    const top = this.bgs[this.bgs.length - 1];
    if (top && top.alpha < 1) {
      top.alpha = Math.min(1, top.alpha + dt / 0.9);
      top.view.alpha = top.alpha;
      if (top.alpha >= 1) this.dropOldBackgrounds();
    }
    for (const b of this.bgs) b.view.update(dt);

    // Portraits: slide, fade, light the speaker.
    const narration = this.speaker === null;
    for (const v of [...this.portraits.values()]) {
      const tx = POS_X[v.pos] * w;
      v.x += (tx - v.x) * Math.min(1, dt * 8);
      v.alpha += ((v.leaving ? 0 : 1) - v.alpha) * Math.min(1, dt * 7);
      if (v.leaving && v.alpha < 0.02) {
        this.removePortrait(v);
        continue;
      }
      const speaking = v.id === this.speaker;
      const dimTarget = speaking ? 1 : narration ? 0.85 : 0.7;
      v.dim += (dimTarget - v.dim) * Math.min(1, dt * 8);
      const liftTarget = speaking || narration ? 0 : this.ctx.height * 0.015;
      v.lift += (liftTarget - v.lift) * Math.min(1, dt * 8);
      v.hop = Math.max(0, v.hop - dt * 4);
      const c = Math.round(v.dim * 255);
      v.root.tint = (c << 16) | (c << 8) | c;
      v.root.alpha = v.alpha;
      this.placePortrait(v, false);
      v.root.y -= Math.sin(v.hop * Math.PI) * this.ctx.height * 0.012;
      v.actor.update(dt);
    }

    this.updateWeather(dt);

    // Shake and flash.
    if (this.shakeLeft > 0) {
      this.shakeLeft -= dt;
      const k = Math.max(0, this.shakeLeft / 0.4) * this.shakeAmp;
      this.root.position.set((this.rng.next() - 0.5) * 2 * k, (this.rng.next() - 0.5) * 2 * k);
    } else this.root.position.set(0, 0);
    if (this.flashLeft > 0) this.flashLeft = Math.max(0, this.flashLeft - dt);
    this.flashRect.alpha = (this.flashLeft / 0.7) * this.flashPeak;
    this.flashRect.visible = this.flashRect.alpha > 0.005;
  }

  override destroy(): void {
    for (const d of this.disposers) d();
    this.disposers = [];
    for (const v of [...this.portraits.values()]) this.removePortrait(v);
    super.destroy();
  }
}

let vignetteTex: Texture | undefined;
/** Soft dark edges for VN scenes (art_direction_spec.md §5). */
function vignetteTexture(): Texture {
  if (vignetteTex) return vignetteTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 288;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(256, 150, 90, 256, 144, 320);
  g.addColorStop(0, 'rgba(28,24,48,0)');
  g.addColorStop(1, 'rgba(28,24,48,0.75)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 288);
  vignetteTex = Texture.from(c);
  return vignetteTex;
}
