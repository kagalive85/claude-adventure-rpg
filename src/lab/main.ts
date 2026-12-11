import { Application, ColorMatrixFilter, Container } from 'pixi.js';
import { BackgroundView } from '../render/bg/BackgroundView';
import { background } from '../render/bg/library';
import type { Actor } from '../render/rig/actor';
import { RigBaker } from '../render/rig/baker';
import { createActor } from '../render/rig/factory';
import { art } from '../render/rig/library';
import { EXPRESSIONS, REQUIRED_CLIPS } from '../render/rig/schema';
import { maskFromRgba, normalizeMask, pairwiseIoU, type Mask } from '../render/rig/silhouette';
import { makePanel } from '../render/textures/panel';
import { InkDissolve } from '../render/vfx/InkDissolve';

/**
 * Rig Lab (M2 tool): view every rig on a real background, drive clips and expressions,
 * check silhouettes and stress-test performance. Exposes `window.__lab` for automated checks.
 */
interface Slot {
  actor: Actor;
  rig: string;
  home: { x: number; y: number };
  facing: 1 | -1;
  misprint: boolean;
}

const LINEUP: { rig: string; facing: 1 | -1; misprint?: boolean }[] = [
  { rig: 'smudge', facing: 1 },
  { rig: 'pip', facing: 1 },
  { rig: 'bastian', facing: 1 },
  { rig: 'blot', facing: -1 },
  { rig: 'blot', facing: -1, misprint: true },
];

/** The story cast as they appear in scenes (M4). */
const CAST: { rig: string; facing: 1 | -1 }[] = [
  { rig: 'orrin', facing: 1 },
  { rig: 'ilse', facing: 1 },
  { rig: 'smudge', facing: 1 },
  { rig: 'bastian', facing: -1 },
  { rig: 'pip', facing: -1 },
  { rig: 'gloam', facing: -1 },
];

