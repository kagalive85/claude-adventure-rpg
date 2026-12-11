import { describe, expect, it } from 'vitest';
import { parseLine } from '../src/narrative/line';
import { charCount, parseMarkup, sliceSpans } from '../src/narrative/markup';
import { StoryRunner } from '../src/narrative/runner';
import { parseChoiceTags, parseTag } from '../src/narrative/tags';
import { validateStory } from '../src/narrative/validate';
import { compileInk } from '../tools/vite/inkPlugin';
import prologue from '../content/story/prologue.ink';

describe('markup', () => {
  it('parses whitelisted styles and nesting', () => {
    const m = parseMarkup('a <i>b <b>c</b></i> d');
    expect(m.plain).toBe('a b c d');
    expect(m.spans).toEqual([
      { text: 'a ', styles: [] },
      { text: 'b ', styles: ['i'] },
      { text: 'c', styles: ['i', 'b'] },
      { text: ' d', styles: [] },
    ]);
    expect(m.errors).toEqual([]);
  });
  it('keeps unknown tags literal and reports them', () => {
    const m = parseMarkup('x <blink>y</blink>');
    expect(m.plain).toBe('x <blink>y</blink>');
    expect(m.errors.length).toBe(2);
    expect(parseMarkup('<i>open').errors).toEqual(['unclosed <i>']);
  });
  it('slices spans for the typewriter', () => {
    const { spans } = parseMarkup('ab<i>cd</i>e');
    expect(charCount(spans)).toBe(5);
    expect(sliceSpans(spans, 3)).toEqual([
      { text: 'ab', styles: [] },
      { text: 'c', styles: ['i'] },
    ]);
  });
});

describe('tags', () => {
  it('parses commands', () => {
    expect(parseTag('enter: orrin@R:smug')).toEqual({
      ok: true,
      cmd: { k: 'enter', id: 'orrin', pos: 'R', expr: 'smug' },
    });
    expect(parseTag('stage: ilse@L:happy orrin@R')).toEqual({
      ok: true,
      cmd: {
        k: 'stage',
        actors: [
          { id: 'ilse', pos: 'L', expr: 'happy' },
          { id: 'orrin', pos: 'R' },
        ],
      },
    });
    expect(parseTag('pause: 0.6')).toEqual({ ok: true, cmd: { k: 'pause', sec: 0.6 } });
    expect(parseTag('recap: hello: world')).toEqual({
      ok: true,
      meta: { key: 'recap', value: 'hello: world' },
    });
    expect(parseTag('weather: hail').ok).toBe(false);
    expect(parseTag('bogus: 1').ok).toBe(false);
  });
  it('parses choice tags', () => {
    expect(
      parseChoiceTags(['tone: warm', 'affinity: pip+15, bastian-5', 'flag: set:kind']),
    ).toEqual({
      tone: 'warm',
      affinity: [
        { hero: 'pip', amount: 15 },
        { hero: 'bastian', amount: -5 },
      ],
      flags: ['kind'],
      errors: [],
    });
  });
  it('parses speakers', () => {
    expect(parseLine('ILSE: Hi: there')).toEqual({ speaker: 'ilse', text: 'Hi: there' });
    expect(parseLine('NARRATOR: Once.')).toEqual({ speaker: null, text: 'Once.' });
    expect(parseLine('Plain: narration')).toEqual({ speaker: null, text: 'Plain: narration' });
  });
});

const TEST_INK = `
VAR mood = ""
=== s_test ===
# recap: A test scene.
# bg: pale_shore
ILSE: Hello <i>there</i>. # expr: happy
# shake: light
SMUDGE: …!?
* [Warm #tone: warm #affinity: pip+5]
  ~ mood = "warm"
  ILSE: Thanks.
* [Wry #tone: wry]
  ~ mood = "wry"
- Narration ends it.
-> END
`;

