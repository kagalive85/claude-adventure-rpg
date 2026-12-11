import { Rng } from '../core/rng';
import type {
  ActionDef,
  AreaSelector,
  Effect,
  EnemyDef,
  KitDef,
  StatKey,
  StatusId,
} from '../data/battleSchemas';
import type { CombatBalance, HeroDef } from '../data/schemas';
import { shouldAutoUlt } from './ai';
import type { BattleEvent } from './events';
import { applyBonuses, enemyStats, heroStats, teamBonuses } from './stats';
import { STATUS_RULES, STATUS_STAT } from './statuses';
import { adjacentOf, defaultTarget, hpPct, minBy, rowOf } from './targeting';
import type {
  ActionKind,
  BattleInput,
  BattleResult,
  BattleSetup,
  BattleSetupUnit,
  Side,
  Stats,
  StatusInst,
  Unit,
} from './types';

/** Content the sim needs, injected so tests can supply fixtures. */
export interface BattleContent {
  heroes: ReadonlyMap<string, HeroDef>;
  kits: Readonly<Record<string, KitDef>>;
  enemies: ReadonlyMap<string, EnemyDef>;
  combat: CombatBalance;
}

interface Ctx {
  src: Unit;
  primary: Unit | undefined;
  kind: ActionKind;
  cdmgBonus: number;
}

/**
 * Deterministic, headless battle (combat_spec.md). Advance with `step()` at 30 ticks/s.
 * Same (setup, inputs) ⇒ same events, always: no wall clock, no Math.random, no render state.
 */
export class Battle {
  readonly events: BattleEvent[] = [];
  readonly units: Unit[] = [];
  readonly inputs: BattleInput[] = [];
  readonly tps: number;
  tick = 0;
  /** Ticks elapsed in the current wave (time limit). */
  waveTick = 0;
  wave = 0;
  auto = false;
  result: BattleResult | undefined;
  private readonly rng: Rng;
  private readonly bal: CombatBalance;
  private transition = 0;
  private nextUid = 1;
  private anyHeroFell = false;

  constructor(
    readonly setup: BattleSetup,
    private readonly content: BattleContent,
  ) {
    this.bal = content.combat;
    this.tps = this.bal.ticksPerSecond;
    this.rng = new Rng(`battle:${setup.seed}`);
    const team = setup.allies.map((a) => this.heroDef(a.id));
    const bonuses = teamBonuses(team, this.bal);
    setup.allies.forEach((a, i) => this.spawnHero(a, i, bonuses.get(a.id) ?? {}));
    this.emit({ t: 'start', tick: 0, allies: this.allies().map((u) => u.uid) });
    this.startWave(0);
  }

  // ------------------------------------------------------------------ public API

  get waveCount(): number {
    return this.setup.waves.length;
  }

  get timeLimitTicks(): number {
    const sec =
      this.setup.boss && this.wave === this.waveCount - 1
        ? this.bal.bossTimeLimitSec
        : this.bal.waveTimeLimitSec;
    return Math.round(sec * this.tps);
  }

  get inTransition(): boolean {
    return this.transition > 0;
  }

  allies(): Unit[] {
    return this.units.filter((u) => u.side === 'ally');
  }

  enemies(): Unit[] {
    return this.units.filter((u) => u.side === 'enemy' && u.slot >= 0);
  }

  unit(uid: number): Unit | undefined {
    return this.units.find((u) => u.uid === uid);
  }

  /** Player input: cast the hero in portrait slot `slot` (0-based) as soon as it can. */
  queueUlt(slot: number): boolean {
    const u = this.allies().find((a) => a.slot === slot);
    if (!u || !this.canUlt(u) || u.ultQueued) return false;
    u.ultQueued = true;
    this.inputs.push({ tick: this.tick, type: 'ult', slot });
    return true;
  }

  setAuto(on: boolean): void {
    if (on === this.auto) return;
    this.auto = on;
    this.inputs.push({ tick: this.tick, type: 'auto', on });
  }

  /** Whether the hero has a full gauge and nothing stops it from casting. */
  canUlt(u: Unit): boolean {
    return (
      u.alive &&
      !!u.kit.ult &&
      u.ink >= 100 &&
      !this.has(u, 'stun') &&
      !this.has(u, 'silence') &&
      !this.result
    );
  }

