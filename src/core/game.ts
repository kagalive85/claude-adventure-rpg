import { effect, signal } from '@preact/signals-core';
import type { StageDef } from '../data/battleSchemas';
import type { ContentRegistry } from '../data/registry';
import type { ChapterDef, StoryNode } from '../data/storySchemas';
import { runnerFor } from '../narrative/library';
import type { ChoiceMeta } from '../narrative/tags';
import type { Placement } from '../sim/setup';
import { BattleSession, type BattleEnd } from './battleSession';
import type { Clock } from './clock';
import { EventBus } from './events';
import { SceneSession } from './sceneSession';
import { encodeSave, decodeSave } from './save/codec';
import { createNewSave } from './save/newSave';
import { SaveLoadError, type SaveManager, type SlotId, type SlotSummary } from './save/saveManager';
import { DEFAULT_SETTINGS, SettingsSchema, type SaveData, type Settings } from './save/schema';

export type Screen = 'boot' | 'title' | 'hub' | 'story' | 'prep' | 'battle' | 'scene';

export interface GameEvents extends Record<string, unknown> {
  screenChanged: Screen;
  saved: SlotId;
  loaded: SlotId | 'import' | 'new';
  settingsChanged: Settings;
  battleEnded: { stageId: string; end: BattleEnd; firstClear: boolean; recruits: string[] };
  sceneEnded: { knot: string; skipped: boolean };
  chapterComplete: string;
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
  /** The VN scene being played, if any. */
  readonly scene = signal<SceneSession | null>(null);
  private attempts = 0;
  private stopEndWatch: (() => void) | undefined;
  private stopSceneWatch: (() => void) | undefined;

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
    for (const chapter of this.registry.chapters) {
      const i = chapter.nodes.findIndex((n) => n.kind === 'stage' && n.id === stage.id);
      if (i >= 0) return this.nodeUnlocked(chapter, i);
    }
    return !stage.requires || this.stageStars(stage.requires) > 0;
  }

  // ---------------------------------------------------------------- story

  get scriptoriumOpen(): boolean {
    return this.save.value?.progress.flags.includes('scriptorium') ?? false;
  }

  sceneSeen(knot: string): boolean {
    return this.save.value?.progress.seenScenes.includes(knot) ?? false;
  }

  /** A story node is done when its scene was seen or its stage was won. */
  nodeDone(node: StoryNode): boolean {
    return node.kind === 'scene' ? this.sceneSeen(node.scene) : this.stageStars(node.id) > 0;
  }

  /** Nodes unlock in order: each needs the one before it. */
  nodeUnlocked(chapter: ChapterDef, index: number): boolean {
    const prev = chapter.nodes[index - 1];
    return !prev || this.nodeDone(prev);
  }

  /** Play an ink scene, then run `then`. Seen lines, variables and choices go into the save. */
  playScene(knot: string, then: () => void): void {
    this.endScene();
    const save = this.requireSave();
    const session = new SceneSession(runnerFor(knot), knot, {
      vars: save.progress.inkVars,
      seenLines: new Set(save.progress.seenLines),
      characters: this.registry.characters,
      settings: () => this.settings.value,
      onChoice: (meta) => this.applyChoice(meta),
    });
    this.scene.value = session;
    this.stopSceneWatch = effect(() => {
      if (!session.ended.value) return;
      queueMicrotask(() => {
        if (this.scene.peek() !== session) return;
        this.recordScene(session);
        this.endScene();
        then();
      });
    });
    this.setScreen('scene');
  }

  /**
   * Go to the next unfinished step of the story: a scene, a pre-battle scene, or stage prep.
   * When the chapter is done, its flag is set (the Prologue opens the Scriptorium).
   */
  continueStory(): void {
    for (const chapter of this.registry.chapters) {
      const next = chapter.nodes.find((n) => !this.nodeDone(n));
      if (!next) {
        this.completeChapter(chapter);
        continue;
      }
      if (next.kind === 'scene') return this.playScene(next.scene, () => this.continueStory());
      return this.enterStage(next.id);
    }
    this.toHub();
  }

  /** Story map: replay a scene, or prepare a stage (its pre-scene plays on the first attempt). */
  openNode(node: StoryNode): void {
    if (node.kind === 'scene') this.playScene(node.scene, () => this.openStory());
    else this.enterStage(node.id);
  }

  /** Results → Continue: the post-scene on a first victory, then onward. */
  afterBattle(): void {
    const id = this.stageId.value;
    const stage = id ? this.registry.stages.get(id) : undefined;
    const outcome = this.outcome.value;
    const end = this.session.value?.ended.value;
    if (!stage || end?.result !== 'victory') return this.openStory();
    const onward = outcome?.firstClear ? () => this.continueStory() : () => this.openStory();
    if (stage.postScene && !this.sceneSeen(stage.postScene))
      this.playScene(stage.postScene, onward);
    else onward();
  }

  private enterStage(stageId: string): void {
    const stage = this.registry.stages.get(stageId);
    if (!stage) return;
    if (stage.preScene && !this.sceneSeen(stage.preScene))
      this.playScene(stage.preScene, () => this.openPrep(stageId));
    else this.openPrep(stageId);
  }

  private completeChapter(chapter: ChapterDef): void {
    const flag = chapter.completeFlag;
    if (!flag || this.save.value?.progress.flags.includes(flag)) return;
    this.update((d) => ({ ...d, progress: { ...d.progress, flags: [...d.progress.flags, flag] } }));
    this.bus.emit('chapterComplete', chapter.id);
  }

  private applyChoice(meta: ChoiceMeta): void {
    if (!meta.affinity.length && !meta.flags.length) return;
    this.update((d) => {
      const owned = new Set(d.roster.map((h) => h.id));
      const pending = { ...d.progress.pendingAffinity };
      const roster = d.roster.map((h) => {
        const gain = meta.affinity.filter((a) => a.hero === h.id).reduce((n, a) => n + a.amount, 0);
        return gain ? { ...h, affinity: Math.max(0, h.affinity + gain) } : h;
      });
      for (const a of meta.affinity)
        if (!owned.has(a.hero)) pending[a.hero] = (pending[a.hero] ?? 0) + a.amount;
      const flags = [...new Set([...d.progress.flags, ...meta.flags])];
      return { ...d, roster, progress: { ...d.progress, pendingAffinity: pending, flags } };
    });
  }

  private recordScene(session: SceneSession): void {
    const skipped = session.recap.peek() !== null;
    this.update((d) => ({
      ...d,
      progress: {
        ...d.progress,
        inkVars: { ...d.progress.inkVars, ...session.vars },
        seenScenes: d.progress.seenScenes.includes(session.knot)
          ? d.progress.seenScenes
          : [...d.progress.seenScenes, session.knot],
        seenLines: session.newlySeen.size
          ? [...d.progress.seenLines, ...session.newlySeen]
          : d.progress.seenLines,
      },
    }));
    this.bus.emit('sceneEnded', { knot: session.knot, skipped });
  }

  private endScene(): void {
    this.stopSceneWatch?.();
    this.stopSceneWatch = undefined;
    this.scene.value = null;
  }

  toHub(): void {
    if (!this.save.value) return;
    this.endSession();
    this.endScene();
    this.setScreen('hub');
  }

  openStory(): void {
    this.endSession();
    this.endScene();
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
            affinity: Math.max(0, d.progress.pendingAffinity[id] ?? 0),
            obtainedAt: now,
          })),
        ],
      }));
      if (recruits.length)
        this.update((d) => {
          const pendingAffinity = { ...d.progress.pendingAffinity };
          for (const id of recruits) delete pendingAffinity[id];
          return { ...d, progress: { ...d.progress, pendingAffinity } };
        });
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
    this.resume();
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
    this.endScene();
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
    this.resume();
  }

  /** Where a loaded tale picks up: the Scriptorium once it is open, else the story. */
  private resume(): void {
    if (!this.contentFn || this.scriptoriumOpen) this.setScreen('hub');
    else this.continueStory();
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
