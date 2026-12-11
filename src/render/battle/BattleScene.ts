import { Container, Graphics, Text } from 'pixi.js';
import type { AudioEngine, SfxName } from '../../audio/engine';
import type { BattleSession } from '../../core/battleSession';
import type { BarkTable } from '../../data/storySchemas';
import { BarkDirector } from '../../narrative/barks';
import type { BattleEvent } from '../../sim/events';
import type { Unit } from '../../sim/types';
import { BackgroundView } from '../bg/BackgroundView';
import { background } from '../bg/library';
import { PALETTE } from '../palette';
import { Scene } from '../pixi/scene';
import type { Actor } from '../rig/actor';
import { RigBaker } from '../rig/baker';
import { createActor } from '../rig/factory';
import { art } from '../rig/library';
import { InkDissolve } from '../vfx/InkDissolve';
import { blotPalette, drawInkIcon, STATUS_STYLE } from './icons';

/**
 * BattleView (combat_spec.md §1, ui_ux_spec.md §5): plays the sim's event stream on the 3×2 grids.
 * Reads sim state, never writes it. All motion runs on battle time, so Pause and cut-ins freeze it.
 */
interface Tween {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  t: number;
  dur: number;
  then?: Tween;
  delay?: number;
}

interface UnitView {
  uid: number;
  unit: Unit;
  root: Container;
  actor: Actor;
  bars: Graphics;
  pips: Container;
  home: { x: number; y: number };
  tween?: Tween;
  barKey: string;
  pipKey: string;
  scale: number;
  dead: boolean;
  exprTimer: number;
}

interface FloatText {
  text: Text;
  vy: number;
  life: number;
  max: number;
}

const BAR_W = 46;

export class BattleScene extends Scene {
  private bg!: BackgroundView;
  private readonly field = new Container();
  private readonly marks = new Graphics();
  private readonly fxLayer = new Container();
  private readonly numbers = new Container();
  private readonly views = new Map<number, UnitView>();
  private readonly floats: FloatText[] = [];
  private readonly pool: Text[] = [];
  private readonly dissolves: InkDissolve[] = [];
  private telegraphs: {
    side: 'ally' | 'enemy';
    cells: [number, number][];
    left: number;
    total: number;
  }[] = [];
  private readonly baker = new RigBaker(Math.min(globalThis.devicePixelRatio || 1, 2) * 1.5);
  private unsubscribe: (() => void) | undefined;
  private lastSfx = new Map<SfxName, number>();
  private clock = 0;
  private ended = false;
  private readonly bubbleLayer = new Container();
  private readonly bubbles = new Map<number, { box: Container; text: string; age: number }>();
  private readonly barks: BarkDirector | undefined;

  constructor(
    readonly session: BattleSession,
    private readonly audio?: AudioEngine,
    barkTables?: ReadonlyMap<string, BarkTable>,
  ) {
    super();
    if (barkTables?.size) this.barks = new BarkDirector(barkTables, session.battle);
  }

  build(): void {
    this.bg = new BackgroundView(background(this.session.stage.background));
    this.field.sortableChildren = true;
    this.root.addChild(
      this.bg,
      this.marks,
      this.field,
      this.fxLayer,
      this.numbers,
      this.bubbleLayer,
    );
    this.unsubscribe = this.session.onEvents((events) => {
      this.handle(events);
      this.barks?.handle(events);
    });
  }

  // ------------------------------------------------------------------ layout

  private get unitScale(): number {
    return Math.max(0.7, Math.min(1.8, (this.ctx.height / 720) * 1.25));
  }

  /** Feet position for a grid cell. Lane 0 is the far (top) lane. */
  cellPos(side: 'ally' | 'enemy', lane: number, row: number): { x: number; y: number } {
    const { width: w, height: h } = this.ctx;
    const floor = this.bg ? this.bg.floorY : h * 0.72;
    const y = floor + (lane - 1) * h * 0.075;
    const front = w * 0.4,
      back = w * 0.24;
    let x = (row === 0 ? front : back) - (lane - 1) * w * 0.018;
    if (side === 'enemy') x = w - x;
    return { x, y };
  }