  /** Effective stat including statuses, stacks and auras. */
  stat(u: Unit, key: StatKey): number {
    let mult = 0;
    let add = 0;
    for (const s of u.statuses) {
      const m = STATUS_STAT[s.id];
      if (m && m[0] === key) {
        if (key === 'atk' || key === 'def' || key === 'spd') mult += m[1] * s.value;
        else add += m[1] * s.value;
      }
    }
    for (const [k, n] of Object.entries(u.stacks)) {
      const d = u.stackDefs[k];
      if (d && d.stat === key) add += d.perStack * n;
    }
    add += this.auraBonus(u, key);
    const base = u.base[key];
    if (key === 'atk' || key === 'def' || key === 'spd')
      return Math.max(0, base * (1 + mult)) + add;
    return base + add;
  }

  has(u: Unit, id: StatusId): boolean {
    return u.statuses.some((s) => s.id === id);
  }

  status(u: Unit, id: StatusId): StatusInst | undefined {
    return u.statuses.find((s) => s.id === id);
  }

  shieldTotal(u: Unit): number {
    return u.shields.reduce((a, s) => a + s.amount, 0);
  }

  // ------------------------------------------------------------------ spawning

  private heroDef(id: string): HeroDef {
    const h = this.content.heroes.get(id);
    if (!h) throw new Error(`unknown hero ${id}`);
    return h;
  }

  private spawnHero(
    a: BattleSetupUnit,
    slot: number,
    bonus: Partial<Record<StatKey, number>>,
  ): void {
    const h = this.heroDef(a.id);
    const kit = this.content.kits[a.id];
    if (!kit) throw new Error(`hero ${a.id} has no kit`);
    const base = applyBonuses(heroStats(h, a.level, a.stars ?? 1, this.bal), bonus);
    this.units.push(
      this.makeUnit({
        side: 'ally',
        slot,
        kind: 'hero',
        defId: h.id,
        name: h.name,
        element: h.ink,
        role: h.role,
        range: h.range,
        volume: h.volume,
        level: a.level,
        rig: h.id,
        scale: 1,
        lane: a.lane,
        row: a.row,
        base,
        kit,
        usesInk: true,
      }),
    );
  }

  private spawnEnemy(e: BattleSetupUnit, slot: number): Unit {
    const d = this.content.enemies.get(e.id);
    if (!d) throw new Error(`unknown enemy ${e.id}`);
    const u = this.makeUnit({
      side: 'enemy',
      slot,
      kind: 'enemy',
      defId: d.id,
      name: d.name,
      element: e.element ?? d.ink,
      role: d.role,
      range: d.range,
      tier: d.tier,
      level: e.level,
      rig: d.rig,
      scale: d.scale,
      lane: e.lane,
      row: e.row,
      base: enemyStats(d, e.level, this.bal),
      kit: d.kit,
      usesInk: d.usesInk,
    });
    u.mechanics = d.mechanics.map((m) => ({
      def: m,
      timer: Math.round(m.every * this.tps),
      telegraphed: false,
    }));
    this.units.push(u);
    return u;
  }

  private makeUnit(
    p: Pick<
      Unit,
      | 'side'
      | 'slot'
      | 'kind'
      | 'defId'
      | 'name'
      | 'element'
      | 'role'
      | 'range'
      | 'level'
      | 'rig'
      | 'scale'
      | 'lane'
      | 'row'
      | 'base'
      | 'kit'
      | 'usesInk'
    > &
      Partial<Pick<Unit, 'volume' | 'tier'>>,
  ): Unit {
    const maxHp = Math.max(1, Math.floor(p.base.hp));
    const stackDefs: Unit['stackDefs'] = {};
    for (const a of [p.kit.basic, p.kit.skill, p.kit.ult])
      for (const e of a?.effects ?? [])
        if (e.kind === 'stack') stackDefs[e.key] = { stat: e.stat, perStack: e.perStack };
    const skillCd = p.kit.skill
      ? Math.round(
          (p.kit.skill.initialCooldown ??
            p.kit.skill.cooldown * this.bal.actions.initialCooldownFrac) * this.tps,
        )
      : 0;
    return {
      ...p,
      uid: this.nextUid++,
      maxHp,
      hp: maxHp,
      ag: 0,
      ink: 0,
      alive: true,
      lock: 0,
      skillCd,
      statuses: [],
      shields: [],
      stacks: {},
      stackDefs,
      controlImmuneUntil: 0,
      mechanics: [],
      ultQueued: false,
      ultReadySince: -1,
      dealt: 0,
      healed: 0,
      mitigated: 0,
    };
  }

