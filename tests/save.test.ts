import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { ManualClock } from '../src/core/clock';
import { decodeSave, encodeSave } from '../src/core/save/codec';
import { SaveFormatError, migrate, parseSave } from '../src/core/save/migrations';
import { createNewSave } from '../src/core/save/newSave';
import { SaveLoadError, SaveManager } from '../src/core/save/saveManager';
import { DEFAULT_SETTINGS, SAVE_VERSION } from '../src/core/save/schema';
import { IndexedDbStorage, MemoryStorage, type KeyValueStorage } from '../src/core/save/storage';

const clock = () => new ManualClock(Date.UTC(2026, 11, 11, 12));

const backends: [string, () => KeyValueStorage][] = [
  ['memory', () => new MemoryStorage()],
  ['indexeddb', () => new IndexedDbStorage(`test-${Math.random()}`)],
];

describe.each(backends)('SaveManager (%s)', (_name, make) => {
  it('round-trips a save', async () => {
    const c = clock();
    const sm = new SaveManager(make(), c);
    const data = createNewSave(c, 'seed-a', 'Ilse');
    await sm.write('auto', data);
    expect(await sm.read('auto')).toEqual(data);
  });

  it('returns undefined for an empty slot', async () => {
    const sm = new SaveManager(make(), clock());
    expect(await sm.read('slot2')).toBeUndefined();
  });

  it('keeps the previous write as a backup and can restore it', async () => {
    const c = clock();
    const sm = new SaveManager(make(), c);
    const v1 = createNewSave(c, 'seed', 'First');
    const v2 = { ...v1, account: { ...v1.account, scribeName: 'Second' } };
    await sm.write('slot1', v1);
    c.advance(1000);
    await sm.write('slot1', v2);
    expect((await sm.read('slot1'))?.account.scribeName).toBe('Second');
    const restored = await sm.restoreBackup('slot1');
    expect(restored.account.scribeName).toBe('First');
    expect((await sm.read('slot1'))?.account.scribeName).toBe('First');
  });

  it('reports corruption with backup availability', async () => {
    const c = clock();
    const storage = make();
    const sm = new SaveManager(storage, c);
    await sm.write('auto', createNewSave(c, 's'));
    await sm.write('auto', createNewSave(c, 's2'));
    await storage.put('saves', 'auto', { savedAt: 1, data: { version: 1, nonsense: true } });
    const err = await sm.read('auto').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SaveLoadError);
    expect((err as SaveLoadError).hasBackup).toBe(true);
    const list = await sm.list();
    expect(list.find((s) => s.slot === 'auto')?.error).toBeTruthy();
  });

  it('lists slots and finds the latest', async () => {
    const c = clock();
    const sm = new SaveManager(make(), c);
    await sm.write('slot1', createNewSave(c, 'a', 'One'));
    c.advance(5000);
    await sm.write('slot3', createNewSave(c, 'b', 'Three'));
    expect((await sm.list()).map((s) => s.slot)).toEqual(['slot1', 'slot3']);
    expect((await sm.latest())?.scribeName).toBe('Three');
  });

  it('debounces autosave and flushes the newest state', async () => {
    const c = clock();
    const sm = new SaveManager(make(), c);
    let data = createNewSave(c, 'x');
    sm.scheduleAutosave(() => data);
    data = { ...data, playTimeMs: 12345 };
    sm.scheduleAutosave(() => data);
    await sm.flush();
    expect((await sm.read('auto'))?.playTimeMs).toBe(12345);
  });

  it('persists settings and fills missing keys with defaults', async () => {
    const storage = make();
    const sm = new SaveManager(storage, clock());
    expect(await sm.loadSettings()).toEqual(DEFAULT_SETTINGS);
    await storage.put('prefs', 'settings', { musicVolume: 0.1 });
    expect((await sm.loadSettings()).musicVolume).toBe(0.1);
    expect((await sm.loadSettings()).fontSize).toBe('m');
  });
});

describe('export codec', () => {
  it('round-trips through text', async () => {
    const data = createNewSave(clock(), 'export');
    const text = await encodeSave(data);
    expect(text.startsWith('TUS-SAVE:1:')).toBe(true);
    expect(await decodeSave(text)).toEqual(data);
  });

  it('rejects tampered payloads via checksum', async () => {
    const text = await encodeSave(createNewSave(clock(), 'export'));
    const parts = text.split(':');
    const payload = parts[3]!;
    parts[3] = (payload[0] === 'A' ? 'B' : 'A') + payload.slice(1);
    await expect(decodeSave(parts.join(':'))).rejects.toThrow(/checksum/);
  });

  it('rejects garbage', async () => {
    await expect(decodeSave('hello')).rejects.toThrow(SaveFormatError);
  });
});

describe('migrations', () => {
  it('rejects saves from the future', () => {
    expect(() => migrate({ version: SAVE_VERSION + 1 })).toThrow(/newer version/);
  });

  it('rejects missing versions', () => {
    expect(() => migrate({})).toThrow(SaveFormatError);
    expect(() => migrate(null)).toThrow(SaveFormatError);
  });

  it('applies ordered steps', () => {
    const steps = {
      1: (d: Record<string, unknown>) => ({ ...d, version: 2, a: 1 }),
      2: (d: Record<string, unknown>) => ({ ...d, version: 3, b: (d.a as number) + 1 }),
    };
    expect(migrate({ version: 1 }, steps, 3)).toEqual({ version: 3, a: 1, b: 2 });
  });

  it('fails clearly when a step is missing', () => {
    expect(() => migrate({ version: 1 }, {}, 2)).toThrow(/no migration from save v1/);
  });

  it('validates the current schema', () => {
    const good = createNewSave(clock(), 's');
    expect(parseSave(good)).toEqual(good);
    expect(() => parseSave({ ...good, currencies: { gilt: -1 } })).toThrow(SaveFormatError);
  });

  it('migrates v1 saves to v2, keeping the Scriptorium open', () => {
    const v1 = {
      ...createNewSave(new ManualClock(0), 'old'),
      version: 1,
      progress: { stageStars: {}, flags: [], inkVars: {} },
    };
    const v2 = parseSave(v1);
    expect(v2.version).toBe(2);
    expect(v2.progress.flags).toContain('scriptorium');
    expect(v2.progress.seenScenes).toEqual([]);
    expect(v2.progress.pendingAffinity).toEqual({});
  });
});
