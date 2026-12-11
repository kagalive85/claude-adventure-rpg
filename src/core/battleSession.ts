import { signal } from '@preact/signals-core';
import type { StageDef } from '../data/battleSchemas';
import { Battle, type BattleContent } from '../sim/battle';
import type { BattleEvent } from '../sim/events';
import { setupFromStage, type Placement } from '../sim/setup';
import type { BattleResult, Unit } from '../sim/types';

/**
 * Plays a battle in real time (combat_spec.md §10–11): steps the sim at its fixed tick rate scaled
 * by the speed setting, pauses for Ultimate cut-ins, and publishes HUD state as signals.
 * The sim never sees any of this; it only receives recorded inputs.
 */
export interface PortraitState {
  uid: number;
  slot: number;
  name: string;
  heroId: string;
  element: string;
  hpPct: number;
  hp: number;
  maxHp: number;
  ink: number;
  ready: boolean;
  queued: boolean;
  alive: boolean;
  ultName: string;
  ultText: string;
}

export interface HudState {
  wave: number;
  waves: number;
  /** Seconds left in the wave's time limit. */
  timeLeft: number;
  portraits: PortraitState[];
  boss?: { name: string; hpPct: number; hp: number; maxHp: number };
}

export interface BattleEnd {
  result: BattleResult;
  reason: 'cleared' | 'wiped' | 'timeout';
  stars: [boolean, boolean, boolean];
  mvp?: { name: string; heroId: string; dealt: number; healed: number; mitigated: number };
  seconds: number;
}

export interface Banner {
  id: number;
  text: string;
  kind: 'wave' | 'telegraph' | 'hint';
}

export type BattleSpeed = 1 | 2 | 3;

export class BattleSession {
  readonly battle: Battle;
  readonly speed = signal<BattleSpeed>(1);
  readonly paused = signal(false);
  readonly auto = signal(false);
  readonly hud = signal<HudState>({ wave: 0, waves: 1, timeLeft: 0, portraits: [] });
  readonly ended = signal<BattleEnd | null>(null);
  readonly banner = signal<Banner | null>(null);
  readonly cutIn = signal<{ id: number; name: string; ult: string; heroId: string } | null>(null);

  private acc = 0;
  private cutInLeft = 0;
  private cursor = 0;
  private bannerLeft = 0;
  private nextId = 1;
  private readonly listeners = new Set<(events: readonly BattleEvent[]) => void>();
  private lastHudKey = '';

  constructor(
    readonly stage: StageDef,
    seed: string,
    content: BattleContent,
    formation: readonly Placement[] | undefined,
    private readonly opts: { cutIns: boolean; autoDefault?: boolean } = { cutIns: true },
  ) {
    this.battle = new Battle(setupFromStage(stage, seed, formation), content);
    if (opts.autoDefault) this.setAuto(true);
    this.refreshHud();
  }

  /** The renderer subscribes to new sim events (already-emitted events are replayed on subscribe). */
  onEvents(cb: (events: readonly BattleEvent[]) => void): () => void {
    this.listeners.add(cb);
    cb(this.battle.events.slice(0, this.cursor));
    return () => this.listeners.delete(cb);
  }

  /** Real seconds since the last frame. Returns the battle-time delta the renderer should animate by. */
  update(dt: number): number {
    if (this.bannerLeft > 0 && (this.bannerLeft -= dt) <= 0) this.banner.value = null;
    if (this.paused.value || this.ended.value) {
      this.flush();
      return this.ended.value ? dt : 0;
    }
    if (this.cutInLeft > 0) {
      this.cutInLeft -= dt;
      if (this.cutInLeft <= 0) this.cutIn.value = null;
      return 0;
    }
    const bdt = dt * this.speed.value;
    this.acc += bdt;
    const stepDt = 1 / this.battle.tps;
    let steps = 0;
    while (this.acc >= stepDt && !this.battle.result && steps < 12) {
      this.battle.step();
      this.acc -= stepDt;
      steps++;
      if (this.flush()) break; // a cut-in started
    }
    if (steps >= 12) this.acc = 0; // never spiral after a long frame
    this.flush();
    this.refreshHud();
    return bdt;
  }