  private startWave(i: number): void {
    this.wave = i;
    this.waveTick = 0;
    // Retire the previous wave's enemies from the field (keep them for the log/uids).
    for (const u of this.units) if (u.side === 'enemy') u.slot = -1;
    const spawned = this.setup.waves[i]!.map((e, slot) => this.spawnEnemy(e, slot));
    for (const u of this.units) if (u.alive) u.ag = this.rng.range(0, this.bal.startAgMax);
    this.emit({
      t: 'wave',
      tick: this.tick,
      wave: i,
      total: this.waveCount,
      enemies: spawned.map((u) => u.uid),
    });
  }

  // ------------------------------------------------------------------ main loop

  step(): void {
    if (this.result) return;
    this.tick++;
    if (this.transition > 0) {
      if (--this.transition === 0) this.startWave(this.wave + 1);
      return;
    }
    this.waveTick++;

    // Player/auto ultimates fire first, in portrait order (combat_spec.md §4).
    for (const u of this.allies()) {
      if (this.auto && !u.ultQueued && this.canUlt(u) && shouldAutoUlt(this, u)) u.ultQueued = true;
      if (u.ultQueued && this.canUlt(u) && u.lock === 0) {
        u.ultQueued = false;
        this.startAction(u, 'ult');
      } else if (u.ultQueued && !u.alive) u.ultQueued = false;
    }

    const order = [...this.allies(), ...this.enemies()];
    for (const u of order) {
      if (!u.alive) continue;
      this.tickStatuses(u);
      if (!u.alive) continue;
      this.tickAction(u);
      if (this.checkEnd()) return;
    }
    for (const u of this.enemies()) if (u.alive) this.tickMechanics(u);
    if (this.checkEnd()) return;
  }

  private tickAction(u: Unit): void {
    // Resolve a pending action at its hit frame.
    if (u.pending && !u.pending.resolved && this.tick >= u.pending.hitAt) {
      u.pending.resolved = true;
      this.resolve(u, u.pending.kind, u.pending.action, u.pending.primary);
      if (!u.alive) return;
    }
    if (u.skillCd > 0) u.skillCd--;
    if (u.usesInk) this.gainInk(u, this.bal.inkGain.perSecond / this.tps);
    if (u.lock > 0) {
      if (--u.lock === 0) u.pending = undefined;
      return;
    }
    if (this.has(u, 'stun')) return;

    // Enemy ultimates on AI rules (bosses telegraph via a longer cast).
    if (u.side === 'enemy' && u.usesInk && u.kit.ult && u.ink >= 100 && !this.has(u, 'silence')) {
      this.startAction(u, 'ult');
      return;
    }

    const slow = this.status(u, 'slow')?.value ?? 0;
    u.ag += (this.stat(u, 'spd') * (1 - slow)) / this.tps;
    if (u.ag < this.bal.agMax) return;
    u.ag -= this.bal.agMax;
    const skill = u.kit.skill;
    const useSkill =
      skill &&
      u.skillCd <= 0 &&
      !this.has(u, 'silence') &&
      this.pickPrimary(u, skill) !== undefined;
    this.startAction(u, useSkill ? 'skill' : 'basic');
  }

  private startAction(u: Unit, kind: ActionKind): void {
    const action = kind === 'basic' ? u.kit.basic : kind === 'skill' ? u.kit.skill! : u.kit.ult!;
    const primary = this.pickPrimary(u, action);
    if (!primary) return;
    const a = this.bal.actions;
    const castSec =
      action.castTime ??
      (kind === 'basic' ? a.basicCast : kind === 'skill' ? a.skillCast : a.ultCast);
    const telegraph =
      kind === 'ult' && u.tier === 'boss' ? Math.round(this.bal.bossTelegraphSec * this.tps) : 0;
    const cast = Math.max(1, Math.round(castSec * this.tps)) + telegraph;
    const hit =
      telegraph + Math.max(1, Math.round(castSec * (action.hitFrame ?? a.hitFrame) * this.tps));
    u.lock = cast;
    u.pending = { kind, action, primary: primary.uid, hitAt: this.tick + hit, resolved: false };
    if (kind === 'skill') u.skillCd = Math.round(u.kit.skill!.cooldown * this.tps);
    if (kind === 'ult') {
      u.ink = 0;
      u.ultReadySince = -1;
    } else if (u.usesInk)
      this.gainInk(u, kind === 'basic' ? this.bal.inkGain.basic : this.bal.inkGain.skill);
    this.emit({
      t: 'act',
      tick: this.tick,
      src: u.uid,
      kind,
      action: action.id,
      name: action.name,
      target: primary.uid,
      cast,
      hit,
    });
    if (telegraph > 0) {
      const foes = this.foesOf(u).filter((f) => f.alive);
      this.emit({
        t: 'telegraph',
        tick: this.tick,
        src: u.uid,
        text: action.name,
        side: u.side === 'ally' ? 'enemy' : 'ally',
        cells: foes.map((f) => [f.lane, f.row]),
        ticks: telegraph,
      });
    }
  }