  layout(): void {
    const { width: w, height: h } = this.ctx;
    this.bg.resize(w, h);
    for (const v of this.views.values()) {
      v.home = this.cellPos(v.unit.side, v.unit.lane, v.unit.row);
      v.scale = this.unitScale * (1 + (v.unit.lane - 1) * 0.06) * v.unit.scale;
      v.actor.view.scale.set(v.scale);
      if (!v.tween) v.root.position.set(v.home.x, v.home.y);
      v.barKey = '';
    }
  }

  // ------------------------------------------------------------------ units

  private spawn(u: Unit, enterFrom: 'left' | 'right'): void {
    if (this.views.has(u.uid)) return;
    const lib = art();
    const opts =
      u.kind === 'enemy' && u.rig === 'blot'
        ? { seed: `u${u.uid}`, palette: blotPalette(u.element), variant: u.element }
        : { seed: `u${u.uid}` };
    const actor = createActor(lib.rigs.has(u.rig) ? u.rig : 'blot', lib, this.baker, opts);
    actor.setFacing(u.side === 'ally' ? 1 : -1);
    const root = new Container();
    const bars = new Graphics();
    const pips = new Container();
    root.addChild(actor.view, bars, pips);
    this.field.addChild(root);
    const home = this.cellPos(u.side, u.lane, u.row);
    const scale = this.unitScale * (1 + (u.lane - 1) * 0.06) * u.scale;
    actor.view.scale.set(scale);
    root.zIndex = u.lane * 10 + (u.row === 0 ? 1 : 0);
    const startX = enterFrom === 'left' ? -120 : this.ctx.width + 120;
    root.position.set(startX, home.y);
    const v: UnitView = {
      uid: u.uid,
      unit: u,
      root,
      actor,
      bars,
      pips,
      home,
      barKey: '',
      pipKey: '',
      scale,
      dead: false,
      exprTimer: 0,
    };
    v.tween = { fromX: startX, fromY: home.y, toX: home.x, toY: home.y, t: 0, dur: 0.9 };
    actor.play('walk');
    this.views.set(u.uid, v);
  }

  private headY(v: UnitView): number {
    const def = art().rigs.get(v.unit.rig);
    return -(def?.height ?? 60) * v.scale - 14;
  }

  private drawBars(v: UnitView): void {
    const b = this.session.battle;
    const u = v.unit;
    const shield = b.shieldTotal(u);
    const key = `${u.hp}|${u.maxHp}|${shield}|${v.dead}|${this.ctx.height}`;
    if (key === v.barKey) return;
    v.barKey = key;
    const g = v.bars.clear();
    if (v.dead) return;
    const y = this.headY(v);
    const w = BAR_W * (u.tier === 'boss' ? 1.6 : 1);
    const x = -w / 2;
    const pct = u.hp / u.maxHp;
    g.roundRect(x - 1.5, y - 1.5, w + 3, 9, 3).fill({ color: PALETTE.ink.outline, alpha: 0.85 });
    g.roundRect(x, y, w, 6, 2).fill({ color: 0x3a3048 });
    g.roundRect(x, y, Math.max(0, w * pct), 6, 2).fill({
      color: u.side === 'ally' ? 0x7cc46a : 0xd8574a,
    });
    if (shield > 0)
      g.roundRect(x, y - 3, Math.min(w, (w * shield) / u.maxHp), 3, 1).fill({ color: 0xcfe6f5 });
    drawInkIcon(g, u.element, x - 9, y + 3, 5.5);
  }

