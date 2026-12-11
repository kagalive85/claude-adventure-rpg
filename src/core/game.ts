import { effect, signal } from '@preact/signals-core';
import type { StageDef } from '../data/battleSchemas';
import type { ContentRegistry } from '../data/registry';
import type { Placement } from '../sim/setup';
import { BattleSession, type BattleEnd } from './battleSession';
import type { Clock } from './clock';
import { EventBus } from './events';
import { encodeSave, decodeSave } from './save/codec';
import { createNewSave } from './save/newSave';
import { SaveLoadError, type SaveManager, type SlotId, type SlotSummary } from './save/saveManager';
import { DEFAULT_SETTINGS, SettingsSchema, type SaveData, type Settings } from './save/schema';

export type Screen = 'boot' | 'title' | 'hub' | 'story' | 'prep' | 'battle';

export interface GameEvents extends Record<string, unknown> {
  screenChanged: Screen;
  saved: SlotId;
  loaded: SlotId | 'import' | 'new';
  settingsChanged: Settings;
  battleEnded: { stageId: string; end: BattleEnd; firstClear: boolean; recruits: string[] };
}

/** What the results screen shows beyond the sim's own numbers. */
export interface BattleOutcome {
  firstClear: boolean;
  recruits: string[];
  bestStars: number;
}

/**
 * Top-level game controller: owns state signals and routes commands to systems.
 * UI reads signals; UI never mutates state directly (technical_architecture.md §3).
 */
export class Game {
  readonly screen = signal<Screen>('boot');
  readonly save = signal<SaveData | null>(null);
  readonly settings = signal<Settings>({ ...DEFAULT_SETTINGS });
  readonly slots = signal<SlotSummary[]>([]);
  /** A load failure the UI should offer to recover from. */
  readonly loadError = signal<SaveLoadError | null>(null);
  readonly bus = new EventBus<GameEvents>();
  /** Battle flow state (story map → prep → battle). */
  readonly stageId = signal<string | null>(null);
  readonly formation = signal<Placement[]>([]);
  readonly session = signal<BattleSession | null>(null);
  readonly outcome = signal<BattleOutcome | null>(null);
  private attempts = 0;
  private stopEndWatch: (() => void) | undefined;

  constructor(
    private readonly saves: SaveManager,
    private readonly clock: Clock,
    private readonly newSeed: () => string,
    private readonly contentFn?: () => ContentRegistry,
  ) {}

  // ---------------------------------------------------------------- campaign

  private get registry(): ContentRegistry {
    if (!this.contentFn) throw new Error('Game was created without content');
    return this.contentFn();
  }

  stageStars(id: string): number {
    return this.save.value?.progress.stageStars[id] ?? 0;
  }

  isStageUnlocked(stage: StageDef): boolean {
    return !stage.requires || this.stageStars(stage.requires) > 0;
  }

  toHub(): void {
    if (!this.save.value) return;
    this.endSession();
    this.setScreen('hub');
  }

  openStory(): void {
    this.endSession();
    this.setScreen('story');
  }

  openPrep(stageId: string): void {
    const stage = this.registry.stages.get(stageId);
    if (!stage || !this.isStageUnlocked(stage)) return;
    this.stageId.value = stageId;
    this.formation.value = stage.party.map((p) => ({
      hero: p.hero,
      lane: p.cell[0],
      row: p.cell[1],
    }));
    this.setScreen('prep');
  }

  /** Move a hero to a cell on the prep grid, swapping with whoever stands there. */
  placeHero(hero: string, lane: number, row: number): void {
    const f = this.formation.value.map((p) => ({ ...p }));
    const me = f.find((p) => p.hero === hero);
    if (!me) return;
    const other = f.find((p) => p.lane === lane && p.row === row);
    if (other) {
      other.lane = me.lane;
      other.row = me.row;
    }
    me.lane = lane;
    me.row = row;
    this.formation.value = f;
  }

  startBattle(opts: { cutIns?: boolean } = {}): void {
    const id = this.stageId.value;
    const stage = id ? this.registry.stages.get(id) : undefined;
    if (!stage) return;
    this.endSession();
    const seed = `${this.save.value?.saveId ?? 'nosave'}:${stage.id}:${this.attempts++}`;
    const session = new BattleSession(stage, seed, this.registry, this.formation.value, {
      cutIns: opts.cutIns ?? !this.settings.value.reduceMotion,
    });
    this.session.value = session;
    this.outcome.value = null;
    this.stopEndWatch = effect(() => {
      const end = session.ended.value;
      if (end && !this.outcome.peek()) this.recordBattle(stage, end);
    });
    this.setScreen('battle');
  }

  retryBattle(): void {
    this.startBattle();
  }

  leaveBattle(): void {
    this.openStory();
  }

  private endSession(): void {
    this.stopEndWatch?.();
    this.stopEndWatch = undefined;
    this.session.value = null;
  }