  // ------------------------------------------------------------------ targeting

  private foesOf(u: Unit): Unit[] {
    return u.side === 'ally' ? this.enemies() : this.allies();
  }

  private friendsOf(u: Unit): Unit[] {
    return u.side === 'ally' ? this.allies() : this.enemies();
  }

  private pickPrimary(u: Unit, action: ActionDef): Unit | undefined {
    const foes = this.foesOf(u).filter((f) => f.alive);
    const friends = this.friendsOf(u).filter((f) => f.alive);
    switch (action.target) {
      case 'self':
        return u;
      case 'allyLowestHpPct':
        return minBy(friends, hpPct);
      case 'allyHighestAtk':
        return minBy(friends, (f) => -this.stat(f, 'atk'));
      default:
        break;
    }
    if (foes.length === 0) return undefined;
    // Taunt forces single-target picks; the most recent taunter wins.
    const taunter = foes
      .filter((f) => this.has(f, 'taunt'))
      .sort(
        (a, b) => this.status(b, 'taunt')!.appliedTick - this.status(a, 'taunt')!.appliedTick,
      )[0];
    if (taunter) return taunter;
    // Smudged attackers sometimes swing at random.
    if (this.has(u, 'smudged') && this.rng.chance(this.bal.smudgedRandomChance))
      return foes[this.rng.int(0, foes.length - 1)];
    switch (action.target) {
      case 'lowestHpPct':
        return minBy(foes, hpPct);
      case 'highestHpPct':
        return minBy(foes, (f) => -hpPct(f));
      case 'highestAtk':
        return minBy(foes, (f) => -this.stat(f, 'atk'));
      case 'random':
        return foes[this.rng.int(0, foes.length - 1)];
      case 'backRowFirst':
        return defaultTarget({ ...u, range: 'ranged' }, rowOf(foes, 1));
      default:
        return defaultTarget(u, foes);
    }
  }

  private area(ctx: Ctx, sel: AreaSelector): Unit[] {
    const { src, primary } = ctx;
    const foes = this.foesOf(src);
    const friends = this.friendsOf(src).filter((f) => f.alive);
    const primarySide = primary ? (primary.side === src.side ? friends : foes) : foes;
    if (sel.startsWith('ally:')) return friends.filter((f) => f.defId === sel.slice(5));
    switch (sel) {
      case 'primary':
        return primary?.alive ? [primary] : [];
      case 'self':
        return src.alive ? [src] : [];
      case 'adjacent':
        return primary ? adjacentOf(primary, primarySide) : [];
      case 'primaryLane':
        return primary ? primarySide.filter((u) => u.alive && u.lane === primary.lane) : [];
      case 'primaryRow':
        return primary ? primarySide.filter((u) => u.alive && u.row === primary.row) : [];
      case 'frontRow':
        return rowOf(foes, 0);
      case 'backRow':
        return rowOf(foes, 1);
      case 'allEnemies':
        return foes.filter((u) => u.alive);
      case 'allAllies':
        return friends;
      case 'allyLowestHpPct': {
        const m = minBy(friends, hpPct);
        return m ? [m] : [];
      }
      case 'allyLowest2HpPct':
        return [...friends].sort((a, b) => hpPct(a) - hpPct(b) || a.uid - b.uid).slice(0, 2);
      case 'allyHighestAtk': {
        const m = minBy(friends, (f) => -this.stat(f, 'atk'));
        return m ? [m] : [];
      }
      default:
        return [];
    }
  }

