import { describe, expect, it } from 'vitest';
import { content } from '../src/data/registry';
import { BarkTableSchema } from '../src/data/storySchemas';
import { BARK_COOLDOWN, BARK_DURATION, BarkDirector } from '../src/narrative/barks';
import type { BattleEvent } from '../src/sim/events';
import type { Unit } from '../src/sim/types';

function unit(
  uid: number,
  defId: string,
  side: Unit['side'] = 'ally',
  kind: Unit['kind'] = 'hero',
): Unit {
  return { uid, defId, side, kind, hp: 100, maxHp: 100, alive: true } as Unit;
}

const tables = new Map([
  [
    'a',
    BarkTableSchema.parse({
      battleStart: ['A start'],
      skill: ['A skill 1', 'A skill 2'],
      ult: ['A ULT'],
      kill: ['A kill'],
      lowHp: ['A ow'],
      allyDown: ['A mourns'],
      victory: ['A wins'],
      defeat: ['A loses'],
      duet: { b: [['A to B', 'B to A']] },
    }),
  ],
  ['b', BarkTableSchema.parse({ battleStart: ['B start'], ult: ['B ULT'], kill: ['B kill'] })],
]);

function setup(rolls: number[] = []) {
  const units = [unit(1, 'a'), unit(2, 'b'), unit(3, 'slime', 'enemy', 'enemy')];
  const world = { units, unit: (uid: number) => units.find((u) => u.uid === uid) };
  let i = 0;
  const rng = () => (i < rolls.length ? rolls[i++]! : 0.99);
  return { units, director: new BarkDirector(tables, world, rng) };
}

const act = (src: number, kind: 'basic' | 'skill' | 'ult'): BattleEvent => ({
  t: 'act',
  tick: 0,
  src,
  kind,
  action: kind,
  name: kind,
  target: 3,
  cast: 1,
  hit: 1,
});

describe('BarkDirector', () => {
  it('opens with a duet when the roll allows and both partners are fielded', () => {
    const { director } = setup([0.1, 0, 0]);
    director.handle([{ t: 'start', tick: 0, allies: [1, 2] }]);
    expect(director.active.map((b) => b.text)).toEqual(['A to B']);
    director.update(BARK_DURATION + 0.01);
    expect(director.active.map((b) => b.text)).toEqual(['B to A']);
    expect(director.active[0]!.uid).toBe(2);
  });

  it('otherwise one hero says a battle-start line', () => {
    const { director } = setup([0.9, 0]);
    director.handle([{ t: 'start', tick: 0, allies: [1, 2] }]);
    expect(director.active).toHaveLength(1);
    expect(director.active[0]!.text).toBe('A start');
  });

  it('applies the global cooldown and one bark per side, but Ults always play', () => {
    const { director } = setup([0.9, 0, 0.1, 0]);
    director.handle([{ t: 'start', tick: 0, allies: [1, 2] }]);
    director.handle([act(1, 'skill')]);
    expect(director.active.map((b) => b.text)).toEqual(['A start']);
    director.handle([act(2, 'ult')]);
    expect(director.active.map((b) => b.text)).toEqual(['B ULT']);
    director.update(BARK_DURATION + 0.01);
    expect(director.active).toHaveLength(0);
    // Still inside the 4 s cooldown.
    director.handle([{ t: 'death', tick: 0, uid: 3, killer: 1 }]);
    expect(director.active).toHaveLength(0);
    director.update(BARK_COOLDOWN);
    const { director: d2 } = setup();
    d2.handle([{ t: 'death', tick: 0, uid: 3, killer: 1 }]);
    expect(d2.active[0]!.text).toBe('A kill');
  });

  it('says a low-HP line once per unit, and drops a dead unit’s bubble', () => {
    const { director, units } = setup();
    units[0]!.hp = 20;
    const hit: BattleEvent = {
      t: 'dmg',
      tick: 0,
      src: 3,
      tgt: 1,
      amount: 5,
      absorbed: 0,
      crit: false,
      adv: 0,
    };
    director.handle([hit]);
    expect(director.active[0]!.text).toBe('A ow');
    director.update(BARK_COOLDOWN + 1);
    director.handle([hit]);
    expect(director.active).toHaveLength(0);
    director.handle([act(1, 'ult')]);
    units[0]!.alive = false;
    director.handle([{ t: 'death', tick: 0, uid: 1, killer: 3 }]);
    expect(director.active.find((b) => b.uid === 1)).toBeUndefined();
  });

  it('barks on victory even inside the cooldown, and never repeats a line twice in a row', () => {
    const { director } = setup([0.9, 0]);
    director.handle([{ t: 'start', tick: 0, allies: [1, 2] }]);
    director.handle([
      {
        t: 'end',
        tick: 0,
        result: 'victory',
        reason: 'cleared',
        stars: [true, true, true],
        mvp: 1,
      },
    ]);
    expect(director.active.map((b) => b.text)).toEqual(['A wins']);

    const seen: string[] = [];
    const { director: d } = setup(Array(40).fill(0.1));
    for (let i = 0; i < 6; i++) {
      d.handle([act(1, 'skill')]);
      seen.push(d.active[0]!.text);
      d.update(BARK_COOLDOWN + 1);
    }
    for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1]);
  });

  it('shipped bark tables cover every Prologue hero', () => {
    const { barks, heroes } = content();
    for (const id of ['bastian', 'pip']) {
      expect(heroes.has(id)).toBe(true);
      expect(barks.get(id)!.ult.length).toBeGreaterThan(0);
    }
  });
});