  private drawPips(v: UnitView): void {
    const u = v.unit;
    const key = v.dead ? '' : u.statuses.map((s) => `${s.id}${s.stacks}`).join(',');
    if (key === v.pipKey) return;
    v.pipKey = key;
    for (const c of v.pips.removeChildren()) c.destroy();
    if (v.dead) return;
    const y = this.headY(v) - 12;
    const shown = u.statuses.slice(0, 6);
    shown.forEach((s, i) => {
      const st = STATUS_STYLE[s.id] ?? { color: 0x888888, glyph: '?' };
      const x = (i - (shown.length - 1) / 2) * 13;
      const g = new Graphics()
        .circle(x, y, 6)
        .fill({ color: st.color })
        .stroke({ color: PALETTE.ink.outline, width: 1.2 });
      const t = new Text({
        text: s.stacks > 1 ? `${st.glyph}${s.stacks}` : st.glyph,
        style: {
          fontFamily: 'Alegreya, Georgia, serif',
          fontSize: 8,
          fill: s.id === 'stun' || s.id === 'blank' ? 0x2b2238 : 0xffffff,
          fontWeight: '700',
        },
      });
      t.anchor.set(0.5);
      t.position.set(x, y);
      v.pips.addChild(g, t);
    });
  }

  // ------------------------------------------------------------------ events

  private sfx(name: SfxName, gap = 0.06): void {
    const last = this.lastSfx.get(name) ?? -1;
    if (this.clock - last < gap) return;
    this.lastSfx.set(name, this.clock);
    this.audio?.play(name);
  }

  private handle(events: readonly BattleEvent[]): void {
    const b = this.session.battle;
    for (const e of events) {
      switch (e.t) {
        case 'start':
          for (const uid of e.allies) this.spawn(b.unit(uid)!, 'left');
          break;
        case 'wave':
          for (const uid of e.enemies) this.spawn(b.unit(uid)!, 'right');
          break;
        case 'act':
          this.onAct(e);
          break;
        case 'dmg': {
          const v = this.views.get(e.tgt);
          if (!v) break;
          if (e.amount > 0 || e.absorbed > 0) {
            v.actor.flash();
            if (
              !v.dead &&
              (v.actor.clip === 'idle' || v.actor.clip === 'walk') &&
              !v.tween &&
              !e.dot
            )
              v.actor.play('hit');
            if (!e.dot && v.unit.kind === 'hero' && !v.dead) {
              v.actor.setExpression('hurt');
              v.exprTimer = 0.5;
            }
          }
          const color = e.dot
            ? 0xf6a26b
            : e.crit
              ? 0xffd166
              : v.unit.side === 'ally'
                ? 0xff8a7a
                : 0xfbfaf7;
          const size = e.crit ? 30 : e.dot ? 16 : 22;
          if (e.amount > 0) this.float(v, `${e.amount}${e.crit ? '!' : ''}`, color, size, e.adv);
          if (e.absorbed > 0) this.float(v, `(${e.absorbed})`, 0xcfe6f5, 15, 0, 14);
          if (!e.dot) this.sfx(e.crit ? 'crit' : 'hit');
          break;
        }
        case 'heal': {
          const v = this.views.get(e.tgt);
          if (v) this.float(v, `+${e.amount}`, 0x9be38a, e.regen ? 15 : 20);
          this.sfx('heal', 0.25);
          break;
        }
        case 'shield': {
          const v = this.views.get(e.tgt);
          if (v) this.float(v, `◈${e.amount}`, 0xcfe6f5, 17);
          break;
        }
        case 'status': {
          const v = this.views.get(e.tgt);
          if (
            v &&
            e.on &&
            (e.status === 'stun' ||
              e.status === 'silence' ||
              e.status === 'marked' ||
              e.status === 'taunt')
          )
            this.float(
              v,
              `${e.status[0]!.toUpperCase()}${e.status.slice(1)}!`,
              STATUS_STYLE[e.status]?.color ?? 0xffffff,
              15,
              0,
              -20,
            );
          break;
        }
        case 'resist': {
          const v = this.views.get(e.tgt);
          if (v)
            this.float(
              v,
              e.reason === 'ward'
                ? 'Warded'
                : e.reason === 'immune'
                  ? 'Immune'
                  : e.reason === 'blank'
                    ? 'Blank'
                    : 'Resist',
              0xb9b4aa,
              14,
              0,
              -20,
            );
          break;
        }
        case 'death':
          this.onDeath(e.uid);
          break;
        case 'absorb': {
          const boss = this.views.get(e.src);
          const victim = this.views.get(e.tgt);
          if (boss && victim) {
            victim.tween = {
              fromX: victim.root.x,
              fromY: victim.root.y,
              toX: boss.root.x,
              toY: boss.root.y - 10,
              t: 0,
              dur: 0.35,
            };
            boss.scale = this.unitScale * boss.unit.scale;
            boss.actor.view.scale.set(boss.scale);
            boss.barKey = '';
            this.float(boss, `+${e.heal}`, 0x9be38a, 24);
          }
          break;
        }
        case 'telegraph':
          this.telegraphs.push({
            side: e.side,
            cells: e.cells,
            left: e.ticks / b.tps,
            total: e.ticks / b.tps,
          });
          this.sfx('telegraph', 0.5);
          break;
        case 'ultReady':
          this.sfx('ultReady', 0.3);
          break;
        case 'end':
          this.onEnd(e.result === 'victory');
          break;
        default:
          break;
      }
    }
  }