  /** Save stars and grant story recruits on victory (story_bible.md: +Bastian P-1, +Pip P-2). */
  private recordBattle(stage: StageDef, end: BattleEnd): void {
    const before = this.stageStars(stage.id);
    const stars = end.stars.filter(Boolean).length;
    const recruits: string[] = [];
    if (end.result === 'victory' && this.save.value) {
      const owned = new Set(this.save.value.roster.map((h) => h.id));
      for (const p of stage.party) {
        const h = this.registry.heroes.get(p.hero);
        if (
          !owned.has(p.hero) &&
          h?.acquisition.kind === 'story' &&
          h.acquisition.stage === stage.id
        )
          recruits.push(p.hero);
      }
      const now = this.clock.now();
      this.update((d) => ({
        ...d,
        progress: {
          ...d.progress,
          stageStars: { ...d.progress.stageStars, [stage.id]: Math.max(before, stars) },
        },
        roster: [
          ...d.roster,
          ...recruits.map((id) => ({
            id,
            level: stage.party.find((p) => p.hero === id)!.level,
            stars: 1,
            xp: 0,
            tornPages: 0,
            affinity: 0,
            obtainedAt: now,
          })),
        ],
      }));
    }
    const firstClear = end.result === 'victory' && before === 0;
    this.outcome.value = {
      firstClear,
      recruits,
      bestStars: Math.max(before, end.result === 'victory' ? stars : 0),
    };
    this.bus.emit('battleEnded', { stageId: stage.id, end, firstClear, recruits });
  }

  async init(): Promise<void> {
    this.settings.value = await this.saves.loadSettings();
    await this.refreshSlots();
    this.setScreen('title');
  }

  async refreshSlots(): Promise<void> {
    this.slots.value = await this.saves.list();
  }

  get hasContinue(): boolean {
    return this.slots.value.some((s) => !s.error);
  }

  async newGame(scribeName?: string): Promise<void> {
    const data = createNewSave(this.clock, this.newSeed(), scribeName);
    this.save.value = data;
    await this.saves.write('auto', data);
    await this.refreshSlots();
    this.bus.emit('loaded', 'new');
    this.setScreen('hub');
  }

  async continueGame(): Promise<void> {
    const latest = await this.saves.latest();
    if (!latest) return;
    await this.loadSlot(latest.slot);
  }

  async loadSlot(slot: SlotId): Promise<boolean> {
    try {
      const data = await this.saves.read(slot);
      if (!data) return false;
      this.enterWith(data);
      this.bus.emit('loaded', slot);
      return true;
    } catch (e) {
      if (e instanceof SaveLoadError) {
        this.loadError.value = e;
        return false;
      }
      throw e;
    }
  }

  async restoreBackup(slot: SlotId): Promise<void> {
    const data = await this.saves.restoreBackup(slot);
    this.loadError.value = null;
    await this.refreshSlots();
    this.enterWith(data);
  }

  async saveToSlot(slot: SlotId): Promise<void> {
    const data = this.requireSave();
    await this.saves.write(slot, data);
    await this.refreshSlots();
    this.bus.emit('saved', slot);
  }

  async exportCurrent(): Promise<string> {
    return encodeSave(this.requireSave());
  }

  /** Validates fully before replacing anything; the imported tale becomes the autosave. */
  async importText(text: string): Promise<void> {
    const data = await decodeSave(text);
    await this.saves.write('auto', data);
    await this.refreshSlots();
    this.enterWith(data);
    this.bus.emit('loaded', 'import');
  }

  async toTitle(): Promise<void> {
    this.endSession();
    await this.flush();
    this.save.value = null;
    await this.refreshSlots();
    this.setScreen('title');
  }

  /** Apply a state change and schedule an autosave. All mutations go through here. */
  update(mutator: (draft: SaveData) => SaveData): void {
    const current = this.requireSave();
    this.save.value = mutator(current);
    this.saves.scheduleAutosave(() => this.requireSave());
  }

  /** Called by the frame loop; accumulates play time without forcing writes each frame. */
  tick(dtMs: number): void {
    const s = this.save.value;
    if (!s || this.screen.value === 'title') return;
    this.save.value = { ...s, playTimeMs: s.playTimeMs + dtMs, lastSeenAt: this.clock.now() };
  }

  async flush(): Promise<void> {
    if (this.save.value) this.saves.scheduleAutosave(() => this.requireSave());
    await this.saves.flush();
  }

  async updateSettings(patch: Partial<Settings>): Promise<void> {
    const next = SettingsSchema.parse({ ...this.settings.value, ...patch });
    this.settings.value = next;
    this.bus.emit('settingsChanged', next);
    await this.saves.saveSettings(next);
  }

  private enterWith(data: SaveData): void {
    this.save.value = { ...data, lastSeenAt: this.clock.now() };
    this.loadError.value = null;
    this.setScreen('hub');
  }

  private requireSave(): SaveData {
    const s = this.save.value;
    if (!s) throw new Error('no active save');
    return s;
  }

  private setScreen(s: Screen): void {
    this.screen.value = s;
    this.bus.emit('screenChanged', s);
  }
}
