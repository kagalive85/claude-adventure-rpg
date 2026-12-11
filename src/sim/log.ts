import type { BattleEvent } from './events';
import type { Unit } from './types';

/**
 * Readable battle log lines from the event stream (combat_spec.md §11 "why did I lose").
 * Pure; the UI renders the result. Plain English for now; strings move to i18n with the log UI pass.
 */
export interface LogLine {
  tick: number;
  time: string;
  text: string;
  kind: 'act' | 'dmg' | 'heal' | 'status' | 'death' | 'wave' | 'info' | 'end';
  side?: 'ally' | 'enemy';
}

const STATUS_NAMES: Record<string, string> = {
  atkUp: 'ATK Up',
  atkDown: 'ATK Down',
  defUp: 'DEF Up',
  defDown: 'DEF Down',
  spdUp: 'SPD Up',
  spdDown: 'SPD Down',
  critUp: 'Crit Up',
  regen: 'Regen',
  inspired: 'Inspired',
  ward: 'Ward',
  taunt: 'Taunt',
  burn: 'Burn',
  bleed: 'Bleed',
  bramble: 'Bramble',
  stun: 'Stun',
  silence: 'Silence',
  slow: 'Slow',
  smudged: 'Smudged',
  marked: 'Marked',
  blank: 'Blank',
};

export function statusName(id: string): string {
  return STATUS_NAMES[id] ?? id;
}

export function formatTime(tick: number, tps: number): string {
  const s = Math.floor(tick / tps);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function buildLog(
  events: readonly BattleEvent[],
  units: ReadonlyMap<number, Unit> | ((uid: number) => Unit | undefined),
  tps: number,
): LogLine[] {
  const get = typeof units === 'function' ? units : (uid: number) => units.get(uid);
  const name = (uid: number) => {
    const u = get(uid);
    if (!u) return uid < 0 ? 'the ink' : `#${uid}`;
    return u.kind === 'hero'
      ? u.name
          .split(' ')
          .slice(-2)
          .join(' ')
          .replace(/^(Sir|Dame|Captain) /, '')
      : u.name;
  };
  const side = (uid: number) => get(uid)?.side;
  const out: LogLine[] = [];
  const line = (e: BattleEvent, kind: LogLine['kind'], text: string, s?: 'ally' | 'enemy') =>
    out.push({
      tick: e.tick,
      time: formatTime(e.tick, tps),
      text,
      kind,
      ...(s ? { side: s } : {}),
    });
  for (const e of events) {
    switch (e.t) {
      case 'start':
        line(e, 'info', 'The battle begins.');
        break;
      case 'wave':
        line(e, 'wave', `Wave ${e.wave + 1} of ${e.total}: ${e.enemies.map(name).join(', ')}.`);
        break;
      case 'act':
        if (e.kind !== 'basic')
          line(
            e,
            'act',
            `${name(e.src)} uses ${e.kind === 'ult' ? 'Ultimate ' : ''}${e.name} on ${name(e.target)}.`,
            side(e.src),
          );
        break;
      case 'telegraph':
        line(e, 'info', `⚠ ${name(e.src)}: ${e.text}`, side(e.src));
        break;
      case 'dmg': {
        const parts = [`${name(e.src)} → ${name(e.tgt)}: ${e.amount}`];
        if (e.absorbed) parts.push(`(${e.absorbed} absorbed)`);
        if (e.crit) parts.push('critical!');
        if (e.adv > 0) parts.push('Ink advantage');
        if (e.adv < 0) parts.push('Ink disadvantage');
        if (e.dot) parts.push(`[${statusName(e.dot)}]`);
        line(e, 'dmg', parts.join(' '), side(e.src));
        break;
      }
      case 'heal':
        line(
          e,
          'heal',
          `${name(e.src)} heals ${name(e.tgt)} for ${e.amount}${e.regen ? ' (Regen)' : ''}.`,
          side(e.src),
        );
        break;
      case 'shield':
        line(e, 'heal', `${name(e.tgt)} gains a ${e.amount} shield.`, side(e.tgt));
        break;
      case 'status':
        if (e.on)
          line(
            e,
            'status',
            `${name(e.tgt)}: ${statusName(e.status)}${e.stacks > 1 ? ` ×${e.stacks}` : ''}.`,
            side(e.src),
          );
        break;
      case 'resist':
        line(
          e,
          'status',
          `${name(e.tgt)} ${e.reason === 'ward' ? 'wards off' : e.reason === 'immune' ? 'is immune to' : e.reason === 'blank' ? 'cannot receive' : 'resists'} ${statusName(e.status)}.`,
          side(e.tgt),
        );
        break;
      case 'death':
        line(
          e,
          'death',
          get(e.uid)?.side === 'ally'
            ? `${name(e.uid)} returns to the margin.`
            : `${name(e.uid)} is unwritten.`,
          side(e.uid),
        );
        break;
      case 'absorb':
        line(
          e,
          'info',
          `${name(e.src)} absorbs ${name(e.tgt)} and grows (+${e.heal} HP).`,
          'enemy',
        );
        break;
      case 'ultReady':
        line(e, 'info', `${name(e.uid)}'s Ultimate is ready.`, 'ally');
        break;
      case 'waveClear':
        line(e, 'wave', `Wave ${e.wave + 1} cleared.`);
        break;
      case 'end':
        line(
          e,
          'end',
          e.result === 'victory'
            ? `Victory — ${e.stars.filter(Boolean).length}★.`
            : e.reason === 'timeout'
              ? 'Defeat — time ran out.'
              : 'Defeat — the party fell.',
        );
        break;
    }
  }
  return out;
}