  private onAct(e: Extract<BattleEvent, { t: 'act' }>): void {
    const b = this.session.battle;
    const v = this.views.get(e.src);
    const tgt = this.views.get(e.target);
    if (!v) return;
    const melee = v.unit.range === 'melee';
    const hostile = !!tgt && tgt.unit.side !== v.unit.side;
    const clip =
      e.kind === 'basic'
        ? melee
          ? 'attack_melee'
          : 'attack_ranged'
        : melee && hostile && e.kind === 'skill'
          ? 'attack_melee'
          : 'cast';
    const hitSec = e.hit / b.tps;
    const clipHit = clip === 'cast' ? 0.5 : 0.3;
    v.actor.play(clip, { speed: Math.max(0.2, Math.min(3, clipHit / Math.max(0.05, hitSec))) });
    if (e.kind === 'ult') {
      v.actor.setExpression('determined');
      v.exprTimer = 1.2;
      this.sfx('ult', 0.2);
    }
    // Melee units close the distance, strike, then walk back to their cell.
    if (melee && hostile && tgt) {
      const dir = v.unit.side === 'ally' ? 1 : -1;
      // Stand off by both bodies' half-widths so big rigs (the Blot-Hulk) don't swallow the attacker.
      const reach = (34 * tgt.unit.scale + 30 * v.unit.scale) * this.unitScale;
      const toX = tgt.root.x - dir * reach;
      const toY = tgt.root.y + 2;
      const approach = Math.max(0.08, hitSec * 0.55);
      const castSec = e.cast / b.tps;
      v.tween = {
        fromX: v.root.x,
        fromY: v.root.y,
        toX,
        toY,
        t: 0,
        dur: approach,
        then: {
          fromX: toX,
          fromY: toY,
          toX: v.home.x,
          toY: v.home.y,
          t: 0,
          dur: Math.max(0.15, castSec - approach),
          delay: Math.max(0, hitSec - approach) + 0.05,
        },
      };
    }
  }

  private onDeath(uid: number): void {
    const v = this.views.get(uid);
    if (!v || v.dead) return;
    v.dead = true;
    v.barKey = '';
    v.pipKey = '';
    v.actor.play('defeat');
    if (v.unit.kind === 'hero') v.actor.setExpression('sad');
    this.sfx('death', 0.1);
    const dissolveIn = { left: 0.55 };
    const start = () => {
      const d = new InkDissolve(v.actor.view, 0.9, `d${uid}`);
      d.layer.position.set(v.root.x, v.root.y);
      d.layer.scale.set(v.scale);
      this.fxLayer.addChild(d.layer);
      this.dissolves.push(d);
    };
    this.pendingDissolves.push({ left: dissolveIn.left, start });
  }

  private pendingDissolves: { left: number; start: () => void }[] = [];

