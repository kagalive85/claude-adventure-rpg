import type {
  ActionDef,
  KitDef,
  MechanicDef,
  StatKey,
  StatusId,
  Tier,
} from '../data/battleSchemas';
import type { Ink, Role, Volume } from '../data/schemas';

/** Battle state types (combat_spec.md). Everything here is plain data owned by the sim. */
export type Side = 'ally' | 'enemy';
export type Stats = Record<StatKey, number>;
export type ActionKind = 'basic' | 'skill' | 'ult';

export interface StatusInst {
  id: StatusId;
  value: number;
  /** Ticks left. */
  remaining: number;
  stacks: number;
  src: number;
  appliedTick: number;
  /** DoT/regen amount per second per stack, snapshotted at application. */
  perSecond: number;
  /** Ticks since application, for once-per-second ticking. */
  age: number;
}

export interface ShieldInst {
  amount: number;
  remaining: number;
  src: number;
}

export interface PendingAction {
  kind: ActionKind;
  action: ActionDef;
  primary: number;
  hitAt: number;
  resolved: boolean;
}

export interface MechanicState {
  def: MechanicDef;
  /** Ticks until the mechanic fires. */
  timer: number;
  telegraphed: boolean;
}

export interface Unit {
  uid: number;
  side: Side;
  /** Portrait order for allies (ult keys 1–5); spawn order for enemies. */
  slot: number;
  kind: 'hero' | 'enemy';
  defId: string;
  name: string;
  element: Ink;
  role: Role;
  range: 'melee' | 'ranged';
  volume?: Volume;
  tier?: Tier;
  level: number;
  rig: string;
  scale: number;
  lane: number;
  row: number;
  base: Stats;
  maxHp: number;
  hp: number;
  ag: number;
  /** Ultimate energy 0–100 (the spec's "Ink"). */
  ink: number;
  usesInk: boolean;
  alive: boolean;
  lock: number;
  pending?: PendingAction;
  skillCd: number;
  statuses: StatusInst[];
  shields: ShieldInst[];
  stacks: Record<string, number>;
  stackDefs: Record<string, { stat: StatKey; perStack: number }>;
  controlImmuneUntil: number;
  kit: KitDef;
  mechanics: MechanicState[];
  ultQueued: boolean;
  ultReadySince: number;
  /** Results tracking. */
  dealt: number;
  healed: number;
  mitigated: number;
}

export interface BattleSetupUnit {
  id: string;
  level: number;
  lane: number;
  row: number;
  /** Heroes only. */
  stars?: number;
  /** Enemies only: overrides the enemy's default Ink. */
  element?: Ink;
}

export interface BattleSetup {
  stageId: string;
  seed: string;
  allies: BattleSetupUnit[];
  waves: BattleSetupUnit[][];
  boss: boolean;
  parTime: number;
}

export type BattleInput =
  { tick: number; type: 'ult'; slot: number } | { tick: number; type: 'auto'; on: boolean };

export type BattleResult = 'victory' | 'defeat';
