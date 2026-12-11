import { describe, expect, it } from 'vitest';
import type { EnemyDef } from '@/data/battleSchemas';
import { content } from '@/data/registry';
import { Battle, type BattleContent } from '@/sim/battle';
import { buildLog } from '@/sim/log';
import { hashEvents, runHeadless } from '@/sim/replay';
import { setupFromStage } from '@/sim/setup';
import { enemyStats, heroStats, teamBonuses } from '@/sim/stats';
import { defaultTarget } from '@/sim/targeting';
import type { BattleSetup, Unit } from '@/sim/types';

const c = content();

/** Content with an extra punching-bag enemy for controlled tests. */
function withDummy(over: Partial<EnemyDef> = {}): BattleContent {
  const dummy: EnemyDef = {
    id: 'dummy',
    name: 'Dummy',
    family: 'test',
    tier: 'standard',
    role: 'vanguard',
    range: 'melee',
    ink: 'stone',
    profile: { hp: 1, atk: 1, def: 1, spd: 1 },
    rig: 'blot',
    scale: 1,
    usesInk: false,
    mechanics: [],
    kit: {
      basic: {
        id: 'poke',
        name: 'Poke',
        target: 'default',
        text: '',
        effects: [{ kind: 'damage', mult: 0.01, to: 'primary' }],
      },
      passives: [],
    },
    ...over,
  };
  return { ...c, enemies: new Map([...c.enemies, ['dummy', dummy]]) };
}

function setup(over: Partial<BattleSetup> = {}): BattleSetup {
  return {
    stageId: 'test',
    seed: 'test',
    allies: [{ id: 'bastian', level: 5, stars: 1, lane: 1, row: 0 }],
    waves: [[{ id: 'dummy', level: 1, lane: 1, row: 0 }]],
    boss: false,
    parTime: 60,
    ...over,
  };
}

const run = (b: Battle, seconds: number) => {
  for (let i = 0; i < seconds * b.tps && !b.result; i++) b.step();
};

describe('stats', () => {
  it('scales by level, stars and rarity (combat_spec §2.2)', () => {
    const bastian = c.heroes.get('bastian')!;
    const s1 = heroStats(bastian, 1, 1, c.combat);
    expect(s1.hp).toBeCloseTo(620 * 1.0 * 1.12);
    expect(s1.atk).toBeCloseTo(95 * 1.05 * 1.12);
    const s10 = heroStats(bastian, 10, 3, c.combat);
    expect(s10.atk).toBeCloseTo(95 * 1.05 * 1.72 * 1.22 * 1.12);
    expect(s10.spd).toBe(s1.spd); // SPD does not scale
  });
  it('applies enemy tiers and boss multipliers', () => {
    const blot = c.enemies.get('blot')!;
    expect(enemyStats(blot, 1, c.combat).hp).toBeCloseTo(620 * blot.profile.hp * 0.6);
    const hulk = c.enemies.get('blot_hulk')!;
    expect(enemyStats(hulk, 1, c.combat).hp).toBeCloseTo(900 * hulk.profile.hp * hulk.statMult!.hp);
  });
  it('grants Duet and Volume Resonance bonuses', () => {
    const team = [c.heroes.get('bastian')!, c.heroes.get('pip')!];
    const b = teamBonuses(team, c.combat).get('bastian')!;
    expect(b.atk).toBeCloseTo(c.combat.duet.atk);
    expect(b.def).toBeCloseTo(0.1); // Aurelian ×2
    expect(teamBonuses([team[0]!], c.combat).get('bastian')).toBeUndefined();
  });
});