  // ------------------------------------------------------------------ effects

  private resolve(src: Unit, kind: ActionKind, action: ActionDef, primaryUid: number): void {
    let primary = this.unit(primaryUid);
    // Single-target actions retarget if the original target fell during the wind-up.
    if (!primary?.alive) primary = this.pickPrimary(src, action);
    const ctx: Ctx = { src, primary, kind, cdmgBonus: 0 };
    this.applyEffects(ctx, action.effects);
    if (kind === 'skill')
      for (const p of src.kit.passives)
        if (
          p.trigger === 'onSkill' &&
          (!p.requires || this.friendsOf(src).some((f) => f.alive && f.defId === p.requires))
        )
          this.applyEffects({ src, primary, kind, cdmgBonus: 0 }, p.effects);
  }

  private applyEffects(ctx: Ctx, effects: readonly Effect[]): void {
    for (const e of effects) {
      if (!ctx.src.alive && e.kind !== 'damage') continue;
      switch (e.kind) {
        case 'damage':
          for (const t of this.area(ctx, e.to)) {
            let mult = e.mult;
            if (e.bonusPerStack)
              mult *=
                1 +
                (this.status(t, e.bonusPerStack.status)?.stacks ?? 0) * e.bonusPerStack.perStack;
            this.hit(ctx, t, mult, !!e.true);
          }
          break;
        case 'heal':
          for (const t of this.area(ctx, e.to))
            this.heal(ctx.src, t, this.stat(ctx.src, 'atk') * e.mult);
          break;
        case 'shield':
          for (const t of this.area(ctx, e.to)) {
            if (this.has(t, 'blank')) {
              this.emit({
                t: 'resist',
                tick: this.tick,
                src: ctx.src.uid,
                tgt: t.uid,
                status: 'blank',
                reason: 'blank',
              });
              continue;
            }
            const amount = Math.floor(ctx.src.maxHp * e.pctMaxHp);
            t.shields.unshift({
              amount,
              remaining: Math.round(e.duration * this.tps),
              src: ctx.src.uid,
            });
            this.emit({ t: 'shield', tick: this.tick, src: ctx.src.uid, tgt: t.uid, amount });
          }
          break;
        case 'status':
          for (const t of this.area(ctx, e.to))
            this.applyStatus(ctx.src, t, e.status, e.value, e.duration, e.chance);
          break;
        case 'cleanse':
          for (const t of this.area(ctx, e.to)) {
            const debuffs = t.statuses.filter((s) => STATUS_RULES[s.id].debuff).slice(0, e.count);
            for (const s of debuffs) this.removeStatus(t, s);
          }
          break;
        case 'stack': {
          const n = Math.min(e.max, (ctx.src.stacks[e.key] ?? 0) + 1);
          ctx.src.stacks[e.key] = n;
          break;
        }
        case 'consumeStacks':
          ctx.cdmgBonus += (ctx.src.stacks[e.key] ?? 0) * e.cdmgPerStack;
          ctx.src.stacks[e.key] = 0;
          break;
        case 'ink':
          for (const t of this.area(ctx, e.to)) if (t.usesInk) this.gainInk(t, e.amount);
          break;
      }
    }
  }

  private elementEdge(attacker: Unit, target: Unit): number {
    if (this.bal.inkBeats[attacker.element] === target.element) return 1;
    if (this.bal.inkBeats[target.element] === attacker.element) return -1;
    return 0;
  }

  private clampMods(x: number): number {
    return Math.max(this.bal.modsClamp[0], Math.min(this.bal.modsClamp[1], x));
  }

  /** combat_spec.md §6.1. */
  private hit(ctx: Ctx, target: Unit, mult: number, isTrue: boolean): void {
    const src = ctx.src;
    const ea = this.bal.elementAdvantage;
    const adv = isTrue ? 0 : this.elementEdge(src, target);
    const raw = this.stat(src, 'atk') * mult;
    const K = this.bal.defK.base + this.bal.defK.perLevel * src.level;
    const mitigation = isTrue ? 1 : K / (K + this.stat(target, 'def'));
    const elem = adv > 0 ? ea.damage : adv < 0 ? ea.disadvantageDamage : 1;
    const critRate = this.stat(src, 'crit') + (adv > 0 ? ea.critBonus : 0);
    const crit = this.rng.next() < critRate;
    const critMult = crit ? this.stat(src, 'cdmg') + ctx.cdmgBonus : 1;
    const variance = this.rng.range(this.bal.variance[0], this.bal.variance[1]);
    const taken = this.clampMods(1 + (this.status(target, 'marked')?.value ?? 0));
    const amount = Math.max(1, Math.floor(raw * mitigation * elem * critMult * variance * taken));
    const prevented = Math.max(0, Math.floor(raw * elem * critMult * variance * taken) - amount);
    target.mitigated += prevented;
    this.damage(src, target, amount, crit, adv);
  }

