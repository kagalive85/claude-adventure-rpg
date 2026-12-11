import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/600-italic.css';
import '@fontsource/alegreya/400.css';
import '@fontsource/alegreya/700.css';
import './ui/styles.css';

import { effect } from '@preact/signals-core';
import { Application } from 'pixi.js';
import { h, render } from 'preact';
import { audio } from './audio/engine';
import { systemClock } from './core/clock';
import { Game } from './core/game';
import { SaveManager } from './core/save/saveManager';
import { IndexedDbStorage, MemoryStorage, type KeyValueStorage } from './core/save/storage';
import { content } from './data/registry';
import { PALETTE } from './render/palette';
import { SceneManager } from './render/pixi/sceneManager';
import { BattleScene } from './render/battle/BattleScene';
import { VnScene } from './render/vn/VnScene';
import { isTrackName } from './audio/names';
import { HubScene } from './render/scenes/HubScene';
import { TitleScene } from './render/scenes/TitleScene';
import { App } from './ui/App';
import { ServicesContext } from './ui/hooks';
import { showToast } from './ui/toast';

function randomSeed(): string {
  const b = new Uint32Array(4);
  crypto.getRandomValues(b);
  return [...b].map((n) => n.toString(36)).join('-');
}

async function openStorage(): Promise<KeyValueStorage> {
  try {
    if (typeof indexedDB === 'undefined') throw new Error('IndexedDB unavailable');
    const s = new IndexedDbStorage();
    await s.keys('saves'); // probe: fails in some private-browsing modes
    return s;
  } catch (e) {
    console.warn('Falling back to in-memory saves:', e);
    queueMicrotask(() =>
      showToast(
        'Saving is unavailable in this browser mode. Export your save to keep it.',
        'error',
        8000,
      ),
    );
    return new MemoryStorage();
  }
}

async function boot(): Promise<void> {
  content(); // validate data at boot; throws loudly if malformed

  const app = new Application();
  await app.init({
    resizeTo: window,
    background: PALETTE.night.ink,
    antialias: true,
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
  });
  document.getElementById('stage')!.appendChild(app.canvas);
  await document.fonts.ready; // so Pixi text uses the serif face

  const scenes = new SceneManager(app);
  const onResize = () => scenes.resize(app.screen.width, app.screen.height);
  app.renderer.on('resize', onResize);
  onResize();
  const titleScene = new TitleScene();
  const hubScene = new HubScene();

  const storage = await openStorage();
  const game = new Game(new SaveManager(storage, systemClock), systemClock, randomSeed, content);

  // Reactive wiring: screen → scene + music; settings → audio, motion, document classes.
  /** Music for the current screen; scenes choose their own with `# music:` (null = keep). */
  const musicFor = (screen: string): string | null => {
    if (screen === 'scene') return game.scene.peek()?.music.peek() ?? null;
    return screen === 'battle'
      ? 'battle'
      : screen === 'title' || screen === 'boot'
        ? 'title'
        : 'hub';
  };
  let currentMusic: string | null = null;
  const applyMusic = (key: string | null) => {
    if (!key || key === currentMusic || !audio.ready) return;
    currentMusic = key;
    if (key === 'none') audio.stopMusic(2);
    else if (isTrackName(key)) audio.playMusic(key);
  };
  // Battle and VN scenes are made per session and destroyed once the next scene is shown.
  let dynamic: BattleScene | VnScene | null = null;
  effect(() => {
    const screen = game.screen.value;
    const battle = game.session.value;
    const vn = game.scene.value;
    const old = dynamic;
    const swap = (next: BattleScene | VnScene | null, show: Parameters<typeof scenes.show>[0]) => {
      dynamic = next;
      void scenes.show(show).then(() => old?.destroy());
    };
    if (screen === 'battle' && battle) {
      if (!(old instanceof BattleScene) || old.session !== battle) {
        const s = new BattleScene(battle, audio, content().barks);
        swap(s, s);
      }
    } else if (screen === 'scene' && vn) {
      if (!(old instanceof VnScene) || old.session !== vn) {
        const s = new VnScene(vn, content().characters, audio);
        swap(s, s);
      }
    } else if (screen === 'title') swap(null, titleScene);
    else if (screen !== 'boot') swap(null, hubScene);
    if (screen !== 'boot') applyMusic(musicFor(screen));
  });
  // A scene's own music changes (P-0b falls silent; the white has its own drone).
  effect(() => {
    const m = game.scene.value?.music.value;
    if (m && game.screen.peek() === 'scene') applyMusic(m);
  });
  effect(() => {
    const s = game.settings.value;
    audio.applySettings(s);
    scenes.setReduceMotion(s.reduceMotion);
    const root = document.documentElement;
    root.dataset.font = s.fontSize;
    root.classList.toggle('reduce-motion', s.reduceMotion);
    root.classList.toggle('high-contrast', s.highContrast);
  });

  // Audio may only start after a user gesture (browser autoplay policy).
  const unlock = async () => {
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
    await audio.unlock();
    audio.applySettings(game.settings.value);
    currentMusic = null;
    applyMusic(musicFor(game.screen.value) ?? 'title');
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  app.ticker.add((tk) => game.tick(tk.deltaMS));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void game.flush();
  });
  window.addEventListener('pagehide', () => void game.flush());

  await game.init();
  render(
    h(ServicesContext.Provider, { value: { game, audio } }, h(App, null)),
    document.getElementById('ui')!,
  );

  // Debug/e2e handle (single-player game; nothing to protect).
  (window as unknown as { __tus: unknown }).__tus = { game };
}

boot().catch((e: unknown) => {
  console.error(e);
  const el = document.getElementById('ui');
  if (el)
    el.innerHTML = `<div class="boot-error panel"><h2>The page tore.</h2><p>${
      e instanceof Error ? e.message.replace(/[<>&]/g, '') : 'Unknown error'
    }</p></div>`;
});