describe('StoryRunner', () => {
  it('steps lines, folds tag-only lines, and reports choices', () => {
    const r = new StoryRunner(compileInk(TEST_INK));
    expect(r.knots()).toContain('s_test');
    expect(r.recap('s_test')).toBe('A test scene.');
    r.start('s_test');
    const a = r.next();
    expect(a).toMatchObject({ t: 'line', speaker: 'ilse', plain: 'Hello there.' });
    if (a.t !== 'line') throw new Error();
    expect(a.commands).toEqual([
      { k: 'bg', id: 'pale_shore' },
      { k: 'expr', expr: 'happy' },
    ]);
    const b = r.next();
    expect(b).toMatchObject({
      t: 'line',
      speaker: 'smudge',
      commands: [{ k: 'shake', strength: 'light' }],
    });
    const c = r.next();
    expect(c.t).toBe('choices');
    if (c.t !== 'choices') throw new Error();
    expect(c.choices.map((x) => x.text)).toEqual(['Warm', 'Wry']);
    expect(c.choices[0]!.meta.affinity).toEqual([{ hero: 'pip', amount: 5 }]);
    r.choose(0);
    expect(r.next()).toMatchObject({ speaker: 'ilse', plain: 'Thanks.' });
    expect(r.next()).toMatchObject({ speaker: null, plain: 'Narration ends it.' });
    expect(r.next().t).toBe('end');
    expect(r.vars()).toEqual({ mood: 'warm' });
  });

  it('restores saved variables and gives stable line keys', () => {
    const json = compileInk(TEST_INK);
    const a = new StoryRunner(json);
    a.start('s_test', { mood: 'wry', unknown: 1 });
    expect(a.vars()).toEqual({ mood: 'wry' });
    const k1 = (a.next() as { key: string }).key;
    const b = new StoryRunner(json);
    b.start('s_test');
    expect((b.next() as { key: string }).key).toBe(k1);
  });

  it('plays every prologue scene to the end, always taking the first choice', () => {
    const r = new StoryRunner(prologue);
    const scenes = r.knots().filter((k) => k.startsWith('s_p'));
    expect(scenes.length).toBeGreaterThanOrEqual(8);
    for (const knot of scenes) {
      r.start(knot);
      let lines = 0;
      for (let i = 0; i < 500; i++) {
        const beat = r.next();
        if (beat.t === 'end') break;
        if (beat.t === 'choices') r.choose(0);
        else lines++;
      }
      expect(lines, knot).toBeGreaterThan(5);
      expect(r.recap(knot), knot).toBeTruthy();
    }
  });
});

describe('validateStory', () => {
  const base = {
    characters: {
      ilse: { name: 'Ilse', rig: 'ilse', color: '#3c4a9e' },
      pip: { name: 'Pip', rig: 'pip', color: '#6e9b5a' },
    },
    chapters: [
      {
        id: 'prologue',
        title: 'P',
        nodes: [
          { id: 'A', kind: 'scene', title: 'A', scene: 's_a' },
          { id: 'X-1', kind: 'stage' },
        ],
      },
    ],
    stages: [{ id: 'X-1', preScene: 's_b' }],
    barks: { pip: { ult: ['Not important?!'] } },
    heroIds: ['pip'],
    backgroundIds: ['stacks'],
    expressionsFor: (rig: string) =>
      rig === 'ilse' || rig === 'pip' ? ['neutral', 'happy'] : undefined,
    secrets: {
      order: ['prologue', 'ch3'],
      secrets: [{ id: 'S-01', what: 'x', from: 'ch3', terms: ['Redactor'] }],
    },
  };
  const ok = `=== s_a ===
# recap: A thing happened. # bg: stacks
ILSE: Hello. # enter: ilse@L:happy
* [Be nice. #tone: warm #affinity: pip+5]
    ILSE: Nice.
- PIP: Fine. # expr: neutral
-> END
=== s_b ===
# recap: Another.
Narration with <i>style</i>.
-> END
`;

  it('accepts a well-formed story', () => {
    expect(validateStory({ ...base, stories: { 't.ink': ok } })).toEqual([]);
  });

  it('reports bad speakers, tags, expressions, length, markup, refs and secrets', () => {
    const bad = `=== s_a ===
# bg: nowhere
BOB: Who am I?
ILSE: Hi. # expr: furious # sfx: kazoo # music: polka # weather: hail
ILSE: <glow>bad</glow>
ILSE: ${'x'.repeat(230)}
* Unbracketed choice
* [Pick #sfx: confirm]
NARRATOR: They called him the Redactor.
-> END
=== s_orphan ===
# recap: r
Lonely.
-> END
`;
    const errs = validateStory({
      ...base,
      chapters: [
        {
          id: 'prologue',
          title: 'P',
          nodes: [
            { id: 'A', kind: 'scene', title: 'A', scene: 's_a' },
            { id: 'Z', kind: 'scene', title: 'Z', scene: 's_missing' },
          ],
        },
      ],
      barks: { ghost: { ult: ['Boo'] } },
      stories: { 't.ink': bad },
    }).join('\n');
    for (const want of [
      'unknown background "nowhere"',
      'unknown speaker "BOB"',
      'ilse has no expression "furious"',
      'unknown sfx "kazoo"',
      'unknown music "polka"',
      'unknown weather "hail"',
      'glow',
      'chars (max 220)',
      'choices must put their text in [brackets]',
      'is not a choice tag',
      'mentions "Redactor" before S-01',
      'scene "s_missing" does not exist',
      'scene "s_a" has no # recap:',
      'scene "s_orphan" is not used',
      'barks ghost: unknown hero',
    ])
      expect(errs).toContain(want);
  });
});
