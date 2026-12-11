import { Story } from 'inkjs';
import { hashSeed } from '../core/rng';
import { parseLine } from './line';
import { parseMarkup, type Span } from './markup';
import { parseChoiceTags, parseTag, splitTag, type ChoiceMeta, type Command } from './tags';

/**
 * Runs compiled ink one beat at a time (narrative_systems_spec.md §2). Pure: no DOM, no clock,
 * no audio. The scene session drives it; tests drive it directly.
 */
export type InkValue = string | number | boolean;

export interface LineBeat {
  t: 'line';
  /** Stable id for "seen line" tracking: hash of knot + raw text. */
  key: string;
  speaker: string | null;
  /** Nameplate override from a `name:` tag (e.g. "???"). */
  name: string | null;
  text: string;
  spans: Span[];
  plain: string;
  commands: Command[];
}

export interface ChoiceOption {
  index: number;
  text: string;
  meta: ChoiceMeta;
}

export type Beat =
  | LineBeat
  | { t: 'choices'; choices: ChoiceOption[]; commands: Command[] }
  | { t: 'end'; commands: Command[] };

export interface StoryExternals {
  owns?: (heroId: string) => boolean;
  bond?: (heroId: string) => number;
  guest?: (heroId: string) => boolean;
}

export class StoryRunner {
  private readonly story: Story;
  private knot = '';
  private pending: Command[] = [];

  constructor(json: string | object, externals: StoryExternals = {}) {
    this.story = new Story(typeof json === 'string' ? json : JSON.stringify(json));
    this.story.allowExternalFunctionFallbacks = true;
    const bind = (name: string, fn: (id: string) => InkValue) => {
      try {
        this.story.BindExternalFunction(name, (id: string) => fn(String(id)), true);
      } catch {
        /* not declared by this story: nothing to bind */
      }
    };
    bind('owns', (id) => externals.owns?.(id) ?? false);
    bind('bond', (id) => externals.bond?.(id) ?? 0);
    bind('guest', (id) => externals.guest?.(id) ?? false);
  }

  /** Knot names in the story (one knot per scene). */
  knots(): string[] {
    return [...this.story.mainContentContainer.namedContent.keys()].filter(
      (k) => !k.startsWith('global '),
    );
  }

  hasKnot(knot: string): boolean {
    return this.story.mainContentContainer.namedContent.has(knot);
  }

  knotTags(knot: string): string[] {
    return this.story.TagsForContentAtPath(knot) ?? [];
  }

  /** The authored `# recap:` for a scene, shown when the player skips it. */
  recap(knot: string): string | null {
    for (const t of this.knotTags(knot)) {
      const { key, value } = splitTag(t);
      if (key === 'recap') return value;
    }
    return null;
  }

  /** Global variables, for the save. */
  vars(): Record<string, InkValue> {
    const out: Record<string, InkValue> = {};
    // inkjs keeps globals in a private map; there is no public iterator.
    const globals = (
      this.story.variablesState as unknown as { _globalVariables: Map<string, unknown> }
    )._globalVariables;
    for (const name of globals.keys()) {
      const v = this.story.variablesState.$(name);
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') out[name] = v;
    }
    return out;
  }

  /** Start a scene. Saved variables are restored first (unknown names are ignored). */
  start(knot: string, vars: Readonly<Record<string, InkValue>> = {}): void {
    if (!this.hasKnot(knot)) throw new Error(`unknown scene "${knot}"`);
    const known = this.vars();
    for (const [k, v] of Object.entries(vars)) if (k in known) this.story.variablesState.$(k, v);
    this.story.ChoosePathString(knot);
    this.knot = knot;
    this.pending = [];
  }

  /** Advance to the next line, choice set or the end. Tag-only lines fold into the next beat. */
  next(): Beat {
    while (this.story.canContinue) {
      const raw = this.story.Continue() ?? '';
      const tags = this.story.currentTags ?? [];
      let name: string | null = null;
      for (const t of tags) {
        const p = parseTag(t);
        if (p.ok && 'cmd' in p) {
          if (p.cmd.k === 'name') name = p.cmd.name;
          else this.pending.push(p.cmd);
        }
      }
      if (!raw.trim()) continue;
      const { speaker, text } = parseLine(raw);
      const mk = parseMarkup(text);
      const commands = this.pending;
      this.pending = [];
      return {
        t: 'line',
        key: hashSeed(`${this.knot}|${raw.trim()}`)[0]!.toString(36),
        speaker,
        name,
        text,
        spans: mk.spans,
        plain: mk.plain,
        commands,
      };
    }
    const commands = this.pending;
    this.pending = [];
    const choices = this.story.currentChoices;
    if (choices.length)
      return {
        t: 'choices',
        commands,
        choices: choices.map((c) => ({
          index: c.index,
          text: c.text,
          meta: parseChoiceTags(c.tags ?? []),
        })),
      };
    return { t: 'end', commands };
  }

  choose(index: number): void {
    this.story.ChooseChoiceIndex(index);
  }
}