async function boot(): Promise<void> {
  const params = new URLSearchParams(location.search);
  const app = new Application();
  await app.init({
    resizeTo: window,
    background: 0x1c1830,
    antialias: params.get('aa') !== '0',
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
  });
  document.getElementById('stage')!.appendChild(app.canvas);

  const lib = art();
  const baker = new RigBaker(Math.min(window.devicePixelRatio || 1, 2) * 2);
  const bg = new BackgroundView(background('hollowmere_waystation'));
  const world = new Container();
  const units = new Container();
  const fx = new Container();
  units.sortableChildren = true;
  world.addChild(units, fx);
  app.stage.addChild(bg, world);
  const plaque = makePanel(250, 64);
  plaque.position.set(8, 4);
  app.stage.addChild(plaque);
  document.getElementById('title')!.style.top = '24px';
  document.getElementById('title')!.style.left = '30px';

  let unitScale = 1.6;
  let slots: Slot[] = [];
  const dissolves: InkDissolve[] = [];
  const silhouetteFilter = new ColorMatrixFilter();
  silhouetteFilter.matrix = [0, 0, 0, 0, 0.11, 0, 0, 0, 0, 0.09, 0, 0, 0, 0, 0.16, 0, 0, 0, 1, 0];
  let silhouette = false;

  const spawn = (rig: string, facing: 1 | -1, misprint = false, seed = rig): Actor => {
    const a = createActor(rig, lib, baker, { misprint, seed });
    a.setFacing(facing);
    a.view.scale.set(unitScale);
    a.view.filters = silhouette ? [silhouetteFilter] : [];
    return a;
  };

  const layout = () => {
    const w = app.screen.width,
      h = app.screen.height;
    bg.resize(w, h);
    const floor = bg.floorY;
    const n = slots.length;
    slots.forEach((s, i) => {
      const lane = Math.floor(i / 6);
      const col = i % 6;
      const perRow = Math.min(6, n - lane * 6);
      const spacing = Math.min(170 * unitScale * 0.75, (w * 0.84) / Math.max(1, perRow));
      s.home.x = w / 2 + (col - (perRow - 1) / 2) * spacing;
      s.home.y = floor - lane * 70 * unitScale * 0.6 + 10;
      s.actor.view.position.set(s.home.x, s.home.y);
      s.actor.view.zIndex = -lane;
    });
  };

  const clearSlots = () => {
    for (const s of slots) s.actor.destroy();
    slots = [];
  };
  const setLineup = (list: { rig: string; facing: 1 | -1; misprint?: boolean }[] = LINEUP) => {
    clearSlots();
    slots = list.map((l, i) => ({
      actor: spawn(l.rig, l.facing, l.misprint, `${l.rig}${i}`),
      rig: l.rig,
      home: { x: 0, y: 0 },
      facing: l.facing,
      misprint: !!l.misprint,
    }));
    for (const s of slots) units.addChild(s.actor.view);
    layout();
  };
  const setStress = (count: number) => {
    clearSlots();
    const ids = ['bastian', 'pip', 'smudge', 'blot'];
    const clips = ['idle', 'walk', 'attack_melee', 'cast', 'idle', 'victory'];
    for (let i = 0; i < count; i++) {
      const rig = ids[i % ids.length]!;
      const facing: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const a = spawn(rig, facing, false, `stress${i}`);
      const loopClip = clips[i % clips.length]!;
      const replay = () => a.play(loopClip, { then: null });
      a.on((e) => {
        if (e === 'end') replay();
      });
      replay();
      slots.push({ actor: a, rig, home: { x: 0, y: 0 }, facing, misprint: false });
      units.addChild(a.view);
    }
    layout();
  };

  // ---- Combat demo: first ally attacks first enemy, enemy reacts, last hit dissolves it.
  let demoHits = 0;
  const demo = () => {
    const ally = slots.find((s) => s.rig === 'bastian') ?? slots[0];
    const foe = slots.find((s) => s.facing === -1);
    if (!ally || !foe) return;
    const off = ally.actor.on((e) => {
      if (e !== 'hit') return;
      off();
      demoHits++;
      if (demoHits % 3 === 0) {
        foe.actor.play('defeat');
        const end = foe.actor.on((ev) => {
          if (ev !== 'end') return;
          end();
          const d = new InkDissolve(foe.actor.view, 0.9, `d${demoHits}`);
          fx.addChild(d.layer);
          dissolves.push(d);
          setTimeout(() => {
            const i = slots.indexOf(foe);
            if (i < 0) return;
            foe.actor.destroy();
            foe.actor = spawn(foe.rig, foe.facing, foe.misprint, `respawn${demoHits}`);
            units.addChild(foe.actor.view);
            layout();
          }, 1600);
        });
      } else {
        foe.actor.play('hit');
        foe.actor.setExpression('hurt');
        setTimeout(() => foe.actor.setExpression('neutral'), 500);
      }
    });
    ally.actor.setExpression('determined');
    ally.actor.play('attack_melee');
    setTimeout(() => ally.actor.setExpression('neutral'), 900);
  };

  // ---- Toolbar.
  const bar = document.getElementById('bar')!;
  const group = (label: string) => {
    const g = document.createElement('div');
    g.className = 'group';
    const l = document.createElement('span');
    l.className = 'label';
    l.textContent = label;
    g.appendChild(l);
    bar.appendChild(g);
    return g;
  };
  const button = (g: HTMLElement, text: string, onClick: (b: HTMLButtonElement) => void) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.dataset.action = text;
    b.onclick = () => onClick(b);
    g.appendChild(b);
    return b;
  };
  const gClip = group('Clip');
  for (const c of REQUIRED_CLIPS) button(gClip, c, () => slots.forEach((s) => s.actor.play(c)));
  const gExpr = group('Face');
  for (const e of [...EXPRESSIONS, 'tearful', 'proud'])
    button(gExpr, e, () => slots.forEach((s) => s.actor.setExpression(e)));
  const gView = group('View');
  button(gView, 'flip', () =>
    slots.forEach((s) => {
      s.facing = s.facing === 1 ? -1 : 1;
      s.actor.setFacing(s.facing);
    }),
  );
  button(gView, 'silhouette', (b) => {
    silhouette = !silhouette;
    b.classList.toggle('on', silhouette);
    for (const s of slots) s.actor.view.filters = silhouette ? [silhouetteFilter] : [];
  });
  button(gView, 'scale', () => {
    unitScale = unitScale === 1.6 ? 1 : unitScale === 1 ? 2.4 : 1.6;
    for (const s of slots) s.actor.view.scale.set(unitScale);
    layout();
  });
  button(gView, 'demo', demo);
  button(gView, 'lineup', () => setLineup());
  button(gView, 'cast', () => setLineup(CAST));
  button(gView, 'stress 12', () => setStress(12));
  button(gView, 'stress 24', () => setStress(24));
  let camT = 0,
    pan = false,
    frozen = false;
  button(gView, 'pan', (b) => {
    pan = !pan;
    b.classList.toggle('on', pan);
    if (!pan) bg.setCamera(0);
  });

  // ---- Loop + HUD.
  const hud = document.getElementById('hud')!;
  const frameTimes: number[] = [];
  const updateTimes: number[] = [];
  let last = performance.now();
  app.ticker.add((tk) => {
    const now = performance.now();
    frameTimes.push(now - last);
    last = now;
    if (frameTimes.length > 120) frameTimes.shift();
    const dt = Math.min(tk.deltaMS / 1000, 0.1);
    const t0 = performance.now();
    if (!frozen) for (const s of slots) s.actor.update(dt);
    for (let i = dissolves.length - 1; i >= 0; i--) {
      dissolves[i]!.update(dt);
      if (dissolves[i]!.done) dissolves.splice(i, 1);
    }
    updateTimes.push(performance.now() - t0);
    if (updateTimes.length > 120) updateTimes.shift();
    bg.update(dt);
    if (pan) {
      camT += dt;
      bg.setCamera(Math.sin(camT * 0.5) * 140);
      world.x = -Math.sin(camT * 0.5) * 140;
    } else world.x = 0;
  });
  setInterval(() => {
    const avg = frameTimes.reduce((a, b) => a + b, 0) / Math.max(1, frameTimes.length);
    const upd = updateTimes.reduce((a, b) => a + b, 0) / Math.max(1, updateTimes.length);
    hud.textContent = `${(1000 / avg).toFixed(0)} fps  ${avg.toFixed(1)} ms/frame\nrigs ${slots.length}  update ${upd.toFixed(2)} ms`;
  }, 500);
  app.renderer.on('resize', layout);

  setLineup();

  // ---- Automation hooks (used by tools/lab-check.ts).
  const extractMask = (rig: string): Mask => {
    const a = createActor(rig, lib, baker, { seed: 'silhouette' });
    a.update(0);
    const holder = new Container();
    holder.addChild(a.view);
    a.view.scale.set(2);
    const { pixels, width, height } = app.renderer.extract.pixels({
      target: holder,
      resolution: 1,
      antialias: false,
    });
    const m = maskFromRgba(pixels, width, height);
    a.destroy();
    holder.destroy();
    return normalizeMask(m, 64);
  };
  const lab = {
    ready: true,
    debug: { app, bg, units, plaque },
    rigs: [...lib.rigs.keys()],
    silhouette(ids: string[] = [...lib.rigs.keys()]) {
      const masks: Record<string, Mask> = {};
      for (const id of ids) masks[id] = extractMask(id);
      const pairs = pairwiseIoU(masks);
      return { pairs, max: Math.max(...pairs.map((p) => p.iou)) };
    },
    async stress(count = 12, seconds = 4) {
      setStress(count);
      await new Promise((r) => setTimeout(r, 500)); // let it settle
      const frames: number[] = [];
      const updates0 = updateTimes.length;
      void updates0;
      const start = performance.now();
      let prev = start;
      await new Promise<void>((resolve) => {
        const step = (t: number) => {
          frames.push(t - prev);
          prev = t;
          if (t - start < seconds * 1000) requestAnimationFrame(step);
          else resolve();
        };
        requestAnimationFrame(step);
      });
      frames.shift();
      const sorted = [...frames].sort((a, b) => a - b);
      const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
      const upd = [...updateTimes].sort((a, b) => a - b);
      return {
        count,
        frames: frames.length,
        fps: 1000 / avg,
        p95FrameMs: sorted[Math.floor(sorted.length * 0.95)] ?? 0,
        updateMsAvg: upd.reduce((a, b) => a + b, 0) / Math.max(1, upd.length),
        updateMsP95: upd[Math.floor(upd.length * 0.95)] ?? 0,
      };
    },
    play(clip: string) {
      slots.forEach((s) => s.actor.play(clip));
    },
    expression(e: string) {
      slots.forEach((s) => s.actor.setExpression(e));
    },
    setSilhouette(on: boolean) {
      silhouette = on;
      for (const s of slots) s.actor.view.filters = on ? [silhouetteFilter] : [];
    },
    lineup: () => setLineup(),
    cast: () => setLineup(CAST),
    demo,
    /** Stop the clock so `advance` can step actors deterministically for screenshots. */
    freeze(on: boolean) {
      frozen = on;
    },
    advance(seconds: number) {
      // Deterministic stepping for screenshots.
      for (let t = 0; t < seconds; t += 1 / 60) for (const s of slots) s.actor.update(1 / 60);
    },
  };
  (window as unknown as { __lab: typeof lab }).__lab = lab;
}

boot().catch((e: unknown) => {
  console.error(e);
  document.getElementById('hud')!.textContent =
    `Lab failed: ${e instanceof Error ? e.message : String(e)}`;
});
