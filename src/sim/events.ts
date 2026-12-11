import type { StatusId } from '../data/battleSchemas';
import type { ActionKind, BattleResult, Side } from './types';

/**
 * The sim's output stream (combat_spec.md §11, technical_architecture.md §4). The renderer and
 * the battle log only ever read these; golden tests hash them.
 */
export type BattleEvent =
  | { t: 'start'; tick: number; allies: number[] }
  | { t: 'wave'; tick: number; wave: number; total: number; enemies: number[] }
  | {
      t: 'act';
      tick: number;
      src: number;
      kind: ActionKind;
      action: string;
      name: string;
      target: number;
      /** Ticks the unit is locked, and the tick offset at which effects land. */
      cast: number;
      hit: number;
    }
  | {
      t: 'telegraph';
      tick: number;
      src: number;
      text: string;
      side: Side;
      cells: [number, number][];
      ticks: number;
    }
  | {
      t: 'dmg';
      tick: number;
      src: number;
      tgt: number;
      amount: number;
      absorbed: number;
      crit: boolean;
      /** 1 = Ink advantage, -1 = disadvantage. */
      adv: number;
      dot?: StatusId;
    }
  | { t: 'heal'; tick: number; src: number; tgt: number; amount: number; regen?: boolean }
  | { t: 'shield'; tick: number; src: number; tgt: number; amount: number }
  | {
      t: 'status';
      tick: number;
      src: number;
      tgt: number;
      status: StatusId;
      on: boolean;
      stacks: number;
    }
  | {
      t: 'resist';
      tick: number;
      src: number;
      tgt: number;
      status: StatusId;
      reason: 'resisted' | 'ward' | 'immune' | 'blank';
    }
  | { t: 'death'; tick: number; uid: number; killer: number }
  | { t: 'absorb'; tick: number; src: number; tgt: number; heal: number; maxHp: number }
  | { t: 'ultReady'; tick: number; uid: number }
  | { t: 'waveClear'; tick: number; wave: number }
  | {
      t: 'end';
      tick: number;
      result: BattleResult;
      reason: 'cleared' | 'wiped' | 'timeout';
      stars: [boolean, boolean, boolean];
      mvp: number;
    };

export type EventType = BattleEvent['t'];
