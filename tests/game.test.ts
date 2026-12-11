import { describe, expect, it } from 'vitest';
import { ManualClock } from '../src/core/clock';
import { Game } from '../src/core/game';
import { SaveManager } from '../src/core/save/saveManager';
import { MemoryStorage } from '../src/core/save/storage';
import { content } from '../src/data/registry';

/** Let queued microtasks (scene end handlers) run. */
const tick = () => new Promise<void>((r) => setTimeout(r, 0));

async function skipScene(game: Game) {
  const s = game.scene.value!;
  s.skipScene();
  s.finish();
  await tick();
}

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

  it('new game writes an autosave and opens the first Prologue scene', async () => {
    const { game } = makeGame();
    await game.init();
    await game.newGame();
    expect(game.screen.value).toBe('scene');
    expect(game.scene.value?.knot).toBe('s_p0');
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
    expect(b.game.screen.value).toBe('scene');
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
    expect(other.game.screen.value).toBe('scene');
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

  it('plays the whole Prologue from New Game to the Scriptorium', async () => {
    const { game, storage } = makeGame();
    await game.init();
    await game.newGame();

    // P-0: read it properly, with a choice.
    const s0 = game.scene.value!;
    expect(s0.knot).toBe('s_p0');
    for (let i = 0; i < 400 && !s0.ended.value; i++) {
      if (s0.choices.value) s0.choose(s0.choices.value[1]!.index);
      else {
        s0.update(5); // finish any pause / reveal
        s0.advance();
      }
    }
    await tick();
    expect(game.save.value!.progress.inkVars.orrin_gift_response).toBe('suspicious');
    expect(game.save.value!.progress.seenLines.length).toBeGreaterThan(20);

    // P-0b, then P-1's pre-scene, then prep.
    expect(game.scene.value?.knot).toBe('s_p0b');
    await skipScene(game);
    expect(game.scene.value?.knot).toBe('s_p1_pre');
    await skipScene(game);
    expect(game.screen.value).toBe('prep');
    expect(game.stageId.value).toBe('P-1');

    const win = async (stageId: string) => {
      for (let attempt = 0; attempt < 6; attempt++) {
        if (attempt) game.retryBattle();
        else game.startBattle({ cutIns: false });
        const s = game.session.value!;
        s.setAuto(true);
        s.speed.value = 3;
        for (let i = 0; i < 20000 && !s.ended.value; i++) s.update(1 / 30);
        if (s.ended.value?.result === 'victory') return;
      }
      throw new Error(`could not win ${stageId}`);
    };

    await win('P-1');
    expect(game.outcome.value?.recruits).toEqual(['bastian']);
    game.afterBattle();
    expect(game.scene.value?.knot).toBe('s_p1_post');
    await skipScene(game);
    expect(game.scene.value?.knot).toBe('s_p2_pre');
    // Skipping takes the first choice: Pip +15, held until he joins.
    await skipScene(game);
    expect(game.save.value!.progress.pendingAffinity.pip).toBe(15);
    expect(game.stageId.value).toBe('P-2');

    await win('P-2');
    const pip = game.save.value!.roster.find((h) => h.id === 'pip');
    expect(pip?.affinity).toBe(15);
    expect(game.save.value!.progress.pendingAffinity.pip).toBeUndefined();
    game.afterBattle();
    await skipScene(game); // s_p2_post
    expect(game.scene.value?.knot).toBe('s_p3_pre');
    await skipScene(game);

    await win('P-3');
    game.afterBattle();
    expect(game.scene.value?.knot).toBe('s_p3_post');
    expect(game.scriptoriumOpen).toBe(false);
    await skipScene(game);
    expect(game.screen.value).toBe('hub');
    expect(game.scriptoriumOpen).toBe(true);

    // A replayed stage does not replay its scenes and returns to the story map.
    game.openNode({ id: 'P-1', kind: 'stage' });
    expect(game.screen.value).toBe('prep');
    await win('P-1');
    game.afterBattle();
    expect(game.screen.value).toBe('story');

    // Loading the tale again lands in the Scriptorium.
    await game.flush();
    const again = makeGame(storage);
    await again.game.init();
    await again.game.continueGame();
    expect(again.game.screen.value).toBe('hub');
  });

  it('locks story nodes until the previous one is done', async () => {
    const { game } = makeGame();
    await game.init();
    await game.newGame();
    const prologue = content().chapters[0]!;
    expect(game.nodeUnlocked(prologue, 0)).toBe(true);
    expect(game.nodeUnlocked(prologue, 1)).toBe(false);
    expect(game.isStageUnlocked(content().stages.get('P-1')!)).toBe(false);
    await skipScene(game);
    expect(game.nodeUnlocked(prologue, 1)).toBe(true);
  });

  it('placeHero swaps occupants', async () => {
    const { game } = makeGame();
    await game.init();
    await game.newGame();
    for (let i = 0; i < 3; i++) await skipScene(game); // P-0, P-0b, P-1 pre-scene
    expect(game.screen.value).toBe('prep');
    // P-1 is locked to the story formation in the UI, but the model still swaps correctly.
    game.placeHero('bastian', 0, 1);
    expect(game.formation.value).toEqual([{ hero: 'bastian', lane: 0, row: 1 }]);
  });
});
