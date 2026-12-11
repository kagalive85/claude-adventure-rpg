import { z } from 'zod';
import { isSfxName, MUSIC_KEYS } from '../audio/names';
import {
  BarkMapSchema,
  CharacterMapSchema,
  ChapterListSchema,
  type ChapterDef,
  type CharacterDef,
} from '../data/storySchemas';
import { parseLine } from './line';
import { parseMarkup } from './markup';
import { META_KEYS, parseChoiceTags, parseTag, splitTag, type Command } from './tags';

/**
 * Story content checks (narrative_systems_spec.md §2, §7; technical_architecture.md §7). Runs in
 * `npm run validate` and in tests. Reads ink *source* line by line so every error names a file
 * and line; compiling is the caller's job (it needs the Node-only ink compiler).
 */
export const MAX_LINE = 220;

export const SecretsSchema = z.object({
  /** Chapter ids in story order; a secret's terms may appear from its `from` chapter onward. */
  order: z.array(z.string()).min(1),
  secrets: z.array(
    z.object({
      id: z.string().regex(/^S-\d\d$/),
      what: z.string(),
      from: z.string(),
      /** Case-insensitive phrases that would spoil the secret before its chapter. */
      terms: z.array(z.string().min(3)).min(1),
    }),
  ),
});
export type Secrets = z.infer<typeof SecretsSchema>;

export interface StoryValidationInput {
  /** file name → ink source. */
  stories: Record<string, string>;
  characters: unknown;
  chapters: unknown;
  stages: readonly { id: string; preScene?: string; postScene?: string }[];
  barks: unknown;
  heroIds: readonly string[];
  backgroundIds: readonly string[];
  /** Expressions a rig can show (its face library, or the blob moods). */
  expressionsFor: (rigId: string) => readonly string[] | undefined;
  secrets: unknown;
}

interface Knot {
  file: string;
  name: string;
  line: number;
  recap: boolean;
}

const SKIP = /^(\/\/|~|VAR\s|CONST\s|INCLUDE\s|EXTERNAL\s|LIST\s|->)/;

