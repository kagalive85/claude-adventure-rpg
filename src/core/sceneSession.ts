import { signal } from '@preact/signals-core';
import type { CharacterDef } from '../data/storySchemas';
import type { Span } from '../narrative/markup';
import type { Beat, ChoiceOption, InkValue, StoryRunner } from '../narrative/runner';
import type { ChoiceMeta, Command, Pos, Weather } from '../narrative/tags';

/**
 * Plays one ink scene in real time (narrative_systems_spec.md §4): applies stage commands,
 * reveals text at the player's text speed, handles Auto, Skip, choices and the backlog, and
 * publishes everything as signals for the VN renderer and the dialogue UI.
 */
export interface PortraitState {
  id: string;
  pos: Pos;
  expr: string;
}

export interface ShownLine {
  id: number;
  key: string;
  speaker: string | null;
  /** Nameplate text; null for narration. */
  name: string | null;
  color: string | null;
  spans: Span[];
  plain: string;
  chars: number;
  seen: boolean;
  style: { strike: boolean; redact: boolean; voice: boolean };
}

export interface BacklogEntry {
  name: string | null;
  text: string;
  kind: 'line' | 'choice';
}

export type StageEvent =
  | { t: 'shake'; strength: 'light' | 'heavy' }
  | { t: 'flash'; color: 'white' | 'ink' | 'gold' }
  | { t: 'sfx'; id: string }
  | { t: 'affinity'; hero: string; name: string; amount: number };

export interface SceneSettings {
  textSpeed: number;
  skipUnseen: boolean;
  autoDelay: number;
}

export interface SceneOptions {
  vars?: Readonly<Record<string, InkValue>>;
  seenLines?: ReadonlySet<string>;
  characters: ReadonlyMap<string, CharacterDef>;
  settings: () => SceneSettings;
  onChoice?: (meta: ChoiceMeta) => void;
}

/** Base reveal rate in characters per second at text speed 1. */
export const CHARS_PER_SEC = 45;
const BACKLOG_MAX = 200;
const SKIP_INTERVAL = 0.06;

let nextSessionId = 1;

export class SceneSession {
  /** Unique per playthrough (the same scene can be replayed). */
  readonly id = nextSessionId++;
  readonly bg = signal<string | null>(null);
  readonly music = signal<string | null>(null);
  readonly weather = signal<Weather>('none');
  readonly portraits = signal<PortraitState[]>([]);
  readonly speaker = signal<string | null>(null);
  readonly line = signal<ShownLine | null>(null);
  readonly reveal = signal(0);
  readonly choices = signal<ChoiceOption[] | null>(null);
  readonly auto = signal(false);
  readonly skipping = signal(false);
  readonly backlog = signal<BacklogEntry[]>([]);
  /** Set when the player skips the whole scene; the UI shows it, then calls finish(). */
  readonly recap = signal<string | null>(null);
  readonly ended = signal(false);

  /** Line hashes read during this scene that were not read before. */
  readonly newlySeen = new Set<string>();
  private readonly seen: ReadonlySet<string>;
  private readonly listeners = new Set<(e: StageEvent) => void>();
  private lockLeft = 0;
  private sinceRevealed = 0;
  private skipTimer = 0;
  private nextId = 1;

  constructor(
    private readonly runner: StoryRunner,
    readonly knot: string,
    private readonly opts: SceneOptions,
  ) {
    this.seen = opts.seenLines ?? new Set();
    runner.start(knot, opts.vars);
    this.step();
  }