  /** Dispatch new events; returns true if an ally Ultimate cut-in should freeze time. */
  private flush(): boolean {
    const events = this.battle.events;
    if (this.cursor >= events.length) return false;
    const fresh = events.slice(this.cursor);
    this.cursor = events.length;
    let cut = false;
    for (const e of fresh) {
      if (e.t === 'act' && e.kind === 'ult') {
        const u = this.battle.unit(e.src);
        if (u?.side === 'ally' && this.opts.cutIns) {
          this.cutIn.value = { id: this.nextId++, name: u.name, ult: e.name, heroId: u.defId };
          this.cutInLeft = 0.6;
          cut = true;
        }
      } else if (e.t === 'wave') this.showBanner(`Wave ${e.wave + 1} / ${e.total}`, 'wave', 1.4);
      else if (e.t === 'telegraph')
        this.showBanner(e.text, 'telegraph', Math.max(1.2, e.ticks / this.battle.tps));
      else if (e.t === 'end') this.ended.value = this.endInfo(e);
    }
    for (const l of this.listeners) l(fresh);
    return cut;
  }

  showBanner(text: string, kind: Banner['kind'], seconds: number): void {
    this.banner.value = { id: this.nextId++, text, kind };
    this.bannerLeft = seconds;
  }

  castUlt(slot: number): boolean {
    if (this.ended.value) return false;
    const ok = this.battle.queueUlt(slot);
    if (ok) this.refreshHud(true);
    return ok;
  }

  setAuto(on: boolean): void {
    this.battle.setAuto(on);
    this.auto.value = on;
  }

  cycleSpeed(max: BattleSpeed = 3): void {
    this.speed.value = (this.speed.value >= max ? 1 : this.speed.value + 1) as BattleSpeed;
  }

  togglePause(): void {
    this.paused.value = !this.paused.value;
  }

  private endInfo(e: Extract<BattleEvent, { t: 'end' }>): BattleEnd {
    const mvp = e.mvp >= 0 ? this.battle.unit(e.mvp) : undefined;
    return {
      result: e.result,
      reason: e.reason,
      stars: e.stars,
      seconds: e.tick / this.battle.tps,
      ...(mvp
        ? {
            mvp: {
              name: mvp.name,
              heroId: mvp.defId,
              dealt: mvp.dealt,
              healed: mvp.healed,
              mitigated: mvp.mitigated,
            },
          }
        : {}),
    };
  }

  private refreshHud(force = false): void {
    const b = this.battle;
    const portraits = b.allies().map((u: Unit) => ({
      uid: u.uid,
      slot: u.slot,
      name: u.name,
      heroId: u.defId,
      element: u.element,
      hpPct: u.hp / u.maxHp,
      hp: u.hp,
      maxHp: u.maxHp,
      ink: Math.floor(u.ink),
      ready: b.canUlt(u),
      queued: u.ultQueued,
      alive: u.alive,
      ultName: u.kit.ult?.name ?? '',
      ultText: u.kit.ult?.text ?? '',
    }));
    const boss = b.enemies().find((u) => u.tier === 'boss' && u.alive);
    const timeLeft = Math.max(0, Math.ceil((b.timeLimitTicks - b.waveTick) / b.tps));
    const key = `${b.wave}|${timeLeft}|${portraits.map((p) => `${p.hp},${p.ink},${p.ready},${p.queued}`).join(';')}|${boss?.hp ?? ''},${boss?.maxHp ?? ''}`;
    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;
    this.hud.value = {
      wave: b.wave,
      waves: b.waveCount,
      timeLeft,
      portraits,
      ...(boss
        ? { boss: { name: boss.name, hpPct: boss.hp / boss.maxHp, hp: boss.hp, maxHp: boss.maxHp } }
        : {}),
    };
  }
}
