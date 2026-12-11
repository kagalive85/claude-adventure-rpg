import type { BarkTable, BarkTrigger } from '../data/storySchemas';
import type { BattleEvent } from '../sim/events';
import type { Unit } from '../sim/types';

/**
 * Battle barks (narrative_systems_spec.md §7). Turns the sim's event stream into short speech
 * bubbles over heroes. Pure view-side logic: it reads events, never touches the sim.
 *
 * - At most one bark on screen per side; global cooldown 4 s (measured from when a bark appears).
 * - Ult barks always play, replacing whatever that side was saying.
 * - Battle start may open with a duet (30 %) when both partners are fielded.
 * - Barks stay up for 2.2 s.
 */
export const BARK_DURATION = 2.2;
export const BARK_COOLDOWN = 4;
export const DUET_CHANCE = 0.3;
/** Chance a non-Ult skill cast gets a bark (keeps busy fights from turning into chatter). */
export const SKILL_CHANCE = 0.35;
export const LOW_HP = 0.3;

export interface Bark {
  uid: number;
  side: Unit['side'];
  text: string;
  trigger: BarkTrigger | 'duet';
  /** Seconds left on screen. */
  life: number;
}

interface Queued {
  uid: number;
  text: string;
  trigger: Bark['trigger'];
  delay: number;
}

export interface BarkWorld {
  unit(uid: number): Unit | undefined;
  readonly units: readonly Unit[];
}

export class BarkDirector {
  private readonly shown: Bark[] = [];
  private readonly queue: Queued[] = [];
  private cooldown = 0;
  private readonly lowHpSaid = new Set<number>();
  private readonly lastLine = new Map<string, string>();

  constructor(
    private readonly tables: ReadonlyMap<string, BarkTable>,
    private readonly world: BarkWorld,
    private readonly rng: () => number = Math.random,
  ) {}

  /** Barks currently on screen. */
  get active(): readonly Bark[] {
    return this.shown;
  }

  handle(events: readonly BattleEvent[]): void {
    for (const e of events) {
      switch (e.t) {
        case 'start':
          this.onStart(e.allies);
          break;
        case 'act':
          if (e.kind === 'ult') this.say(e.src, 'ult', true);
          else if (e.kind === 'skill' && this.rng() < SKILL_CHANCE) this.say(e.src, 'skill');
          break;
        case 'dmg': {
          const u = this.world.unit(e.tgt);
          if (u && u.alive && u.hp > 0 && u.hp / u.maxHp < LOW_HP && !this.lowHpSaid.has(u.uid)) {
            if (this.table(u)) this.lowHpSaid.add(u.uid);
            this.say(u.uid, 'lowHp');
          }
          break;
        }
        case 'death': {
          const dead = this.world.unit(e.uid);
          this.dropUnit(e.uid);
          if (!dead) break;
          if (dead.side === 'enemy') this.say(e.killer, 'kill');
          else if (dead.kind === 'hero') {
            const mourner = this.pick(
              this.speakers('ally', 'allyDown').filter((u) => u.uid !== dead.uid),
            );
            if (mourner) this.say(mourner.uid, 'allyDown');
          }
          break;
        }
        case 'end': {
          const trig = e.result === 'victory' ? 'victory' : 'defeat';
          const pool = this.speakers('ally', trig);
          const who = this.pick(pool.length ? pool : this.speakers('ally', trig, true));
          if (who) this.say(who.uid, trig, true);
          break;
        }
      }
    }
  }

  /** Advance by battle time (barks freeze with the battle). */
  update(dt: number): void {
    this.cooldown = Math.max(0, this.cooldown - dt);
    for (let i = this.shown.length - 1; i >= 0; i--)
      if ((this.shown[i]!.life -= dt) <= 0) this.shown.splice(i, 1);
    for (let i = 0; i < this.queue.length;) {
      const q = this.queue[i]!;
      if ((q.delay -= dt) <= 0) {
        this.queue.splice(i, 1);
        this.show(q.uid, q.text, q.trigger, true);
      } else i++;
    }
  }

  // ---------------------------------------------------------------- internals

  private onStart(allies: readonly number[]): void {
    const heroes = allies
      .map((uid) => this.world.unit(uid))
      .filter((u): u is Unit => !!u && !!this.table(u));
    if (this.rng() < DUET_CHANCE) {
      const pairs: { a: Unit; b: Unit; lines: [string, string][] }[] = [];
      for (const a of heroes)
        for (const b of heroes) {
          const lines = a !== b ? this.table(a)!.duet[b.defId] : undefined;
          if (lines?.length) pairs.push({ a, b, lines });
        }
      const pair = this.pick(pairs);
      if (pair) {
        const [first, reply] = this.pick(pair.lines)!;
        this.show(pair.a.uid, first, 'duet', true);
        this.queue.push({ uid: pair.b.uid, text: reply, trigger: 'duet', delay: BARK_DURATION });
        return;
      }
    }
    const who = this.pick(heroes);
    if (who) this.say(who.uid, 'battleStart');
  }

  private table(u: Unit): BarkTable | undefined {
    return u.kind === 'hero' ? this.tables.get(u.defId) : undefined;
  }

  /** Units on a side with something to say for `trigger`. */
  private speakers(side: Unit['side'], trigger: BarkTrigger, includeDead = false): Unit[] {
    return this.world.units.filter(
      (u) => u.side === side && (includeDead || u.alive) && !!this.table(u)?.[trigger].length,
    );
  }

  private pick<T>(xs: readonly T[]): T | undefined {
    return xs.length ? xs[Math.floor(this.rng() * xs.length)] : undefined;
  }

  private say(uid: number, trigger: BarkTrigger, force = false): void {
    const u = this.world.unit(uid);
    if (!u) return;
    const lines = this.table(u)?.[trigger];
    if (!Array.isArray(lines) || lines.length === 0) return;
    if (!force && (this.cooldown > 0 || this.shown.some((b) => b.side === u.side))) return;
    // Avoid saying the same line twice in a row.
    const key = `${u.defId}|${trigger}`;
    const last = this.lastLine.get(key);
    const pool = lines.length > 1 ? lines.filter((l) => l !== last) : lines;
    const text = this.pick(pool)!;
    this.lastLine.set(key, text);
    this.show(uid, text, trigger, force);
  }

  private show(uid: number, text: string, trigger: Bark['trigger'], force: boolean): void {
    const u = this.world.unit(uid);
    if (!u) return;
    if (!force && this.shown.some((b) => b.side === u.side)) return;
    for (let i = this.shown.length - 1; i >= 0; i--)
      if (this.shown[i]!.side === u.side) this.shown.splice(i, 1);
    this.shown.push({ uid, side: u.side, text, trigger, life: BARK_DURATION });
    this.cooldown = BARK_COOLDOWN;
  }

  private dropUnit(uid: number): void {
    for (let i = this.shown.length - 1; i >= 0; i--)
      if (this.shown[i]!.uid === uid) this.shown.splice(i, 1);
    for (let i = this.queue.length - 1; i >= 0; i--)
      if (this.queue[i]!.uid === uid) this.queue.splice(i, 1);
  }
}
