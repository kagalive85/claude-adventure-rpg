/**
 * ink tag vocabulary (narrative_systems_spec.md §2.1). Tags arrive from ink as `key: value`
 * strings; this turns them into typed commands. Unknown keys become errors for the validator,
 * and are ignored at runtime.
 */
export const POSITIONS = ['L', 'C', 'R'] as const;
export type Pos = (typeof POSITIONS)[number];
export const WEATHERS = [
  'none',
  'fog',
  'dust',
  'letters',
  'pages',
  'embers',
  'rain',
  'snow',
] as const;
export type Weather = (typeof WEATHERS)[number];
export const TONES = ['warm', 'sharp', 'wry', 'quiet'] as const;
export type Tone = (typeof TONES)[number];

export interface Placement {
  id: string;
  pos: Pos;
  expr?: string;
}

export type Command =
  | { k: 'bg'; id: string }
  | { k: 'music'; id: string }
  | { k: 'ambience'; id: string }
  | { k: 'weather'; id: Weather }
  | { k: 'stage'; actors: Placement[] }
  | { k: 'expr'; expr: string }
  | { k: 'enter'; id: string; pos: Pos; expr?: string }
  | { k: 'exit'; id: string }
  | { k: 'move'; id: string; pos: Pos }
  | { k: 'shake'; strength: 'light' | 'heavy' }
  | { k: 'flash'; color: 'white' | 'ink' | 'gold' }
  | { k: 'sfx'; id: string }
  | { k: 'pause'; sec: number }
  | { k: 'name'; name: string }
  | { k: 'strike' }
  | { k: 'redact' }
  | { k: 'voice' }
  | { k: 'cg'; id: string };

/** Tags that only describe a knot or a choice; they are not stage commands. */
export const META_KEYS = ['recap', 'tone', 'affinity', 'flag', 'requires', 'bond', 'with'] as const;

export type ParsedTag =
  | { ok: true; cmd: Command }
  | { ok: true; meta: { key: string; value: string } }
  | { ok: false; raw: string; error: string };

export function splitTag(raw: string): { key: string; value: string } {
  const i = raw.indexOf(':');
  if (i < 0) return { key: raw.trim(), value: '' };
  return { key: raw.slice(0, i).trim(), value: raw.slice(i + 1).trim() };
}

const ID = /^[a-z][a-z0-9_]*$/;

/** `id@L` or `id@L:expr` */
export function parsePlacement(s: string): Placement | null {
  const m = /^([a-z][a-z0-9_]*)@(L|C|R)(?::([a-z]+))?$/.exec(s.trim());
  if (!m) return null;
  return { id: m[1]!, pos: m[2] as Pos, ...(m[3] ? { expr: m[3] } : {}) };
}

export function parseTag(raw: string): ParsedTag {
  const { key, value } = splitTag(raw);
  const bad = (error: string): ParsedTag => ({ ok: false, raw, error });
  const cmd = (c: Command): ParsedTag => ({ ok: true, cmd: c });
  if ((META_KEYS as readonly string[]).includes(key)) return { ok: true, meta: { key, value } };
  switch (key) {
    case 'bg':
    case 'music':
    case 'ambience':
    case 'sfx':
    case 'cg':
      return value ? cmd({ k: key, id: value }) : bad(`${key} needs a value`);
    case 'weather':
      return (WEATHERS as readonly string[]).includes(value)
        ? cmd({ k: 'weather', id: value as Weather })
        : bad(`unknown weather "${value}"`);
    case 'stage': {
      const actors = value.split(/\s+/).filter(Boolean).map(parsePlacement);
      if (!actors.length || actors.some((a) => !a)) return bad(`bad stage layout "${value}"`);
      return cmd({ k: 'stage', actors: actors as Placement[] });
    }
    case 'expr':
      return /^[a-z]+$/.test(value) ? cmd({ k: 'expr', expr: value }) : bad(`bad expr "${value}"`);
    case 'enter': {
      const p = parsePlacement(value);
      return p ? cmd({ k: 'enter', ...p }) : bad(`bad enter "${value}"`);
    }
    case 'move': {
      const p = parsePlacement(value);
      return p && !p.expr ? cmd({ k: 'move', id: p.id, pos: p.pos }) : bad(`bad move "${value}"`);
    }
    case 'exit':
      return ID.test(value) ? cmd({ k: 'exit', id: value }) : bad(`bad exit "${value}"`);
    case 'shake':
      return value === 'light' || value === 'heavy' || value === ''
        ? cmd({ k: 'shake', strength: value === 'heavy' ? 'heavy' : 'light' })
        : bad(`bad shake "${value}"`);
    case 'flash':
      return value === 'white' || value === 'ink' || value === 'gold'
        ? cmd({ k: 'flash', color: value })
        : bad(`bad flash "${value}"`);
    case 'pause': {
      const sec = Number(value);
      return Number.isFinite(sec) && sec > 0 && sec <= 5
        ? cmd({ k: 'pause', sec })
        : bad(`bad pause "${value}"`);
    }
    case 'name':
      return value ? cmd({ k: 'name', name: value }) : bad('name needs a value');
    case 'strike':
    case 'redact':
    case 'voice':
      return cmd({ k: key });
    default:
      return bad(`unknown tag "${key}"`);
  }
}

export interface ChoiceMeta {
  tone?: Tone;
  affinity: { hero: string; amount: number }[];
  flags: string[];
  errors: string[];
}

/** Choice tags: `tone: warm`, `affinity: pip+15, bastian-5`, `flag: set:name`. */
export function parseChoiceTags(tags: readonly string[]): ChoiceMeta {
  const meta: ChoiceMeta = { affinity: [], flags: [], errors: [] };
  for (const raw of tags) {
    const { key, value } = splitTag(raw);
    if (key === 'tone') {
      if ((TONES as readonly string[]).includes(value)) meta.tone = value as Tone;
      else meta.errors.push(`unknown tone "${value}"`);
    } else if (key === 'affinity') {
      for (const part of value.split(',')) {
        const m = /^\s*([a-z][a-z0-9_]*)\s*([+-]\d+)\s*$/.exec(part);
        if (m) meta.affinity.push({ hero: m[1]!, amount: Number(m[2]) });
        else meta.errors.push(`bad affinity "${part.trim()}"`);
      }
    } else if (key === 'flag') {
      const m = /^set:([a-z][a-z0-9_]*)$/.exec(value);
      if (m) meta.flags.push(m[1]!);
      else meta.errors.push(`bad flag "${value}"`);
    } else meta.errors.push(`unknown choice tag "${key}"`);
  }
  return meta;
}
