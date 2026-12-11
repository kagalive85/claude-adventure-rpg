import { describe, expect, it } from 'vitest';
import { ManualClock } from '../src/core/clock';
import { Game } from '../src/core/game';
import { SaveManager } from '../src/core/save/saveManager';
import { MemoryStorage } from '../src/core/save/storage';
import { content } from '../src/data/registry';

function makeGame(storage = new MemoryStorage()) {
  const clock = new ManualClock(Date.UTC(2026, 11, 11, 9));
  let n = 0;
  const game = new Game(new SaveManager(storage, clock), clock, () => `seed-${n++}`, content);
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

  it('plays the prologue: stars saved, recruits joined, next stage unlocked', async () => {
    const { game } = makeGame();
    await game.init();
    await game.newGame();
    const p2 = content().stages.get('P-2')!;
    expect(game.isStageUnlocked(p2)).toBe(false);

    const play = (id: string) => {
      game.openPrep(id);
      expect(game.screen.value).toBe('prep');
      game.startBattle({ cutIns: false });
      const s = game.session.value!;
      s.setAuto(true);
      s.speed.value = 3;
      for (let i = 0; i < 20000 && !s.ended.value; i++) s.update(1 / 30);
      return s.ended.value!;
    };

    const end1 = play('P-1');
    expect(end1.result).toBe('victory');
    expect(game.stageStars('P-1')).toBeGreaterThan(0);
    expect(game.outcome.value?.firstClear).toBe(true);
    expect(game.isStageUnlocked(p2)).toBe(true);

    const end2 = play('P-2');
    expect(end2.result).toBe('victory');
    expect(game.save.value!.roster.map((h) => h.id)).toContain('pip');

    game.leaveBattle();
    expect(game.screen.value).toBe('story');
    expect(game.session.value).toBeNull();
  });

  it('placeHero swaps occupants', async () => {
    const { game } = makeGame();
    await game.init();
    await game.newGame();
    game.openPrep('P-1');
    // P-1 is locked to the story formation in the UI, but the model still swaps correctly.
    game.placeHero('bastian', 0, 1);
    expect(game.formation.value).toEqual([{ hero: 'bastian', lane: 0, row: 1 }]);
  });
});
