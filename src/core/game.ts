import { signal } from '@preact/signals-core';
import type { Clock } from './clock';
import { EventBus } from './events';
import { encodeSave, decodeSave } from './save/codec';
import { createNewSave } from './save/newSave';
import { SaveLoadError, type SaveManager, type SlotId, type SlotSummary } from './save/saveManager';
import { DEFAULT_SETTINGS, SettingsSchema, type SaveData, type Settings } from './save/schema';

export type Screen = 'boot' | 'title' | 'hub';

export interface GameEvents extends Record<string, unknown> {
  screenChanged: Screen;
  saved: SlotId;
  loaded: SlotId | 'import' | 'new';
  settingsChanged: Settings;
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

  constructor(
    private readonly saves: SaveManager,
    private readonly clock: Clock,
    private readonly newSeed: () => string,
  ) {}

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
