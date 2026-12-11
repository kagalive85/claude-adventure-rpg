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
  const musicFor = (screen: string) =>
    screen === 'battle' ? 'battle' : screen === 'title' || screen === 'boot' ? 'title' : 'hub';
  let battleScene: BattleScene | null = null;
  effect(() => {
    const screen = game.screen.value;
    const session = game.session.value;
    const old = battleScene;
    if (screen === 'battle' && session) {
      if (!old || old.session !== session) {
        battleScene = new BattleScene(session, audio);
        void scenes.show(battleScene).then(() => old?.destroy());
      }
    } else {
      battleScene = null;
      if (screen === 'title') void scenes.show(titleScene).then(() => old?.destroy());
      else if (screen !== 'boot') void scenes.show(hubScene).then(() => old?.destroy());
    }
    if (audio.ready && screen !== 'boot') audio.playMusic(musicFor(screen));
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
    audio.playMusic(musicFor(game.screen.value));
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