  /** Apply final damage through shields; handles Ink-on-hit and death. */
  private damage(
    src: Unit,
    target: Unit,
    amount: number,
    crit: boolean,
    adv: number,
    dot?: StatusId,
  ): void {
    let left = amount;
    let absorbed = 0;
    while (left > 0 && target.shields.length) {
      const s = target.shields[0]!;
      const take = Math.min(s.amount, left);
      s.amount -= take;
      left -= take;
      absorbed += take;
      if (s.amount <= 0) target.shields.shift();
    }
    target.mitigated += absorbed;
    target.hp = Math.max(0, target.hp - left);
    src.dealt += amount;
    this.emit({
      t: 'dmg',
      tick: this.tick,
      src: src.uid,
      tgt: target.uid,
      amount: left,
      absorbed,
      crit,
      adv,
      ...(dot ? { dot } : {}),
    });
    if (target.usesInk && left > 0)
      this.gainInk(target, this.bal.inkGain.damageTakenScale * (left / target.maxHp));
    if (target.hp <= 0) this.kill(target, src);
  }

  private heal(src: Unit, target: Unit, rawAmount: number, regen = false): void {
    if (!target.alive) return;
    if (this.has(target, 'blank')) {
      this.emit({
        t: 'resist',
        tick: this.tick,
        src: src.uid,
        tgt: target.uid,
        status: 'blank',
        reason: 'blank',
      });
      return;
    }
    const amount = Math.min(
      target.maxHp - target.hp,
      Math.floor(rawAmount * (1 + this.stat(src, 'heal'))),
    );
    if (amount <= 0) return;
    target.hp += amount;
    src.healed += amount;
    this.emit({
      t: 'heal',
      tick: this.tick,
      src: src.uid,
      tgt: target.uid,
      amount,
      ...(regen ? { regen } : {}),
    });
  }

  private kill(u: Unit, killer: Unit | undefined): void {
    u.alive = false;
    u.hp = 0;
    u.pending = undefined;
    u.lock = 0;
    u.ultQueued = false;
    u.statuses = [];
    u.shields = [];
    if (u.side === 'ally') this.anyHeroFell = true;
    this.emit({ t: 'death', tick: this.tick, uid: u.uid, killer: killer?.uid ?? -1 });
    if (killer && killer !== u && killer.alive) {
      if (killer.usesInk) this.gainInk(killer, this.bal.inkGain.kill);
      for (const p of killer.kit.passives)
        if (p.trigger === 'onKill')
          this.applyEffects(
            { src: killer, primary: killer, kind: 'basic', cdmgBonus: 0 },
            p.effects,
          );
    }
  }

  private gainInk(u: Unit, amount: number): void {
    if (!u.alive || !u.kit.ult) return;
    const before = u.ink;
    u.ink = Math.min(100, u.ink + amount * (1 + this.stat(u, 'inkGain')));
    if (before < 100 && u.ink >= 100) {
      u.ultReadySince = this.tick;
      if (u.side === 'ally') this.emit({ t: 'ultReady', tick: this.tick, uid: u.uid });
    }
  }

  // ------------------------------------------------------------------ statuses

