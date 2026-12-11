import { Rng } from '../core/rng';
import type { Settings } from '../core/save/schema';
import {
  BATTLE_PROGRESSION,
  BATTLE_SCALE,
  generatePhrase,
  midiToHz,
  MYSTERY_PROGRESSION,
  MYSTERY_SCALE,
  QUIET_PROGRESSION,
  QUIET_SCALE,
  TITLE_PROGRESSION,
  TITLE_SCALE,
  WHITE_PROGRESSION,
  WHITE_SCALE,
  type Chord,
} from './theory';

interface TrackDef {
  bpm: number;
  progression: Chord[];
  scale: readonly number[];
  /** Melody note density (0..1). */
  density: number;
  drums?: boolean;
  /** Pad level multiplier. */
  pad?: number;
}

const TRACKS: Record<TrackName, TrackDef> = {
  title: { bpm: 66, progression: TITLE_PROGRESSION, scale: TITLE_SCALE, density: 0.4 },
  hub: { bpm: 72, progression: TITLE_PROGRESSION, scale: TITLE_SCALE, density: 0.55 },
  battle: {
    bpm: 112,
    progression: BATTLE_PROGRESSION,
    scale: BATTLE_SCALE,
    density: 0.6,
    drums: true,
  },
  quiet: { bpm: 58, progression: QUIET_PROGRESSION, scale: QUIET_SCALE, density: 0.32 },
  mystery: {
    bpm: 54,
    progression: MYSTERY_PROGRESSION,
    scale: MYSTERY_SCALE,
    density: 0.22,
    pad: 1.2,
  },
  white: { bpm: 40, progression: WHITE_PROGRESSION, scale: WHITE_SCALE, density: 0.05, pad: 1.4 },
};

import type { SfxName, TrackName } from './names';
export type { SfxName, TrackName } from './names';

/**
 * Fully procedural audio (decision Q-01): every sound is synthesised with WebAudio.
 * The engine is inert until `unlock()` is called from a user gesture (autoplay policy).
 */
export class AudioEngine {
  private ctx: AudioContext | undefined;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private reverb!: ConvolverNode;
  private noiseBuffer!: AudioBuffer;
  private musicTimer: ReturnType<typeof setInterval> | undefined;
  private musicGain: GainNode | undefined;
  private volumes = { master: 0.8, music: 0.6, sfx: 0.8 };

  get ready(): boolean {
    return this.ctx !== undefined && this.ctx.state === 'running';
  }

  /** Must be called from a user gesture handler. Safe to call repeatedly. */
  async unlock(): Promise<void> {
    if (typeof AudioContext === 'undefined') return;
    if (!this.ctx) this.build(new AudioContext({ latencyHint: 'interactive' }));
    if (this.ctx!.state === 'suspended') await this.ctx!.resume();
  }

  applySettings(s: Settings): void {
    this.volumes = { master: s.masterVolume, music: s.musicVolume, sfx: s.sfxVolume };
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.volumes.master, t, 0.05);
    this.musicBus.gain.setTargetAtTime(this.volumes.music * 0.5, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(this.volumes.sfx, t, 0.05);
  }

  private build(ctx: AudioContext): void {
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);

    // Generated reverb: exponentially decaying stereo noise impulse ("a big quiet library").
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.makeImpulse(3.2, 2.4);
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    this.reverb.connect(wet).connect(this.master);

    // One second of white noise reused by percussive SFX.
    this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const ch = this.noiseBuffer.getChannelData(0);
    const rng = new Rng('noise');
    for (let i = 0; i < ch.length; i++) ch[i] = rng.next() * 2 - 1;