  private onEnd(victory: boolean): void {
    this.ended = true;
    for (const v of this.views.values()) {
      if (v.dead) continue;
      if (v.unit.side === 'ally') {
        v.actor.setExpression(victory ? 'happy' : 'sad');
        if (victory) v.actor.play('victory');
      } else if (!victory) v.actor.play('victory');
    }
    this.sfx(victory ? 'victory' : 'defeat', 1);
  }

  // ------------------------------------------------------------------ floating text

  private float(v: UnitView, text: string, color: number, size: number, adv = 0, dy = 0): void {
    const t =
      this.pool.pop() ??
      new Text({
        text: '',
        style: {
          fontFamily: 'Cormorant Garamond, Georgia, serif',
          fontWeight: '700',
          stroke: { color: PALETTE.ink.outline, width: 4 },
        },
      });
    t.text = adv > 0 ? `${text}▲` : adv < 0 ? `${text}▼` : text;
    t.style.fill = color;
    t.style.fontSize = Math.round(size * Math.max(0.8, this.ctx.height / 720));
    t.anchor.set(0.5);
    t.alpha = 1;
    const jitter = ((this.floats.length * 37) % 30) - 15;
    t.position.set(v.root.x + jitter, v.root.y + this.headY(v) - 10 + dy);
    this.numbers.addChild(t);
    this.floats.push({ text: t, vy: -46, life: 0, max: 0.9 });
  }

  // ------------------------------------------------------------------ frame

