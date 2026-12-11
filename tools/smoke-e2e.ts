/**
 * End-to-end smoke test (technical_architecture.md §8.6):
 * M1 — boot → title renders; saves, reload → continue → hub; settings; no console errors.
 * M4 — New Game plays the whole Prologue: VN scenes (advance, backlog, choice, skip + recap)
 *      threaded through the P-1..P-3 battles, ending in the Scriptorium hub.
 * M2 — Rig Lab loads; silhouette test (Bastian, Pip, Blot read apart in solid black);
 *      stress test with 12 animated rigs (rig update cost within the 60 fps budget).
 * Requires a Playwright install with Chromium. Run after `vite build`.
 * Usage: npx tsx tools/smoke-e2e.ts [screenshotDir]
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
// Playwright is resolved from the environment (not a project dependency).
// Minimal structural types so this script typechecks without Playwright installed.
interface Locator {
  waitFor(opts?: { timeout?: number; state?: 'visible' | 'hidden' }): Promise<void>;
  click(): Promise<void>;
  getByText(text: string): Locator;
}
interface Page {
  on(event: 'console', cb: (m: { type(): string; text(): string }) => void): void;
  on(event: 'pageerror', cb: (e: Error) => void): void;
  goto(url: string): Promise<unknown>;
  reload(): Promise<unknown>;
  getByTestId(id: string): Locator;
  getByText(text: string): Locator;
  waitForTimeout(ms: number): Promise<void>;
  screenshot(opts: { path: string }): Promise<unknown>;
  evaluate(fn: (() => unknown) | string): Promise<unknown>;
  waitForFunction(fn: () => unknown): Promise<unknown>;
  keyboard: { press(key: string): Promise<void> };
}
interface Browser {
  newContext(opts: object): Promise<{ newPage(): Promise<Page> }>;
  close(): Promise<void>;
}
const { chromium } = require(process.env.PLAYWRIGHT_PATH ?? 'playwright') as {
  chromium: { launch(): Promise<Browser> };
};

const PORT = 4179;
const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });

// Run vite's JS entry directly (not via npx) so killing the child actually stops the server.
const viteBin = new URL('../node_modules/vite/bin/vite.js', import.meta.url).pathname;
const server = spawn(
  process.execPath,
  [viteBin, 'preview', '--port', String(PORT), '--strictPort'],
  {
    stdio: 'ignore',
  },
);
const stop = () => server.kill('SIGTERM');

async function waitForServer(): Promise<void> {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://localhost:${PORT}/`);
      if (r.ok) return;
    } catch {
      /* not yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('preview server did not start');
}

async function main(): Promise<void> {
  await waitForServer();
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1600, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  const snap = async (name: string) =>
    shots && (await page.screenshot({ path: join(shots, `${name}.png`) }));

  await page.goto(`http://localhost:${PORT}/`);
  await page.getByTestId('game-title').waitFor();
  await page.waitForTimeout(1200);
  await snap('01-title');

  type Tus = { game: { flush(): Promise<void>; scene: { value: { knot: string } | null } } };
  const knot = () =>
    page.evaluate(() => (window as unknown as { __tus: Tus }).__tus.game.scene.value?.knot ?? null);
  /** Skip the current scene: confirm, read the recap card, continue. */
  const skipScene = async (expect: string) => {
    await page.getByTestId('dialogue').waitFor();
    const k = await knot();
    if (k !== expect) throw new Error(`expected scene ${expect}, got ${String(k)}`);
    await page.getByTestId('scene-skip-scene').click();
    await page.getByTestId('skip-confirm-yes').click();
    await page.getByTestId('recap-continue').click();
  };
  const runBattle = async (speedClicks: number, timeout: number) => {
    await page.getByTestId('battle').waitFor();
    for (let i = 0; i < speedClicks; i++) await page.getByTestId('battle-speed').click();
    await page.getByTestId('results').waitFor({ timeout });
  };

  // ── M4: New Game opens the Prologue as visual-novel scenes ──
  await page.getByTestId('new-game').click();
  await page.getByTestId('dialogue').waitFor();
  await page.waitForTimeout(1500);
  await snap('02-scene-open');
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Space'); // first press completes the typewriter
    await page.keyboard.press('Space');
    await page.waitForTimeout(80);
  }
  await page.getByTestId('scene-log').click();
  await page.getByTestId('backlog').waitFor();
  await snap('03-scene-backlog');
  await page.keyboard.press('Escape');
  for (let i = 0; i < 80; i++) {
    if (await page.evaluate("!!document.querySelector('[data-testid=choice-0]')")) break;
    await page.keyboard.press('Space');
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(300);
  await snap('04-scene-choice');
  await page.keyboard.press('2');
  await page.waitForTimeout(400);
  await page.getByTestId('scene-skip-scene').click();
  await page.getByTestId('skip-confirm-yes').click();
  await page.getByTestId('recap').waitFor();
  await snap('05-scene-recap');
  await page.getByTestId('recap-continue').click();
  await page.getByTestId('dialogue').waitFor();
  await page.waitForTimeout(1500);
  await snap('06-scene-white');
  await skipScene('s_p0b');

  // ── M3: Prologue battles, now threaded through their scenes ──
  await page.waitForTimeout(1200);
  await snap('07-scene-p1-pre');
  await skipScene('s_p1_pre');
  await page.getByTestId('prep').waitFor();
  await snap('08-prep-p1');
  await page.getByTestId('start-battle').click();
  await page.getByTestId('battle').waitFor();
  await page.waitForTimeout(2500);
  await snap('20-battle-p1');
  await runBattle(2, 40000);
  await snap('21-results-p1');
  await page.getByTestId('results-continue').click();
  await skipScene('s_p1_post');
  await skipScene('s_p2_pre');

  // P-2: formation swap, then a manual Ultimate.
  await page.getByTestId('prep').waitFor();
  await page.getByTestId('cell-1-1').click(); // pick Pip
  await page.getByTestId('cell-2-1').click(); // move to lane 2 back row
  await snap('09-prep-p2');
  await page.getByTestId('start-battle').click();
  await page.getByTestId('battle').waitFor();
  await page.getByTestId('battle-speed').click(); // 2×
  await page.waitForFunction(() => !!document.querySelector('.portrait.ready'));
  await snap('22-battle-p2-ready');
  const which = (await page.evaluate(
    "[...document.querySelectorAll('.portrait')].findIndex((p) => p.classList.contains('ready'))",
  )) as number;
  await page.keyboard.press(String(which + 1));
  await page.waitForFunction(() => !!document.querySelector('.cut-in'));
  await page.waitForTimeout(200);
  await snap('23-battle-p2-cutin');
  await page.waitForFunction(() => !document.querySelector('.cut-in'));
  await page.waitForTimeout(400);
  await snap('28-battle-p2-bark');
  // The Ultimate can end the fight on the spot.
  if (!(await page.evaluate("!!document.querySelector('[data-testid=results]')"))) {
    await page.getByTestId('battle-auto').click();
    await page.getByTestId('battle-speed').click(); // 3×
  }
  await page.getByTestId('results').waitFor({ timeout: 60000 });
  await snap('24-results-p2');
  await page.getByTestId('results').getByText('Battle log').click();
  await page.getByTestId('log-dialog').waitFor();
  await snap('25-battle-log');
  await page.keyboard.press('Escape');
  await page.getByTestId('results-continue').click();
  await skipScene('s_p2_post');
  await skipScene('s_p3_pre');

  // P-3: the boss, on Auto at 3×.
  await page.getByTestId('prep').waitFor();
  await page.getByTestId('start-battle').click();
  await page.getByTestId('battle').waitFor();
  await page.getByTestId('battle-auto').click();
  await page.getByTestId('battle-speed').click();
  await page.getByTestId('battle-speed').click();
  await page.getByTestId('boss-bar').waitFor({ timeout: 60000 });
  await page.waitForTimeout(2500);
  await snap('26-battle-p3-boss');
  await page.getByTestId('results').waitFor({ timeout: 90000 });
  await snap('27-results-p3');
  const stars = (await page.evaluate(
    'JSON.stringify(window.__tus.game.save.value.progress.stageStars)',
  )) as string;
  console.log('prologue stars:', stars);
  if (!stars.includes('P-1') || !stars.includes('P-2') || !stars.includes('P-3'))
    throw new Error(`stars not saved: ${stars}`);
  await page.getByTestId('results-continue').click();
  await page.getByTestId('dialogue').waitFor();
  await page.waitForTimeout(1200);
  await snap('29-scene-p3-post');
  await skipScene('s_p3_post');

  // ── Exit criterion: the Prologue ends in the Scriptorium hub ──
  await page.getByTestId('scribe-name').waitFor();
  await page.waitForTimeout(1000);
  await snap('30-hub');

  await page.getByTestId('hub-saves').click();
  await page.getByTestId('slot-slot1').getByText('Save here').click();
  await page.getByText('Saved to slot 1.').waitFor();
  await snap('31-saves');
  await page.keyboard.press('Escape');

  await page.evaluate(() => (window as unknown as { __tus: Tus }).__tus.game.flush());
  await page.reload();
  await page.getByTestId('continue').click();
  await page.getByTestId('scribe-name').waitFor();

  await page.getByTestId('hub-story').click();
  await page.getByTestId('story').waitFor();
  await page.waitForTimeout(600);
  await snap('32-story');
  await page.getByTestId('story-back').click();
  await page.getByTestId('scribe-name').waitFor();

  await page.getByTestId('to-title').click();
  await page.getByTestId('open-settings').click();
  await page.getByTestId('settings').waitFor();
  await snap('33-settings');
  await page.keyboard.press('Escape');

  // ---- M2: Rig Lab.
  await page.goto(`http://localhost:${PORT}/lab.html`);
  await page.waitForFunction(
    () => (window as unknown as { __lab?: { ready: boolean } }).__lab?.ready === true,
  );
  await page.waitForTimeout(800);
  await snap('10-lab-lineup');
  type Lab = {
    silhouette(ids?: string[]): { pairs: { a: string; b: string; iou: number }[]; max: number };
    stress(count: number, seconds: number): Promise<Record<string, number>>;
    play(c: string): void;
    expression(e: string): void;
    setSilhouette(on: boolean): void;
    lineup(): void;
    advance(s: number): void;
    freeze(on: boolean): void;
  };
  const lab = <T>(fn: (l: Lab) => T) =>
    page.evaluate(`(${fn.toString()})(window.__lab)`) as Promise<Awaited<T>>;

  await lab((l) => l.setSilhouette(true));
  await page.waitForTimeout(200);
  await snap('11-lab-silhouette');
  await lab((l) => l.setSilhouette(false));
  for (const e of ['happy', 'angry', 'surprised', 'sad']) {
    await page.evaluate(`window.__lab.expression('${e}')`);
    await page.waitForTimeout(150);
    await snap(`12-lab-face-${e}`);
  }
  await lab((l) => l.expression('neutral'));
  // Step the clock by hand so poses are exact regardless of headless frame rate.
  await lab((l) => {
    l.freeze(true);
    l.play('attack_melee');
    l.advance(0.15);
  });
  await page.waitForTimeout(200);
  await snap('13-lab-windup');
  await lab((l) => {
    l.play('defeat');
    l.advance(1);
  });
  await page.waitForTimeout(200);
  await snap('14-lab-defeat');
  await lab((l) => {
    l.lineup();
    l.freeze(false);
  });

  const sil = await lab((l) => l.silhouette(['bastian', 'pip', 'blot']));
  const all = await lab((l) => l.silhouette());
  console.log(
    'silhouette IoU (gate: bastian/pip/blot):',
    sil.pairs.map((p) => `${p.a}/${p.b} ${p.iou.toFixed(2)}`).join(', '),
  );
  console.log(
    'silhouette IoU (all):',
    all.pairs.map((p) => `${p.a}/${p.b} ${p.iou.toFixed(2)}`).join(', '),
  );
  if (!(sil.max < 0.85)) throw new Error(`silhouettes too similar: max IoU ${sil.max.toFixed(3)}`);

  const stress = await lab((l) => l.stress(12, 4));
  await snap('15-lab-stress12');
  console.log('stress 12 rigs:', JSON.stringify(stress));
  // Headless Chromium renders with a software GPU, so wall-clock fps here is not the target device's.
  // The gate is the rig-update CPU cost, which must leave the 16.7 ms frame mostly free.
  if (!(stress.updateMsAvg! < 4)) throw new Error(`rig update too slow: ${stress.updateMsAvg} ms`);

  await browser.close();
  if (errors.length) throw new Error(`console errors:\n${errors.join('\n')}`);
  console.log('✓ e2e smoke passed');
}

main()
  .then(stop)
  .catch((e: unknown) => {
    console.error('✗ e2e smoke failed:', e);
    stop();
    process.exit(1);
  });
