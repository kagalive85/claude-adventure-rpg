/**
 * End-to-end smoke test (technical_architecture.md §8.6), M1 scope:
 * boot → title renders → new game → hub → reload → continue → hub, no console errors.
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
  waitFor(): Promise<void>;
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
  evaluate(fn: () => unknown): Promise<unknown>;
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

  await page.getByTestId('new-game').click();
  await page.getByTestId('scribe-name').waitFor();
  await page.waitForTimeout(1000);
  await snap('02-hub');

  await page.getByTestId('hub-saves').click();
  await page.getByTestId('slot-slot1').getByText('Save here').click();
  await page.getByText('Saved to slot 1.').waitFor();
  await snap('03-saves');
  await page.keyboard.press('Escape');

  await page.evaluate(() =>
    (window as unknown as { __tus: { game: { flush(): Promise<void> } } }).__tus.game.flush(),
  );
  await page.reload();
  await page.getByTestId('continue').click();
  await page.getByTestId('scribe-name').waitFor();

  await page.getByTestId('to-title').click();
  await page.getByTestId('open-settings').click();
  await page.getByTestId('settings').waitFor();
  await snap('04-settings');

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
