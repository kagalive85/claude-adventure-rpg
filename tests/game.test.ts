import { describe, expect, it } from 'vitest';
import { ManualClock } from '../src/core/clock';
import { Game } from '../src/core/game';
import { SaveManager } from '../src/core/save/saveManager';
import { MemoryStorage } from '../src/core/save/storage';

function makeGame(storage = new MemoryStorage()) {
  const clock = new ManualClock(Date.UTC(2026, 11, 11, 9));
  let n = 0;
  const game = new Game(new SaveManager(storage, clock), clock, () => `seed-${n++}`);
  return { game, clock, storage };
}

describe('Game', () => {
  it('boots to the title with no continue option', async () => {
    const { game } = makeGame();
    await game.init();
    expect(game.screen.value).toBe('title');
    expect(game.hasContinue).toBe(false);
  });

  it('new game writes an autosave and enters the hub', async () => {
    const { game } = makeGame();
    await game.init();
    await game.newGame();
    expect(game.screen.value).toBe('hub');
    expect(game.save.value?.account.scribeName).toBe('Ilse');
    expect(game.hasContinue).toBe(true);
  });

  it('continue restores the tale in a fresh session', async () => {
    const storage = new MemoryStorage();
    const a = makeGame(storage);
    await a.game.init();
    await a.game.newGame();
    a.game.tick(90_000);
    const saveId = a.game.save.value?.saveId;
    await a.game.toTitle();

    const b = makeGame(storage);
    await b.game.init();
    expect(b.game.hasContinue).toBe(true);
    await b.game.continueGame();
    expect(b.game.screen.value).toBe('hub');
    expect(b.game.save.value?.playTimeMs).toBe(90_000);
    expect(saveId).toBeDefined();
    expect(b.game.save.value?.saveId).toBe(saveId);
  });

  it('exports and imports a save', async () => {
    const { game } = makeGame();
    await game.init();
    await game.newGame();
    game.update((s) => ({ ...s, currencies: { ...s.currencies, gilt: 777 } }));
    const text = await game.exportCurrent();

    const other = makeGame();
    await other.game.init();
    await other.game.importText(text);
    expect(other.game.save.value?.currencies.gilt).toBe(777);
    expect(other.game.screen.value).toBe('hub');
  });

  it('does not count play time on the title screen', async () => {
    const { game } = makeGame();
    await game.init();
    game.tick(5000);
    expect(game.save.value).toBeNull();
  });

  it('validates and persists settings', async () => {
    const storage = new MemoryStorage();
    const { game } = makeGame(storage);
    await game.init();
    await game.updateSettings({ reduceMotion: true, musicVolume: 0.25 });
    await expect(game.updateSettings({ musicVolume: 3 })).rejects.toThrow();
    const again = makeGame(storage);
    await again.game.init();
    expect(again.game.settings.value.reduceMotion).toBe(true);
    expect(again.game.settings.value.musicVolume).toBe(0.25);
  });

  it('surfaces load errors instead of throwing', async () => {
    const storage = new MemoryStorage();
    const { game } = makeGame(storage);
    await game.init();
    await storage.put('saves', 'slot2', { savedAt: 1, data: { version: 1 } });
    expect(await game.loadSlot('slot2')).toBe(false);
    expect(game.loadError.value?.slot).toBe('slot2');
  });
});