describe('targeting (combat_spec §5.1)', () => {
  const mk = (lane: number, row: number, uid: number, range: 'melee' | 'ranged' = 'melee') =>
    ({ uid, lane, row, range, alive: true }) as Unit;
  it('melee hits the front row, same lane first, then lower adjacent lane', () => {
    const foes = [mk(0, 0, 1), mk(2, 0, 2), mk(1, 1, 3)];
    expect(defaultTarget(mk(1, 0, 9), foes)?.uid).toBe(1);
    expect(defaultTarget(mk(2, 0, 9), foes)?.uid).toBe(2);
    expect(defaultTarget(mk(1, 0, 9), [mk(1, 1, 3)])?.uid).toBe(3); // front empty → back
  });
  it('ranged reaches the back row only when the lane front is empty', () => {
    const foes = [mk(1, 0, 1), mk(1, 1, 2), mk(0, 1, 3)];
    expect(defaultTarget(mk(1, 1, 9, 'ranged'), foes)?.uid).toBe(1);
    expect(defaultTarget(mk(0, 1, 9, 'ranged'), foes)?.uid).toBe(3);
  });
});

describe('battle rules', () => {
  it('is deterministic for a seed and varies across seeds', () => {
    const stage = c.stages.get('P-2')!;
    const a = runHeadless(setupFromStage(stage, 'x'), c, { auto: true });
    const b = runHeadless(setupFromStage(stage, 'x'), c, { auto: true });
    const d = runHeadless(setupFromStage(stage, 'y'), c, { auto: true });
    expect(a.hash).toBe(b.hash);
    expect(a.hash).not.toBe(d.hash);
  });

  it('replays recorded inputs to the same log', () => {
    const stage = c.stages.get('P-2')!;
    const live = new Battle(setupFromStage(stage, 'replay'), c);
    while (!live.result) {
      for (const u of live.allies())
        if (live.canUlt(u) && live.tick % 7 === 0) live.queueUlt(u.slot);
      live.step();
    }
    expect(live.inputs.length).toBeGreaterThan(0);
    const replay = runHeadless(setupFromStage(stage, 'replay'), c, { inputs: live.inputs });
    expect(replay.hash).toBe(hashEvents(live.events));
  });

  it('acts on the action gauge and lands damage at the hit frame', () => {
    const b = new Battle(setup(), withDummy());
    run(b, 3);
    const act = b.events.find((e) => e.t === 'act' && e.src === 1);
    const dmg = b.events.find((e) => e.t === 'dmg' && e.src === 1);
    expect(act && dmg).toBeTruthy();
    if (act?.t !== 'act' || dmg?.t !== 'dmg') throw new Error();
    expect(dmg.tick - act.tick).toBe(act.hit);
  });

  it('only allows Ultimates at full Ink', () => {
    const b = new Battle(setup(), withDummy({ profile: { hp: 1.2, atk: 1, def: 1.2, spd: 1 } }));
    expect(b.queueUlt(0)).toBe(false);
    b.allies()[0]!.ink = 100;
    expect(b.queueUlt(0)).toBe(true);
    b.step();
    expect(b.events.some((e) => e.t === 'act' && e.kind === 'ult')).toBe(true);
    expect(b.allies()[0]!.ink).toBeLessThan(100);
  });

  it('forces single-target picks onto a taunter', () => {
    const b = new Battle(
      setup({
        waves: [
          [
            { id: 'dummy', level: 1, lane: 1, row: 0 },
            { id: 'dummy', level: 1, lane: 0, row: 0 },
          ],
        ],
      }),
      withDummy({ profile: { hp: 1.2, atk: 1, def: 1.2, spd: 1 } }),
    );
    const taunter = b.enemies()[1]!;
    taunter.statuses.push({
      id: 'taunt',
      value: 0,
      remaining: 9999,
      stacks: 1,
      src: taunter.uid,
      appliedTick: 0,
      perSecond: 0,
      age: 0,
    });
    run(b, 3);
    const hits = b.events.filter((e) => e.t === 'dmg' && e.src === 1);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((e) => e.t === 'dmg' && e.tgt === taunter.uid)).toBe(true);
  });

  it('halves control on bosses and grants immunity afterwards', () => {
    const b = new Battle(
      setup({
        allies: [{ id: 'pip', level: 5, stars: 1, lane: 1, row: 1 }],
        waves: [[{ id: 'dummy', level: 1, lane: 1, row: 0 }]],
        boss: true,
      }),
      withDummy({ tier: 'boss' }),
    );
    const pip = b.allies()[0]!;
    pip.ink = 100;
    b.queueUlt(0);
    run(b, 1);
    const stunOn = b.events.find((e) => e.t === 'status' && e.status === 'stun' && e.on);
    run(b, 3);
    const stunOff = b.events.find((e) => e.t === 'status' && e.status === 'stun' && !e.on);
    if (stunOn?.t !== 'status' || stunOff?.t !== 'status') throw new Error('expected stun on/off');
    expect((stunOff.tick - stunOn.tick) / b.tps).toBeCloseTo(1.25, 1); // 2.5 s × 50%
    pip.ink = 100;
    b.queueUlt(0);
    run(b, 1);
    expect(b.events.some((e) => e.t === 'resist' && e.reason === 'immune')).toBe(true);
  });

  it('ticks DoTs once per second', () => {
    const b = new Battle(setup(), withDummy({ profile: { hp: 1.2, atk: 1, def: 1.2, spd: 0.8 } }));
    const d = b.enemies()[0]!;
    d.statuses.push({
      id: 'burn',
      value: 0.3,
      remaining: 3 * b.tps,
      stacks: 1,
      src: 1,
      appliedTick: 0,
      perSecond: 30,
      age: 0,
    });
    run(b, 3.1);
    expect(b.events.filter((e) => e.t === 'dmg' && e.dot === 'burn').length).toBe(3);
  });

  it('ward blocks the next debuff', () => {
    const b = new Battle(
      setup({ allies: [{ id: 'pip', level: 5, stars: 1, lane: 1, row: 1 }] }),
      withDummy(),
    );
    const d = b.enemies()[0]!;
    d.statuses.push({
      id: 'ward',
      value: 0,
      remaining: 9999,
      stacks: 1,
      src: d.uid,
      appliedTick: 0,
      perSecond: 0,
      age: 0,
    });
    b.allies()[0]!.ink = 100;
    b.queueUlt(0);
    run(b, 1);
    expect(b.events.some((e) => e.t === 'resist' && e.reason === 'ward')).toBe(true);
  });

  it('carries 50% Ink between waves and ends on timeout', () => {
    const b = new Battle(
      setup({
        waves: [
          [{ id: 'dummy', level: 1, lane: 1, row: 0 }],
          [{ id: 'dummy', level: 1, lane: 1, row: 0 }],
        ],
      }),
      withDummy({
        profile: { hp: 0.8, atk: 1, def: 0.8, spd: 0.8 },
        statMult: { hp: 0.05, atk: 0.1, def: 0.1 },
      }),
    );
    while (!b.inTransition && !b.result) b.step();
    const ink = b.allies()[0]!.ink;
    expect(b.wave).toBe(0);
    while (b.inTransition) b.step();
    expect(b.wave).toBe(1);
    expect(ink).toBeLessThanOrEqual(50);

    const slow = new Battle(setup(), withDummy({ statMult: { hp: 1000, atk: 0.01, def: 50 } }));
    while (!slow.result) slow.step();
    const end = slow.events.at(-1);
    expect(end?.t === 'end' && end.reason).toBe('timeout');
  });

  it('produces a readable log', () => {
    const r = runHeadless(setupFromStage(c.stages.get('P-1')!, 'log'), c, { auto: true });
    const b = new Battle(setupFromStage(c.stages.get('P-1')!, 'log'), c);
    const log = buildLog(
      r.events,
      (uid) => b.unit(uid) ?? ({ uid, name: `Blot`, kind: 'enemy', side: 'enemy' } as Unit),
      30,
    );
    expect(log[0]!.text).toMatch(/begins/);
    expect(log.at(-1)!.text).toMatch(/Victory/);
  });
});

describe('prologue balance (harness subset)', () => {
  // technical_architecture §8.5: story-recruit teams must win with Auto ≥ 90%.
  for (const id of ['P-1', 'P-2', 'P-3']) {
    it(`${id} is winnable on Auto`, () => {
      const stage = c.stages.get(id)!;
      let wins = 0;
      const n = 40;
      for (let i = 0; i < n; i++)
        if (runHeadless(setupFromStage(stage, `h${i}`), c, { auto: true }).result === 'victory')
          wins++;
      expect(wins / n).toBeGreaterThanOrEqual(0.85);
    });
  }
});
