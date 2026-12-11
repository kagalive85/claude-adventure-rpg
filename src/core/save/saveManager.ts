import type { Clock } from '../clock';
import { SaveFormatError, parseSave } from './migrations';
import { DEFAULT_SETTINGS, SettingsSchema, type SaveData, type Settings } from './schema';
import type { KeyValueStorage } from './storage';

export const SLOTS = ['auto', 'slot1', 'slot2', 'slot3'] as const;
export type SlotId = (typeof SLOTS)[number];

interface SaveRecord {
  savedAt: number;
  data: unknown;
}

export interface SlotSummary {
  slot: SlotId;
  savedAt: number;
  scribeName: string;
  playTimeMs: number;
  hasBackup: boolean;
  /** Present when the primary record exists but cannot be loaded. */
  error?: string;
}

export class SaveLoadError extends Error {
  constructor(
    message: string,
    readonly slot: SlotId,
    readonly hasBackup: boolean,
  ) {
    super(message);
    this.name = 'SaveLoadError';
  }
}

const bak = (slot: SlotId) => `${slot}.bak`;
const AUTOSAVE_DEBOUNCE_MS = 2000;

/**
 * Slot-based saves with a one-step backup per slot (technical_architecture.md §6).
 */
export class SaveManager {
  private autosaveTimer: ReturnType<typeof setTimeout> | undefined;
  private pending: (() => SaveData) | undefined;
  private writing: Promise<void> = Promise.resolve();

  constructor(
    private readonly storage: KeyValueStorage,
    private readonly clock: Clock,
  ) {}

  async write(slot: SlotId, data: SaveData): Promise<void> {
    // Serialise writes so backups rotate in order.
    const job = this.writing.then(async () => {
      const previous = await this.storage.get('saves', slot);
      if (previous !== undefined) await this.storage.put('saves', bak(slot), previous);
      const record: SaveRecord = { savedAt: this.clock.now(), data: structuredClone(data) };
      await this.storage.put('saves', slot, record);
    });
    this.writing = job.catch(() => undefined);
    return job;
  }

  async read(slot: SlotId): Promise<SaveData | undefined> {
    const record = (await this.storage.get('saves', slot)) as SaveRecord | undefined;
    if (record === undefined) return undefined;
    try {
      return parseSave(record.data);
    } catch (e) {
      const hasBackup = (await this.storage.get('saves', bak(slot))) !== undefined;
      const reason = e instanceof SaveFormatError ? e.message : String(e);
      throw new SaveLoadError(reason, slot, hasBackup);
    }
  }

  /** Swap the backup into place (the broken primary becomes the backup). */
  async restoreBackup(slot: SlotId): Promise<SaveData> {
    const backup = (await this.storage.get('saves', bak(slot))) as SaveRecord | undefined;
    if (!backup) throw new SaveLoadError('no backup available', slot, false);
    const data = parseSave(backup.data);
    const current = await this.storage.get('saves', slot);
    await this.storage.put('saves', slot, backup);
    if (current !== undefined) await this.storage.put('saves', bak(slot), current);
    return data;
  }

  async list(): Promise<SlotSummary[]> {
    const out: SlotSummary[] = [];
    for (const slot of SLOTS) {
      const record = (await this.storage.get('saves', slot)) as SaveRecord | undefined;
      if (!record) continue;
      const hasBackup = (await this.storage.get('saves', bak(slot))) !== undefined;
      try {
        const data = parseSave(record.data);
        out.push({
          slot,
          savedAt: record.savedAt,
          scribeName: data.account.scribeName,
          playTimeMs: data.playTimeMs,
          hasBackup,
        });
      } catch (e) {
        out.push({
          slot,
          savedAt: record.savedAt,
          scribeName: '?',
          playTimeMs: 0,
          hasBackup,
          error: e instanceof Error ? e.message : String(e),
        });
      }
    }
    return out;
  }

  /** The most recently written loadable slot, for "Continue". */
  async latest(): Promise<SlotSummary | undefined> {
    return (await this.list()).filter((s) => !s.error).sort((a, b) => b.savedAt - a.savedAt)[0];
  }

  /** Debounced autosave; `getData` is called when the timer fires so the newest state is saved. */
  scheduleAutosave(getData: () => SaveData): void {
    this.pending = getData;
    if (this.autosaveTimer !== undefined) clearTimeout(this.autosaveTimer);
    this.autosaveTimer = setTimeout(() => void this.flush(), AUTOSAVE_DEBOUNCE_MS);
  }

  /** Write any pending autosave now (e.g. on visibilitychange). */
  async flush(): Promise<void> {
    if (this.autosaveTimer !== undefined) clearTimeout(this.autosaveTimer);
    this.autosaveTimer = undefined;
    const get = this.pending;
    this.pending = undefined;
    if (get) await this.write('auto', get());
    await this.writing;
  }

  async loadSettings(): Promise<Settings> {
    const raw = await this.storage.get('prefs', 'settings');
    const res = SettingsSchema.safeParse({ ...DEFAULT_SETTINGS, ...(raw as object | undefined) });
    return res.success ? res.data : { ...DEFAULT_SETTINGS };
  }

  async saveSettings(settings: Settings): Promise<void> {
    await this.storage.put('prefs', 'settings', SettingsSchema.parse(settings));
  }
}
