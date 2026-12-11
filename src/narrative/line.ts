/**
 * `SPEAKER: text` lines (narrative_systems_spec.md §2.1). The speaker id is the character id in
 * upper case; NARRATOR or no prefix is narration.
 */
export interface ParsedLine {
  speaker: string | null;
  text: string;
}

const SPEAKER = /^([A-Z][A-Z0-9_]*):\s*(.*)$/s;

export function parseLine(raw: string): ParsedLine {
  const line = raw.trim();
  const m = SPEAKER.exec(line);
  if (!m) return { speaker: null, text: line };
  const id = m[1]!.toLowerCase();
  return { speaker: id === 'narrator' ? null : id, text: m[2]!.trim() };
}
