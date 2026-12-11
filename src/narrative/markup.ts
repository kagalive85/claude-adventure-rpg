/**
 * Inline text markup for dialogue (narrative_systems_spec.md §2.1). Only whitelisted tags are
 * styles; anything else is shown literally and reported, so a typo never breaks a line.
 */
export const MARK_STYLES = ['i', 'b', 'shake', 'wave', 'ink', 'pale'] as const;
export type MarkStyle = (typeof MARK_STYLES)[number];

export interface Span {
  text: string;
  styles: MarkStyle[];
}

export interface Markup {
  spans: Span[];
  /** Text without markup: what the player reads, and what length limits apply to. */
  plain: string;
  errors: string[];
}

const TAG = /<(\/?)([a-z]+)>/g;
const isStyle = (s: string): s is MarkStyle => (MARK_STYLES as readonly string[]).includes(s);

export function parseMarkup(src: string): Markup {
  const spans: Span[] = [];
  const errors: string[] = [];
  const stack: MarkStyle[] = [];
  let last = 0;
  const push = (text: string) => {
    if (!text) return;
    const prev = spans[spans.length - 1];
    const styles = [...stack];
    if (prev && prev.styles.join() === styles.join()) prev.text += text;
    else spans.push({ text, styles });
  };
  for (const m of src.matchAll(TAG)) {
    const [whole, close, name] = m as unknown as [string, string, string];
    push(src.slice(last, m.index));
    last = m.index + whole.length;
    if (!isStyle(name)) {
      errors.push(`unknown markup <${close}${name}>`);
      push(whole);
      continue;
    }
    if (!close) stack.push(name);
    else if (stack[stack.length - 1] === name) stack.pop();
    else errors.push(`mismatched </${name}>`);
  }
  push(src.slice(last));
  if (stack.length) errors.push(`unclosed <${stack.join('>, <')}>`);
  return { spans, plain: spans.map((s) => s.text).join(''), errors };
}

/** The first `count` characters of a span list (for the typewriter reveal). */
export function sliceSpans(spans: readonly Span[], count: number): Span[] {
  const out: Span[] = [];
  let left = count;
  for (const s of spans) {
    if (left <= 0) break;
    const chars = [...s.text];
    out.push({ text: chars.slice(0, left).join(''), styles: s.styles });
    left -= chars.length;
  }
  return out;
}

export function charCount(spans: readonly Span[]): number {
  return spans.reduce((n, s) => n + [...s.text].length, 0);
}
