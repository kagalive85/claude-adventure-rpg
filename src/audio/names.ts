/** Sound and track names, without WebAudio, so content validation can check them in Node. */
export const SFX_NAMES = [
  'hover',
  'click',
  'confirm',
  'back',
  'pageTurn',
  'error',
  'hit',
  'crit',
  'heal',
  'ultReady',
  'ult',
  'death',
  'telegraph',
  'victory',
  'defeat',
  'bell',
] as const;
export type SfxName = (typeof SFX_NAMES)[number];

export const TRACK_NAMES = ['title', 'hub', 'battle', 'quiet', 'mystery', 'white'] as const;
export type TrackName = (typeof TRACK_NAMES)[number];
/** Scene `music:` values: a track, or `none` for silence. */
export const MUSIC_KEYS = [...TRACK_NAMES, 'none'] as const;

export const isSfxName = (s: string): s is SfxName => (SFX_NAMES as readonly string[]).includes(s);
export const isTrackName = (s: string): s is TrackName =>
  (TRACK_NAMES as readonly string[]).includes(s);