export function validateStory(input: StoryValidationInput): string[] {
  const errors: string[] = [];
  const parse = <T>(schema: z.ZodType<T>, raw: unknown, what: string): T | undefined => {
    const r = schema.safeParse(raw);
    if (!r.success) errors.push(`${what}: ${z.prettifyError(r.error)}`);
    return r.success ? r.data : undefined;
  };
  const characters = parse(CharacterMapSchema, input.characters, 'characters') ?? {};
  const chapters = parse(ChapterListSchema, input.chapters, 'chapters') ?? [];
  const barks = parse(BarkMapSchema, input.barks, 'barks') ?? {};
  const secrets = parse(SecretsSchema, input.secrets, 'secrets');
  const bgs = new Set(input.backgroundIds);

  for (const [id, c] of Object.entries(characters))
    if (!input.expressionsFor(c.rig)) errors.push(`character ${id}: unknown rig "${c.rig}"`);

  // ------------------------------------------------------------- ink source
  const knots = new Map<string, Knot>();
  /** Plain text per knot, for the secrets check. */
  const text = new Map<string, string[]>();

  for (const [file, source] of Object.entries(input.stories)) {
    let knot: Knot | undefined;
    /** Who is on stage, and the last speaker, for `expr:` checks. */
    let lastSpeaker: string | null = null;
    source.split('\n').forEach((rawLine, i) => {
      const at = `${file}:${i + 1}`;
      const err = (m: string) => errors.push(`${at}: ${m}`);
      let line = rawLine.trim();
      const head = /^===\s*(\w+)\s*===?$/.exec(line);
      if (head) {
        knot = { file, name: head[1]!, line: i + 1, recap: false };
        if (knots.has(knot.name)) err(`duplicate knot "${knot.name}"`);
        knots.set(knot.name, knot);
        text.set(knot.name, []);
        lastSpeaker = null;
        return;
      }
      if (!line || SKIP.test(line) || line.startsWith('{') || line.startsWith('}')) return;
      line = line.replace(/\/\/.*$/, '').trim();
      line = line.replace(/->\s*[\w.]+\s*$/, '').trim();

      // Choice: `* [Text #tone: warm #affinity: pip+15]` (tags inside the brackets).
      const choice = /^[*+]+\s*(\(\w+\)\s*)?(.*)$/.exec(line);
      const gather = /^-+\s*(\(\w+\)\s*)?(.*)$/.exec(line);
      if (choice) {
        const body = choice[2]!;
        const m = /^\[([^\]]*)\](.*)$/.exec(body);
        if (!m) return err('choices must put their text in [brackets]');
        const [label, ...tags] = m[1]!.split('#').map((s) => s.trim());
        if (!label) err('empty choice text');
        else checkText(label, err, knot && text.get(knot.name));
        for (const t of tags) {
          const { key } = splitTag(t);
          if (!(META_KEYS as readonly string[]).includes(key))
            err(`choice tag "${t}" is not a choice tag (stage tags go on the next line)`);
        }
        const meta = parseChoiceTags(tags);
        for (const e of meta.errors) err(e);
        for (const { hero } of meta.affinity)
          if (!characters[hero]) err(`affinity for unknown character "${hero}"`);
        line = m[2]!.trim();
        if (!line) return;
      } else if (gather) line = gather[2]!.trim();
      if (!line) return;
      if (line.includes('{')) return; // inline logic: checked by the compiler

      const [body, ...tags] = line.split('#').map((s) => s.trim());
      const commands: Command[] = [];
      for (const t of tags) {
        const p = parseTag(t);
        if (!p.ok) {
          err(p.error);
          continue;
        }
        if ('meta' in p) {
          if (p.meta.key === 'recap') {
            if (!knot) err('recap outside a knot');
            else if (!p.meta.value) err('empty recap');
            else knot.recap = true;
          }
          continue;
        }
        commands.push(p.cmd);
      }
      if (!knot && (body || commands.length)) err('content outside a knot');

      let speaker: string | null = null;
      if (body) {
        const pl = parseLine(body);
        speaker = pl.speaker;
        if (speaker && !characters[speaker]) err(`unknown speaker "${speaker.toUpperCase()}"`);
        if (!pl.text) err('speaker line with no text');
        checkText(pl.text, err, knot && text.get(knot.name));
      }
      for (const c of commands) checkCommand(c, speaker ?? lastSpeaker, err);
      if (body) lastSpeaker = speaker;
    });
  }

  function checkText(s: string, err: (m: string) => void, sink?: string[]): void {
    const mk = parseMarkup(s);
    for (const e of mk.errors) err(e);
    if (mk.plain.length > MAX_LINE) err(`line is ${mk.plain.length} chars (max ${MAX_LINE})`);
    sink?.push(mk.plain);
  }

  function exprOk(id: string, expr: string, err: (m: string) => void): void {
    const c: CharacterDef | undefined = characters[id];
    if (!c) return err(`unknown character "${id}"`);
    const set = input.expressionsFor(c.rig);
    if (set && !set.includes(expr)) err(`${id} has no expression "${expr}"`);
  }

  function checkCommand(c: Command, speaker: string | null, err: (m: string) => void): void {
    switch (c.k) {
      case 'bg':
        if (!bgs.has(c.id)) err(`unknown background "${c.id}"`);
        break;
      case 'music':
        if (!(MUSIC_KEYS as readonly string[]).includes(c.id)) err(`unknown music "${c.id}"`);
        break;
      case 'sfx':
        if (!isSfxName(c.id)) err(`unknown sfx "${c.id}"`);
        break;
      case 'expr':
        if (!speaker) err('expr: needs a speaker on this line');
        else exprOk(speaker, c.expr, err);
        break;
      case 'enter':
        if (c.expr) exprOk(c.id, c.expr, err);
        else if (!characters[c.id]) err(`unknown character "${c.id}"`);
        break;
      case 'stage':
        for (const a of c.actors)
          if (a.expr) exprOk(a.id, a.expr, err);
          else if (!characters[a.id]) err(`unknown character "${a.id}"`);
        break;
      case 'exit':
      case 'move':
        if (!characters[c.id]) err(`unknown character "${c.id}"`);
        break;
      case 'ambience':
      case 'cg':
        err(`"${c.k}" is not supported yet`);
        break;
      default:
        break;
    }
  }

  // ------------------------------------------------------------- references
  const knotChapter = new Map<string, string>();
  const stageById = new Map(input.stages.map((s) => [s.id, s]));
  const needKnot = (name: string | undefined, from: string, chapter?: string) => {
    if (!name) return;
    if (!knots.has(name)) errors.push(`${from}: scene "${name}" does not exist`);
    if (chapter && !knotChapter.has(name)) knotChapter.set(name, chapter);
  };
  chapters.forEach((ch: ChapterDef) => {
    for (const n of ch.nodes) {
      if (n.kind === 'scene') needKnot(n.scene, `chapter ${ch.id} node ${n.id}`, ch.id);
      else {
        const st = stageById.get(n.id);
        if (!st) errors.push(`chapter ${ch.id}: unknown stage "${n.id}"`);
        needKnot(st?.preScene, `stage ${n.id} preScene`, ch.id);
        needKnot(st?.postScene, `stage ${n.id} postScene`, ch.id);
      }
    }
  });
  for (const s of input.stages) {
    needKnot(s.preScene, `stage ${s.id} preScene`);
    needKnot(s.postScene, `stage ${s.id} postScene`);
  }
  for (const k of knots.values()) {
    if (!k.recap) errors.push(`${k.file}:${k.line}: scene "${k.name}" has no # recap:`);
    if (!knotChapter.has(k.name))
      errors.push(`${k.file}:${k.line}: scene "${k.name}" is not used by any chapter or stage`);
  }

  // ------------------------------------------------------------- barks
  const heroIds = new Set(input.heroIds);
  for (const [id, table] of Object.entries(barks)) {
    if (!heroIds.has(id)) errors.push(`barks ${id}: unknown hero`);
    for (const partner of Object.keys(table.duet))
      if (!heroIds.has(partner))
        errors.push(`barks ${id}: duet partner "${partner}" is not a hero`);
  }

  // ------------------------------------------------------------- secrets
  if (secrets) {
    const rank = new Map(secrets.order.map((c, i) => [c, i]));
    for (const ch of chapters)
      if (!rank.has(ch.id)) errors.push(`secrets: chapter "${ch.id}" missing from order`);
    for (const s of secrets.secrets) {
      if (!rank.has(s.from)) errors.push(`secrets ${s.id}: unknown chapter "${s.from}"`);
      const from = rank.get(s.from) ?? Infinity;
      const hit = (where: string, plain: string) => {
        const low = plain.toLowerCase();
        for (const t of s.terms)
          if (low.includes(t.toLowerCase()))
            errors.push(
              `${where}: mentions "${t}" before ${s.id} (${s.what}) is revealed in ${s.from}`,
            );
      };
      for (const [name, lines] of text) {
        const ch = knotChapter.get(name);
        if (ch !== undefined && (rank.get(ch) ?? Infinity) >= from) continue;
        const k = knots.get(name)!;
        for (const l of lines) hit(`${k.file} scene ${name}`, l);
      }
      // Barks can play at any point in the story.
      for (const [id, table] of Object.entries(barks))
        for (const [key, v] of Object.entries(table)) {
          const lines =
            key === 'duet'
              ? Object.values(v as Record<string, string[][]>).flat(2)
              : (v as string[]);
          for (const l of lines) hit(`barks ${id}.${key}`, l);
        }
    }
  }
  return errors;
}