  update(dt: number): void {
    this.clock += dt;
    const bdt = this.session.update(dt);
    this.bg.update(dt);
    // Allow victory poses to finish even though the sim has stopped.
    const adt = this.ended ? dt : bdt;
    for (const v of this.views.values()) {
      if (v.tween) this.stepTween(v, adt);
      v.actor.update(adt);
      if (v.exprTimer > 0 && (v.exprTimer -= adt) <= 0 && !v.dead && !this.ended)
        v.actor.setExpression('neutral');
      if (!v.tween && !v.dead && v.actor.clip === 'walk') v.actor.play('idle');
      this.drawBars(v);
      this.drawPips(v);
    }
    for (let i = this.pendingDissolves.length - 1; i >= 0; i--) {
      const p = this.pendingDissolves[i]!;
      if ((p.left -= adt) <= 0) {
        p.start();
        this.pendingDissolves.splice(i, 1);
      }
    }
    for (let i = this.dissolves.length - 1; i >= 0; i--) {
      this.dissolves[i]!.update(adt);
      if (this.dissolves[i]!.done) this.dissolves.splice(i, 1);
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i]!;
      f.life += dt;
      f.text.y += f.vy * dt;
      f.vy *= 0.94;
      f.text.alpha = f.life < f.max * 0.6 ? 1 : 1 - (f.life - f.max * 0.6) / (f.max * 0.4);
      if (f.life >= f.max) {
        this.numbers.removeChild(f.text);
        this.pool.push(f.text);
        this.floats.splice(i, 1);
      }
    }
    this.drawTelegraphs(adt);
    this.barks?.update(adt);
    this.drawBubbles(dt);
  }

  // ------------------------------------------------------------------ barks

  private drawBubbles(dt: number): void {
    const live = new Set<number>();
    for (const bark of this.barks?.active ?? []) {
      const v = this.views.get(bark.uid);
      if (!v) continue;
      live.add(bark.uid);
      let b = this.bubbles.get(bark.uid);
      if (!b || b.text !== bark.text) {
        if (b) b.box.destroy({ children: true });
        b = { box: this.makeBubble(bark.text, v.unit.side), text: bark.text, age: 0 };
        this.bubbles.set(bark.uid, b);
        this.bubbleLayer.addChild(b.box);
      }
      b.age += dt;
      const pop = Math.min(1, b.age / 0.15);
      b.box.scale.set(0.85 + 0.15 * pop);
      b.box.alpha = Math.min(pop, bark.life / 0.25, 1);
      b.box.position.set(v.root.x, v.root.y + this.headY(v) - 18);
    }
    for (const [uid, b] of this.bubbles)
      if (!live.has(uid)) {
        b.box.destroy({ children: true });
        this.bubbles.delete(uid);
      }
  }

  private makeBubble(text: string, side: 'ally' | 'enemy'): Container {
    const k = Math.max(0.85, this.ctx.height / 720);
    const box = new Container();
    const label = new Text({
      text,
      style: {
        fontFamily: 'Alegreya, Georgia, serif',
        fontSize: Math.round(14 * k),
        fill: PALETTE.ink.outline,
        wordWrap: true,
        wordWrapWidth: 190 * k,
        align: 'center',
        lineHeight: Math.round(17 * k),
      },
    });
    const padX = 10 * k,
      padY = 6 * k,
      tail = 9 * k;
    const w = label.width + padX * 2,
      h = label.height + padY * 2;
    // Keep bubbles on screen: allies lean right of the head, enemies left.
    const lean = side === 'ally' ? 0.3 : 0.7;
    const x0 = -w * lean,
      y0 = -h - tail;
    const g = new Graphics()
      .roundRect(x0, y0, w, h, 9 * k)
      .fill({ color: 0xfbf6ea })
      .stroke({ color: PALETTE.ink.outline, width: 2.5 * k })
      .poly([-6 * k, -tail - 1, 6 * k, -tail - 1, 0, 0])
      .fill({ color: 0xfbf6ea });
    g.moveTo(-6 * k, -tail)
      .lineTo(0, 0)
      .lineTo(6 * k, -tail)
      .stroke({
        color: PALETTE.ink.outline,
        width: 2.5 * k,
      });
    label.position.set(x0 + padX, y0 + padY);
    box.addChild(g, label);
    return box;
  }

  /** Text of the bark a unit is saying right now (tests). */
  barkOf(uid: number): string | undefined {
    return this.barks?.active.find((b) => b.uid === uid)?.text;
  }

  private stepTween(v: UnitView, dt: number): void {
    const tw = v.tween!;
    if (tw.delay && tw.delay > 0) {
      tw.delay -= dt;
      return;
    }
    tw.t = Math.min(tw.dur, tw.t + dt);
    const k = tw.dur <= 0 ? 1 : tw.t / tw.dur;
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    v.root.position.set(tw.fromX + (tw.toX - tw.fromX) * e, tw.fromY + (tw.toY - tw.fromY) * e);
    if (k >= 1) v.tween = tw.then ? { ...tw.then, fromX: v.root.x, fromY: v.root.y } : undefined;
  }

  private drawTelegraphs(dt: number): void {
    const g = this.marks.clear();
    this.telegraphs = this.telegraphs.filter((t) => (t.left -= dt) > 0);
    for (const t of this.telegraphs) {
      const pulse = 0.55 + 0.45 * Math.sin(this.clock * 10);
      const grow = 1 - t.left / t.total;
      for (const [lane, row] of t.cells) {
        const p = this.cellPos(t.side, lane, row);
        const r = 34 * this.unitScale;
        g.ellipse(p.x, p.y, r, r * 0.38).fill({ color: 0xd8402f, alpha: 0.14 + 0.18 * grow });
        g.ellipse(p.x, p.y, r * (0.5 + 0.5 * grow), r * 0.38 * (0.5 + 0.5 * grow)).stroke({
          color: 0xd8402f,
          width: 2.5,
          alpha: pulse,
        });
      }
    }
  }

  /** Screen position of a unit (for UI overlays and tests). */
  unitScreenPos(uid: number): { x: number; y: number } | undefined {
    const v = this.views.get(uid);
    return v ? { x: v.root.x, y: v.root.y } : undefined;
  }

  override destroy(): void {
    this.unsubscribe?.();
    for (const v of this.views.values()) v.actor.destroy();
    this.views.clear();
    this.baker.clear();
    super.destroy();
  }
}
