import type { Rng } from '../core/rng';

/** Pure music helpers (testable without WebAudio). */
export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export interface Chord {
  /** MIDI notes, low to high. */
  notes: number[];
  /** Duration in beats. */
  beats: number;
}

/** "Lantern Road" title theme: a warm D major / B minor progression, gently modal. */
export const TITLE_PROGRESSION: Chord[] = [
  { notes: [50, 57, 62, 66, 69], beats: 8 }, // Dmaj  (D A D F# A)
  { notes: [47, 54, 62, 66, 69], beats: 8 }, // Bm(add11-ish)
  { notes: [43, 55, 59, 62, 66], beats: 8 }, // Gmaj7
  { notes: [45, 52, 57, 61, 64], beats: 8 }, // A (sus feel via voicing)
];

/** "Ink and Steel" battle theme: a driving B minor loop, four beats per chord. */
export const BATTLE_PROGRESSION: Chord[] = [
  { notes: [47, 54, 59, 62, 66], beats: 4 }, // Bm
  { notes: [43, 50, 59, 62, 67], beats: 4 }, // G
  { notes: [50, 57, 62, 66, 69], beats: 4 }, // D
  { notes: [45, 52, 61, 64, 69], beats: 4 }, // A
];

/** B minor pentatonic (B D E F# A) for the battle melody. */
export const BATTLE_SCALE = [71, 74, 76, 78, 81, 83, 86, 88];

/** D major pentatonic across two octaves, used by the celesta-like melody. */
export const TITLE_SCALE = [74, 76, 78, 81, 83, 86, 88, 90];

export interface MelodyNote {
  /** Beat offset within the chord. */
  beat: number;
  midi: number;
  velocity: number;
}

/**
 * A sparse, seeded melody for one chord: mostly chord tones, stepwise motion,
 * rests are common so it feels like someone idly picking at a music box.
 */
export function generatePhrase(
  rng: Rng,
  chord: Chord,
  density = 0.45,
  scale: readonly number[] = TITLE_SCALE,
): MelodyNote[] {
  const out: MelodyNote[] = [];
  const chordPcs = new Set(chord.notes.map((n) => n % 12));
  let idx = rng.int(1, scale.length - 3);
  for (let beat = 0; beat < chord.beats; beat += 0.5) {
    const onBeat = beat % 1 === 0;
    if (!rng.chance(onBeat ? density : density * 0.35)) continue;
    idx = Math.max(0, Math.min(scale.length - 1, idx + rng.pick([-2, -1, -1, 0, 1, 1, 2])));
    let midi = scale[idx] as number;
    // Prefer chord tones on strong beats.
    if (beat % 2 === 0 && !chordPcs.has(midi % 12)) {
      const near = scale.filter((n) => chordPcs.has(n % 12));
      if (near.length)
        midi = near.reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a));
    }
    out.push({ beat, midi, velocity: onBeat ? rng.range(0.6, 0.9) : rng.range(0.35, 0.55) });
  }
  return out;
}