  private applyStatus(
    src: Unit,
    t: Unit,
    id: StatusId,
    value: number,
    durationSec: number,
    chance: number,
  ): void {
    if (!t.alive) return;
    const rule = STATUS_RULES[id];
    let duration = Math.round(durationSec * this.tps);
    if (rule.debuff) {
      const adv = this.elementEdge(src, t) > 0 ? this.bal.elementAdvantage.accuracyBonus : 0;
      const [lo, hi] = this.bal.debuffChance;
      const p =
        chance >= 1
          ? Math.min(hi, 1 + this.stat(src, 'eff') + adv - this.stat(t, 'res'))
          : chance * (1 + this.stat(src, 'eff') + adv - this.stat(t, 'res'));
      const land = this.rng.next() < Math.max(lo, Math.min(hi, p));
      if (!land) {
        if (chance >= 1)
          this.emit({
            t: 'resist',
            tick: this.tick,
            src: src.uid,
            tgt: t.uid,
            status: id,
            reason: 'resisted',
          });
        return;
      }
      const ward = this.status(t, 'ward');
      if (ward) {
        ward.stacks--;
        if (ward.stacks <= 0) this.removeStatus(t, ward);
        this.emit({
          t: 'resist',
          tick: this.tick,
          src: src.uid,
          tgt: t.uid,
          status: id,
          reason: 'ward',
        });
        return;
      }
      if (rule.control && t.tier === 'boss') {
        if (this.tick < t.controlImmuneUntil) {
          this.emit({
            t: 'resist',
            tick: this.tick,
            src: src.uid,
            tgt: t.uid,
            status: id,
            reason: 'immune',
          });
          return;
        }
        duration = Math.round(duration * this.bal.bossControl.durationMult);
      }
    }
    const perSecond =
      rule.dot === 'atk' || id === 'regen'
        ? this.stat(src, 'atk') * value
        : rule.dot === 'maxHp'
          ? Math.min(t.maxHp * value, t.tier === 'boss' ? this.stat(src, 'atk') * 3 : Infinity)
          : 0;
    const existing = this.status(t, id);
    if (existing) {
      existing.remaining = Math.max(existing.remaining, duration);
      existing.value = Math.max(existing.value, value);
      existing.perSecond = Math.max(existing.perSecond, perSecond);
      existing.stacks = Math.min(rule.maxStacks, existing.stacks + 1);
      existing.src = src.uid;
      existing.appliedTick = this.tick;
      this.emit({
        t: 'status',
        tick: this.tick,
        src: src.uid,
        tgt: t.uid,
        status: id,
        on: true,
        stacks: existing.stacks,
      });
      return;
    }
    t.statuses.push({
      id,
      value,
      remaining: duration,
      stacks: 1,
      src: src.uid,
      appliedTick: this.tick,
      perSecond,
      age: 0,
    });
    if (id === 'stun' && t.pending && !t.pending.resolved) {
      // A stun interrupts a wind-up.
      t.pending = undefined;
      t.lock = 0;
    }
    this.emit({
      t: 'status',
      tick: this.tick,
      src: src.uid,
      tgt: t.uid,
      status: id,
      on: true,
      stacks: 1,
    });
  }

  private removeStatus(t: Unit, s: StatusInst): void {
    t.statuses = t.statuses.filter((x) => x !== s);
    if (STATUS_RULES[s.id].control && t.tier === 'boss')
      t.controlImmuneUntil = this.tick + Math.round(this.bal.bossControl.immunitySec * this.tps);
    this.emit({
      t: 'status',
      tick: this.tick,
      src: s.src,
      tgt: t.uid,
      status: s.id,
      on: false,
      stacks: 0,
    });
  }

  private tickStatuses(u: Unit): void {
    for (const s of [...u.statuses]) {
      s.age++;
      if (s.perSecond > 0 && s.age % this.tps === 0) {
        const src = this.unit(s.src) ?? u;
        if (s.id === 'regen') this.heal(src, u, s.perSecond, true);
        else {
          const K = this.bal.defK.base + this.bal.defK.perLevel * src.level;
          const adv = this.elementEdge(src, u);
          const elem =
            adv > 0
              ? this.bal.elementAdvantage.damage
              : adv < 0
                ? this.bal.elementAdvantage.disadvantageDamage
                : 1;
          const mit = STATUS_RULES[s.id].dot === 'maxHp' ? 1 : K / (K + this.stat(u, 'def'));
          const amount = Math.max(1, Math.floor(s.perSecond * s.stacks * mit * elem));
          this.damage(src, u, amount, false, adv, s.id);
          if (!u.alive) return;
        }
      }
      if (--s.remaining <= 0) this.removeStatus(u, s);
    }
    for (const sh of u.shields) sh.remaining--;
    u.shields = u.shields.filter((sh) => sh.remaining > 0 && sh.amount > 0);
  }