  on(listener: (e: StageEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  get vars(): Record<string, InkValue> {
    return this.runner.vars();
  }

  get revealed(): boolean {
    const l = this.line.peek();
    return !l || this.reveal.peek() >= l.chars;
  }

  /** Input is locked during an authored `pause:` beat. */
  get locked(): boolean {
    return this.lockLeft > 0;
  }

  update(dt: number): void {
    if (this.ended.peek() || this.recap.peek() !== null) return;
    if (this.lockLeft > 0) {
      this.lockLeft = Math.max(0, this.lockLeft - dt);
      return;
    }
    const line = this.line.peek();
    if (this.skipping.peek()) {
      if (this.choices.peek()) return this.setSkipping(false);
      this.skipTimer -= dt;
      if (this.skipTimer <= 0) {
        this.skipTimer = SKIP_INTERVAL;
        if (line && !line.seen && !this.opts.settings().skipUnseen) return this.setSkipping(false);
        this.step();
      }
      return;
    }
    if (!line || this.choices.peek()) return;
    const s = this.opts.settings();
    if (this.reveal.peek() < line.chars) {
      this.reveal.value = Math.min(
        line.chars,
        this.reveal.peek() + dt * CHARS_PER_SEC * s.textSpeed,
      );
      this.sinceRevealed = 0;
      return;
    }
    this.sinceRevealed += dt;
    if (this.auto.peek() && this.sinceRevealed >= s.autoDelay + line.chars * 0.015) this.step();
  }

  /** Click / Space: finish the reveal, or go to the next line. */
  advance(): void {
    if (this.ended.peek() || this.locked || this.choices.peek()) return;
    if (this.skipping.peek()) return this.setSkipping(false);
    const line = this.line.peek();
    if (line && this.reveal.peek() < line.chars) {
      this.reveal.value = line.chars;
      return;
    }
    this.step();
  }

  choose(index: number): void {
    const opts = this.choices.peek();
    const c = opts?.find((o) => o.index === index);
    if (!c) return;
    this.pushLog({ name: null, text: c.text, kind: 'choice' });
    this.applyChoice(c.meta);
    this.choices.value = null;
    this.runner.choose(index);
    this.step();
  }

  setAuto(on: boolean): void {
    this.auto.value = on;
    if (on) this.skipping.value = false;
  }

  setSkipping(on: boolean): void {
    this.skipping.value = on;
    if (on) {
      this.auto.value = false;
      this.skipTimer = 0;
    }
  }

  /** Jump to the end, taking the first option at each choice, and show the recap card. */
  skipScene(): void {
    if (this.ended.peek()) return;
    for (let guard = 0; guard < 5000; guard++) {
      const choices = this.choices.peek();
      if (choices) {
        const first = choices[0]!;
        this.applyChoice(first.meta, true);
        this.choices.value = null;
        this.runner.choose(first.index);
      }
      const beat = this.runner.next();
      if (beat.t === 'end') break;
      if (beat.t === 'choices') this.choices.value = beat.choices;
    }
    this.choices.value = null;
    this.recap.value = this.runner.recap(this.knot) ?? '';
  }

  /** Close the scene after the recap card. */
  finish(): void {
    this.ended.value = true;
  }

  private applyChoice(meta: ChoiceMeta, silent = false): void {
    this.opts.onChoice?.(meta);
    if (silent) return;
    for (const a of meta.affinity)
      this.emit({ t: 'affinity', hero: a.hero, amount: a.amount, name: this.nameOf(a.hero) });
  }

  private step(): void {
    const beat: Beat = this.runner.next();
    this.apply(beat.commands, beat.t === 'line' ? beat.speaker : null);
    if (beat.t === 'end') {
      this.setSkipping(false);
      this.ended.value = true;
      return;
    }
    if (beat.t === 'choices') {
      this.choices.value = beat.choices;
      return;
    }
    const seen = this.seen.has(beat.key) || this.newlySeen.has(beat.key);
    if (!seen) this.newlySeen.add(beat.key);
    const ch = beat.speaker ? this.opts.characters.get(beat.speaker) : undefined;
    const has = (k: Command['k']) => beat.commands.some((c) => c.k === k);
    const chars = [...beat.plain].length;
    const line: ShownLine = {
      id: this.nextId++,
      key: beat.key,
      speaker: beat.speaker,
      name: beat.speaker ? (beat.name ?? ch?.name ?? beat.speaker) : null,
      color: ch?.color ?? null,
      spans: beat.spans,
      plain: beat.plain,
      chars,
      seen,
      style: { strike: has('strike'), redact: has('redact'), voice: has('voice') },
    };
    this.speaker.value = beat.speaker;
    this.line.value = line;
    this.reveal.value = this.skipping.peek() ? chars : 0;
    this.sinceRevealed = 0;
    this.pushLog({ name: line.name, text: line.plain, kind: 'line' });
  }

  private apply(commands: readonly Command[], speaker: string | null): void {
    let ps = this.portraits.peek();
    const set = (next: PortraitState[]) => (ps = next);
    for (const c of commands) {
      switch (c.k) {
        case 'bg':
          this.bg.value = c.id;
          break;
        case 'music':
          this.music.value = c.id;
          break;
        case 'weather':
          this.weather.value = c.id;
          break;
        case 'stage':
          set(c.actors.map((a) => ({ id: a.id, pos: a.pos, expr: a.expr ?? 'neutral' })));
          break;
        case 'enter': {
          const others = ps.filter((p) => p.id !== c.id && p.pos !== c.pos);
          set([...others, { id: c.id, pos: c.pos, expr: c.expr ?? 'neutral' }]);
          break;
        }
        case 'exit':
          set(ps.filter((p) => p.id !== c.id));
          break;
        case 'move': {
          const me = ps.find((p) => p.id === c.id);
          if (!me) break;
          const from = me.pos;
          set(
            ps.map((p) =>
              p.id === c.id ? { ...p, pos: c.pos } : p.pos === c.pos ? { ...p, pos: from } : p,
            ),
          );
          break;
        }
        case 'expr':
          if (speaker) set(ps.map((p) => (p.id === speaker ? { ...p, expr: c.expr } : p)));
          break;
        case 'shake':
          if (!this.skipping.peek()) this.emit({ t: 'shake', strength: c.strength });
          break;
        case 'flash':
          if (!this.skipping.peek()) this.emit({ t: 'flash', color: c.color });
          break;
        case 'sfx':
          if (!this.skipping.peek()) this.emit({ t: 'sfx', id: c.id });
          break;
        case 'pause':
          if (!this.skipping.peek()) this.lockLeft = c.sec;
          break;
        default:
          break;
      }
    }
    if (ps !== this.portraits.peek()) this.portraits.value = ps;
  }

  private nameOf(id: string): string {
    return this.opts.characters.get(id)?.name ?? id;
  }

  private pushLog(e: BacklogEntry): void {
    const next = [...this.backlog.peek(), e];
    this.backlog.value = next.length > BACKLOG_MAX ? next.slice(-BACKLOG_MAX) : next;
  }

  private emit(e: StageEvent): void {
    for (const l of this.listeners) l(e);
  }
}