    this.applySettings({
      masterVolume: this.volumes.master,
      musicVolume: this.volumes.music,
      sfxVolume: this.volumes.sfx,
    } as Settings);
  }

  private makeImpulse(seconds: number, decay: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    const rng = new Rng('impulse');
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (rng.next() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  // ---------------------------------------------------------------- SFX

  play(name: SfxName): void {
    if (!this.ready) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime + 0.005;
    switch (name) {
      case 'hover':
        this.blip(t, 1760, 0.025, 0.05, 'sine');
        break;
      case 'click': // quill tap: tiny noise tick + soft wooden blip
        this.noise(t, 0.03, 4000, 0.18, 'highpass');
        this.blip(t, 660, 0.06, 0.12, 'triangle');
        break;
      case 'confirm': // two-note music-box chime
        this.chime(t, 81, 0.25);
        this.chime(t + 0.09, 86, 0.25);
        break;
      case 'back':
        this.chime(t, 81, 0.18);
        this.chime(t + 0.08, 76, 0.18);
        break;
      case 'pageTurn': // band-passed noise swept upward = paper
        this.noise(t, 0.32, 1200, 0.22, 'bandpass', 3800);
        break;
      case 'error':
        this.blip(t, 110, 0.18, 0.3, 'sine', 70);
        break;
      case 'hit': // ink slap: short thump + papery burst
        this.blip(t, 180, 0.08, 0.22, 'sine', 70);
        this.noise(t, 0.07, 2200, 0.16, 'bandpass', 900);
        break;
      case 'crit':
        this.blip(t, 220, 0.12, 0.3, 'triangle', 60);
        this.noise(t, 0.12, 5000, 0.2, 'highpass');
        this.chime(t + 0.02, 93, 0.12);
        break;
      case 'heal':
        this.chime(t, 86, 0.12);
        this.chime(t + 0.07, 90, 0.1);
        break;
      case 'ultReady':
        this.chime(t, 83, 0.16);
        this.chime(t + 0.06, 88, 0.14);
        this.chime(t + 0.12, 95, 0.12);
        break;
      case 'ult': // rising whoosh into a bright strike
        this.noise(t, 0.45, 400, 0.25, 'bandpass', 6000);
        this.blip(t + 0.4, 110, 0.35, 0.35, 'sawtooth', 40);
        this.chime(t + 0.42, 90, 0.2);
        break;
      case 'death': // a page tearing away
        this.noise(t, 0.4, 3000, 0.2, 'bandpass', 600);
        this.blip(t, 300, 0.4, 0.08, 'sine', 120);
        break;
      case 'telegraph':
        this.blip(t, 147, 0.25, 0.18, 'square', 140);
        this.blip(t + 0.3, 147, 0.25, 0.18, 'square', 140);
        break;
      case 'victory':
        [74, 78, 81, 86].forEach((m, i) => this.chime(t + i * 0.12, m, 0.22));
        break;
      case 'defeat':
        [69, 65, 62].forEach((m, i) => this.chime(t + i * 0.25, m, 0.18));
        break;
      case 'bell': // a chapel bell: low fundamental and a hum a fifth above
        this.chime(t, 57, 0.32);
        this.chime(t + 0.01, 64, 0.1);
        this.blip(t, 110, 2.2, 0.08, 'sine');
        break;
    }
  }

  private envGain(t: number, attack: number, dur: number, peak: number, dest: AudioNode): GainNode {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(dest);
    return g;
  }

  private blip(
    t: number,
    hz: number,
    dur: number,
    peak: number,
    type: OscillatorType,
    endHz?: number,
  ) {
    const o = this.ctx!.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(hz, t);
    if (endHz) o.frequency.exponentialRampToValueAtTime(endHz, t + dur);
    o.connect(this.envGain(t, 0.004, dur, peak, this.sfxBus));
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private chime(t: number, midi: number, peak: number) {
    const ctx = this.ctx!;
    const dur = 1.1;
    const g = this.envGain(t, 0.003, dur, peak, this.sfxBus);
    g.connect(this.reverb);
    // Fundamental plus an inharmonic partial gives a bell-ish music-box tone.
    for (const [mult, amp] of [
      [1, 1],
      [2.76, 0.25],
      [5.4, 0.08],
    ] as const) {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      og.gain.value = amp;
      o.frequency.value = midiToHz(midi) * mult;
      o.connect(og).connect(g);
      o.start(t);
      o.stop(t + dur);
    }
  }

  private noise(
    t: number,
    dur: number,
    hz: number,
    peak: number,
    type: BiquadFilterType,
    endHz?: number,
  ) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(hz, t);
    if (endHz) f.frequency.exponentialRampToValueAtTime(endHz, t + dur);
    f.Q.value = 0.8;
    src.connect(f).connect(this.envGain(t, 0.01, dur, peak, this.sfxBus));
    src.start(t, new Rng(`n${t}`).range(0, 0.6));
    src.stop(t + dur + 0.02);
  }

  // ---------------------------------------------------------------- Music

  /** Start a generative track; crossfades from any current track. */
  playMusic(track: TrackName): void {
    if (!this.ready) return;
    this.stopMusic(1.5);
    const ctx = this.ctx!;
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, ctx.currentTime);
    bus.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 3);
    bus.connect(this.musicBus);
    bus.connect(this.reverb);
    this.musicGain = bus;

    const def = TRACKS[track];
    const beat = 60 / def.bpm;
    const rng = new Rng(`music:${track}:${Math.floor(ctx.currentTime)}`);
    let chordIndex = 0;
    let nextChordAt = ctx.currentTime + 0.2;

    // Lookahead scheduler: queue one chord's worth of audio ahead of time.
    const schedule = () => {
      while (nextChordAt < ctx.currentTime + 2) {
        const chord = def.progression[chordIndex % def.progression.length] as Chord;
        this.pad(bus, nextChordAt, chord, chord.beats * beat, def.pad ?? 1);
        for (const n of generatePhrase(rng, chord, def.density, def.scale))
          this.musicBoxNote(bus, nextChordAt + n.beat * beat, n.midi, n.velocity);
        if (def.drums) this.drums(bus, nextChordAt, chord.beats, beat);
        nextChordAt += chord.beats * beat;
        chordIndex++;
      }
    };
    schedule();
    this.musicTimer = setInterval(schedule, 250);
  }

  stopMusic(fade = 1): void {
    if (this.musicTimer !== undefined) clearInterval(this.musicTimer);
    this.musicTimer = undefined;
    const g = this.musicGain;
    if (g && this.ctx) {
      const t = this.ctx.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + fade);
      setTimeout(() => g.disconnect(), (fade + 0.2) * 1000);
    }
    this.musicGain = undefined;
  }

  /** Soft frame-drum pulse for battle: low thumps on 1 and 3, a brushed tick on the off-beats. */
  private drums(dest: AudioNode, t: number, beats: number, beat: number) {
    const ctx = this.ctx!;
    for (let i = 0; i < beats; i++) {
      const at = t + i * beat;
      if (i % 2 === 0) {
        const o = ctx.createOscillator();
        o.frequency.setValueAtTime(95, at);
        o.frequency.exponentialRampToValueAtTime(42, at + 0.25);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.32, at + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
        o.connect(g).connect(dest);
        o.start(at);
        o.stop(at + 0.32);
      }
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 6000;
      const g = ctx.createGain();
      const off = at + beat / 2;
      g.gain.setValueAtTime(0.0001, off);
      g.gain.exponentialRampToValueAtTime(0.05, off + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, off + 0.06);
      src.connect(f).connect(g).connect(dest);
      src.start(off, (i * 0.137) % 0.5);
      src.stop(off + 0.08);
    }
  }

  /** Warm detuned pad: two slightly detuned triangles per note through a slow lowpass. */
  private pad(dest: AudioNode, t: number, chord: Chord, dur: number, level = 1) {
    const ctx = this.ctx!;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(500, t);
    f.frequency.linearRampToValueAtTime(1400, t + dur * 0.5);
    f.frequency.linearRampToValueAtTime(600, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.06 * level, t + dur * 0.3);
    g.gain.setValueAtTime(0.06 * level, t + dur * 0.7);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 1.2);
    f.connect(g).connect(dest);
    for (const n of chord.notes)
      for (const detune of [-6, 7]) {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = midiToHz(n);
        o.detune.value = detune;
        o.connect(f);
        o.start(t);
        o.stop(t + dur + 1.3);
      }
  }

  private musicBoxNote(dest: AudioNode, t: number, midi: number, vel: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09 * vel, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    g.connect(dest);
    for (const [mult, amp] of [
      [1, 1],
      [3.01, 0.12],
    ] as const) {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      og.gain.value = amp;
      o.type = 'sine';
      o.frequency.value = midiToHz(midi) * mult;
      o.connect(og).connect(g);
      o.start(t);
      o.stop(t + 1.7);
    }
  }
}

export const audio = new AudioEngine();