  private auraBonus(u: Unit, key: StatKey): number {
    let add = 0;
    for (const owner of this.friendsOf(u)) {
      if (!owner.alive) continue;
      for (const p of owner.kit.passives) {
        if (p.trigger !== 'aura' || p.stat !== key) continue;
        if (p.to === 'self' && owner !== u) continue;
        if (p.to === 'allyHighestAtk') {
          // Highest base ATK (not effective, to avoid recursion through auras).
          const top = minBy(
            this.friendsOf(u).filter((f) => f.alive),
            (f) => -f.base.atk,
          );
          if (top !== u) continue;
        }
        add += p.value;
      }
    }
    return add;
  }

  // ------------------------------------------------------------------ mechanics

  private tickMechanics(u: Unit): void {
    for (const m of u.mechanics) {
      m.timer--;
      const d = m.def;
      const tele = Math.round(d.telegraph * this.tps);
      const victims = this.enemies().filter(
        (x) =>
          x.alive &&
          x !== u &&
          this.content.enemies.get(x.defId)?.family === d.family &&
          x.tier !== 'boss',
      );
      if (!m.telegraphed && m.timer <= tele && victims.length) {
        m.telegraphed = true;
        this.emit({
          t: 'telegraph',
          tick: this.tick,
          src: u.uid,
          text: d.text,
          side: u.side,
          cells: victims.map((v) => [v.lane, v.row]),
          ticks: m.timer,
        });
      }
      if (m.timer > 0) continue;
      m.timer = Math.round(d.every * this.tps);
      m.telegraphed = false;
      if (!victims.length) continue;
      const v = victims[this.rng.int(0, victims.length - 1)]!;
      const grow = Math.floor(u.maxHp * d.maxHpUpPct);
      u.maxHp += grow;
      const heal = Math.min(u.maxHp - u.hp, Math.floor(u.maxHp * d.healPct));
      u.hp += heal;
      u.scale *= 1.06;
      this.emit({ t: 'absorb', tick: this.tick, src: u.uid, tgt: v.uid, heal, maxHp: u.maxHp });
      this.kill(v, undefined);
    }
  }

  // ------------------------------------------------------------------ flow

  private checkEnd(): boolean {
    if (this.result || this.transition > 0) return true;
    if (this.allies().every((u) => !u.alive)) return this.finish('defeat', 'wiped');
    if (this.enemies().every((u) => !u.alive)) {
      this.emit({ t: 'waveClear', tick: this.tick, wave: this.wave });
      if (this.wave + 1 >= this.waveCount) return this.finish('victory', 'cleared');
      // Between waves: statuses expire, Ink carries over at 50%, actions are dropped.
      for (const u of this.allies()) {
        u.statuses = [];
        u.shields = [];
        u.pending = undefined;
        u.lock = 0;
        u.ultQueued = false;
        u.ink = u.ink * this.bal.waveInkCarry;
        if (u.ink < 100) u.ultReadySince = -1;
      }
      this.transition = Math.max(1, Math.round(this.bal.waveTransitionSec * this.tps));
      return false;
    }
    if (this.waveTick >= this.timeLimitTicks) return this.finish('defeat', 'timeout');
    return false;
  }

  private finish(result: BattleResult, reason: 'cleared' | 'wiped' | 'timeout'): true {
    this.result = result;
    const win = result === 'victory';
    const stars: [boolean, boolean, boolean] = [
      win,
      win && !this.anyHeroFell,
      win && this.tick <= this.setup.parTime * this.tps,
    ];
    const w = this.bal.mvp;
    const mvp = minBy(
      this.allies(),
      (u) => -(u.dealt * w.damage + u.healed * w.healing + u.mitigated * w.mitigation),
    );
    this.emit({ t: 'end', tick: this.tick, result, reason, stars, mvp: mvp?.uid ?? -1 });
    return true;
  }

  private emit(e: BattleEvent): void {
    this.events.push(e);
  }

  get balance(): CombatBalance {
    return this.bal;
  }

  /** The hero's `ultAI` tag (enemies use their own rules). */
  heroAI(u: Unit): string {
    return this.content.heroes.get(u.defId)?.ultAI ?? 'asap';
  }

  /** Read-only view of stats for UI tooltips. */
  effectiveStats(u: Unit): Stats {
    const out = { ...u.base };
    for (const k of Object.keys(out) as StatKey[]) out[k] = this.stat(u, k);
    return out;
  }

  sideOf(uid: number): Side | undefined {
    return this.unit(uid)?.side;
  }
}
