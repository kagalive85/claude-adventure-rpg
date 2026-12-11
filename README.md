# The Unwritten Saga

_A narrative-driven idle auto-battler for the web. The world is a book, its pages are running out, and the legends written to die are getting a second chance._

**Status:** Milestone **M1 — Foundations** complete. The game boots to an animated title screen, starts and saves a tale, and enters a placeholder Scriptorium. See [docs/roadmap.md](docs/roadmap.md).

Every visual and every sound is generated in code: no image or audio files.

## Run it

Requires Node 22+.

```bash
npm install
```

```bash
npm run dev
```

Then open the URL Vite prints (usually http://localhost:5173).

### Rig Lab

Open `/lab.html` (e.g. http://localhost:5173/lab.html) to see every rig on the Hollowmere background.
The toolbar plays clips, swaps expressions, flips facing, shows silhouettes, changes scale,
runs a small combat demo (attack → hit → defeat → ink dissolve) and stress tests 12 or 24 rigs.
The top-right HUD shows fps, frame time and rig-update cost.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Validate content, typecheck, production build to `dist/` |
| `npm test` | Unit tests (Vitest) |
| `npm run validate` | Content checks: data schemas, hero identity vs canon, roster balance, rigs/faces/clips, backgrounds |
| `npm run lint` / `npm run format` | ESLint / Prettier |
| `npm run ci` | Everything CI runs except e2e |
| `npm run e2e` | Playwright smoke test against a built `dist/`: game flow, plus Rig Lab silhouette and 12-rig stress checks (needs Playwright + Chromium available) |

## Layout

```
src/core      state (signals), seeded RNG, clock, events, i18n, saves (IndexedDB, backups, migrations, export)
src/data      Zod schemas, content registry, cross-document validator
src/audio     procedural WebAudio engine: synthesised SFX, generated reverb, generative music
src/render    PixiJS scene manager, generated textures, title and hub scenes
  rig/        rig schema, Canvas 2D part baker, humanoid RigView, BlobView, clips, silhouette metrics
  bg/         background recipe schema + parallax BackgroundView
  vfx/        ink-dissolve defeat effect
src/lab       Rig Lab developer page (lab.html)
src/ui        Preact menus layered over the canvas
src/sim       headless battle simulation (M3; lint-enforced to stay free of render/DOM)
data/         hero roster, balance numbers, strings; art/ holds rigs, faces, clips, backgrounds
docs/         design: master GDD, canon (truth/), specs
```

## Documentation
Start with **[docs/master_gdd.md](docs/master_gdd.md)**.

| Area | Document |
|---|---|
| Vision, scope, document map | [master_gdd.md](docs/master_gdd.md) |
| Milestones | [roadmap.md](docs/roadmap.md) |
| **Canon (truth sources)** | [decisions_log](docs/truth/decisions_log.md) · [lore_bible](docs/truth/lore_bible.md) · [story_bible](docs/truth/story_bible.md) · [character_bible](docs/truth/character_bible.md) · [style_guide](docs/truth/style_guide.md) · [glossary](docs/truth/glossary.md) |
| **Specs** | [combat](docs/specs/combat_spec.md) · [hero kits](docs/specs/hero_kits.md) · [progression](docs/specs/progression_spec.md) · [gacha & economy](docs/specs/gacha_economy_spec.md) · [scriptorium & idle](docs/specs/scriptorium_idle_spec.md) · [narrative systems](docs/specs/narrative_systems_spec.md) · [enemies](docs/specs/enemies_spec.md) · [art direction](docs/specs/art_direction_spec.md) · [UI/UX](docs/specs/ui_ux_spec.md) · [technical architecture](docs/specs/technical_architecture.md) |

> ⚠️ `docs/truth/` contains story spoilers, including all secrets.
