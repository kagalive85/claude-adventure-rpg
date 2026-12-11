# Technical Architecture Spec

Stack decision D-09: **TypeScript + PixiJS**. Client-only (D-14). This document defines architecture, data contracts and quality gates. No code exists yet.

---

## 1. Stack

| Concern | Choice | Notes |
|---|---|---|
| Language | TypeScript (strict, `noUncheckedIndexedAccess`) | |
| Build/dev | Vite | Static output to `dist/` |
| Renderer | **PixiJS v8** (WebGL2, WebGPU optional later) | Battle, hub, VN stage, portraits, Recall animation |
| Menu UI | **Preact** (TSX via the compiler's `jsxImportSource`), DOM overlay above the canvas | Text-heavy screens, accessibility (D-26) |
| State | Small custom store (signals via `@preact/signals-core`) | Single source: `GameState` |
| Narrative | **inkjs** (runtime) + inkjs compiler at build | D-25 |
| Validation | **Zod** schemas for all content data | Build-time and dev-runtime |
| Persistence | IndexedDB via `idb` | Autosave + 3 slots + export/import |
| Tests | Vitest (unit/sim/content), Playwright (e2e smoke, screenshots) | Playwright is installed per CI job, not a project dependency |
| Audio | Procedural WebAudio (`src/audio`) | D-30; no audio files |
| Lint/format | ESLint + Prettier | CI gate |
| Hosting | Any static host (GitHub Pages / Netlify) | PWA manifest optional |

## 2. Repository Layout (target)

```
/docs/                     ← these documents
/src/
  main.ts                  ← boot: generate textures, load save, mount UI + Pixi
  core/                    ← state store, event bus, clock, rng, save, i18n
  sim/                     ← HEADLESS battle simulation (no Pixi, no DOM imports!)
    battle.ts  unit.ts  targeting.ts  damage.ts  effects.ts  ai.ts  synergy.ts  log.ts
  render/
    pixi/                  ← app, scene manager, layers, cameras
    rig/                   ← chibi rig builder, part baker, animator, springs, expressions
    bg/                    ← procedural background generators + region recipes
    vfx/                   ← particles, filters, element signatures, cut-ins
    battle/                ← BattleView: plays sim events
    hub/                   ← Scriptorium diorama
    vn/                    ← VN stage (portraits, backgrounds, text effects)
  ui/                      ← Preact screens & components (menus, HUD overlays, dialogs)
  systems/                 ← progression, gacha, economy, idle, bonds, talents, relics, events
  narrative/               ← ink runner, tag parser, scene director, barks
/content/
  story/*.ink  bonds/*.ink  shared/*.ink  archive/*.md  secrets.json
/data/
  heroes/*.json  enemies/*.json  stages/*.json  skills/  talents/  relics/
  banners.json  buildings.json  unlocks.json  barks/*.json  balance/*.json
  art/rigs/*.json  art/backgrounds/*.json  art/palette.json
/tools/                    ← build scripts: ink compile, content validation, balance harness
/tests/                    ← unit, sim golden, content, e2e
```

**Hard boundary:** `src/sim` must not import from `render`, `ui`, or browser globals. Enforced by an ESLint rule (`no-restricted-imports`) and by running sim tests in Node.

## 3. Runtime Architecture

```
          ┌──────────── GameState (signals) ─────────────┐
          │ save data · roster · inventory · progress     │
          └───────▲────────────────────────▲─────────────┘
                  │ commands                │ reads
   ┌──────────────┴───────┐        ┌────────┴──────────┐
   │ systems/ (pure-ish)  │        │ ui/ (Preact DOM)  │
   │ gacha, progression…  │        └────────┬──────────┘
   └──────────┬───────────┘                 │ intents
              │                     ┌───────▼──────────┐
              │                     │ SceneManager      │
              ▼                     │ (Pixi scenes)     │
     sim/ Battle(seed, teams) ────► │ BattleView plays  │
        → BattleEvent[] stream      │ events w/ timing  │
                                    └──────────────────┘
```
- **Commands:** UI dispatches typed commands (`RecallCommand`, `LevelUpCommand`…) to systems, which validate them, mutate state immutably, and persist.
- **Scenes:** `TitleScene`, `HubScene`, `MapScene`, `BattleScene`, `VNScene`, `RecallScene`. Only one is active; transitions use an ink-wipe shader.

## 4. Battle Simulation

- Fixed step, 30 Hz; `Battle.step()` advances one tick and returns events.
- **Modes:** `interactive` (the BattleView pulls events in real time × speed, and injects player Ult inputs at the current tick), `headless` (run to completion for sweeps, balance and tests).
- **Event stream** (discriminated union): `BattleStart`, `WaveStart`, `ActionStart{unit, action, targets, castTime, hitFrame}`, `Damage{src, dst, amount, crit, elem, shieldAbsorbed}`, `Heal`, `EffectApplied`, `EffectExpired`, `InkChanged`, `UltReady`, `UltCast`, `Telegraph`, `Displace`, `Death`, `Summon`, `Bark`, `WaveEnd`, `BattleEnd{result, stars, stats}`.
- The renderer schedules animations from `ActionStart` and applies visuals at `hitFrame`, so sim and visuals stay in lockstep.
- **Skills are data:** a small effect DSL (`/data/skills`) of composable ops: `damage`, `heal`, `applyEffect`, `shield`, `taunt`, `displace`, `summon`, `modifyInk`, `cleanse`, `dispel`, `conditional`, `repeat`, `chain`. Hero-unique mechanics (Boast, Rimisak, Lure) are registered **named mechanics** implemented in code with unit tests.
- **RNG:** `sfc32` seeded per battle; separate streams for combat, barks (render-only, not in sim), Recall and idle drops.

### 4.1 As built (M3)
- `src/sim/battle.ts` — `Battle`: fixed 30 ticks/s, `step()` advances one tick and appends `BattleEvent`s; player input is `queueUlt(slot)` / `setAuto(on)`, recorded with its tick so `runHeadless(setup, content, {inputs})` replays a battle exactly.
- `src/sim/setup.ts` builds a `BattleSetup` from a stage + seed + formation; `src/sim/replay.ts` runs headless and hashes events; `src/sim/log.ts` turns events into readable log lines.
- `src/core/battleSession.ts` — the real-time driver: steps the sim × speed, freezes for cut-ins, publishes HUD signals (portraits, boss bar, banners, end state). `Game` owns the session and records stars/recruits.
- `src/render/battle/BattleScene.ts` subscribes to session events and animates them; it never reads sim state to decide outcomes.
- Content: `data/kits.json`, `data/enemies.json`, `data/stages.json`, checked by Zod (`src/data/battleSchemas.ts`) and `src/data/validateBattle.ts`.

### 4.2 Narrative (as built, M4)
- `content/story/*.ink` → compiled at build time by `tools/vite/inkPlugin.ts` (D-46); `src/narrative/library.ts` maps knots to stories.
- `src/narrative/` is pure (no DOM, clock or audio): `runner.ts` (`StoryRunner`: one beat at a time — line / choices / end, each with parsed stage commands), `tags.ts`, `line.ts`, `markup.ts`, `barks.ts` (`BarkDirector`), `validate.ts`.
- `src/core/sceneSession.ts` — real-time scene driver: typewriter, auto, skip (seen lines), skip-scene + recap, backlog, portrait staging; publishes signals. `Game.playScene` / `continueStory` / `afterBattle` thread chapter nodes (`data/story/chapters.json`) through scenes and battles (D-49).
- `src/render/vn/VnScene.ts` draws background crossfades, bust-scale rigs, weather, shake/flash; `src/ui/screens/SceneScreen.tsx` is the dialogue box, choices, backlog and recap.
- Battle barks: `BattleScene` feeds session events to a `BarkDirector` and draws speech bubbles (D-54).

## 5. Data Contracts (shapes; Zod schemas to be written)

```ts
HeroDef { id, name, title, rarity: 'tale'|'epic'|'legend', ink: Ink, role: Role, volume: Volume,
          range: 'melee'|'ranged', profile: {hp,atk,def,spd}, ultAI,
          skills: { basic: SkillId, skill: SkillId, ult: SkillId, passive: SkillId,
                    fated: SkillId, unwritten: SkillId },
          duets: HeroId[], likes: Tag[3], dislikes: Tag[1], rigId, barksId, bondInk: string }
SkillDef { id, kind: 'basic'|'skill'|'ult'|'passive'|'capstone', cooldown?, castTime?, hitFrame?,
           target: Selector, ops: Op[], levelScaling?: {...}, vfx: VfxKey, sfx?: SfxKey }
EnemyDef { id, name, family, tier, ink, role, profile, skills, rigId, bossPhases? }
StageDef { id, chapter, index, kind: 'battle'|'boss'|'scene', waves: Wave[], enemyLevel,
           parTime, preScene?, postScene?, guests?, grantsHero?, firstClear: Reward[],
           unlocks?: FeatureId[], mapPos: {x,y}, background: BgKey }
BannerDef { id, kind, pool: HeroId[], featured?, start?, end?, rates, pityGroup }
BuildingDef { id, maxLevel, costCurve, effects: Effect[], unlock }
RigDef { id, scale, parts: Part[], expressions: Record<ExprKey, FaceParts>, clips: Record<ClipKey, Clip> }
SaveData { version, saveId, createdAt, lastSeenAt, lastClaimAt, playTimeMs, rng: {recall, idle}, account,
           currencies, roster: OwnedHero[], progress: {stageStars, flags, inkVars}, pity
           /* M5+: inventory, relics, buildings, bonds */ }
Settings  { volumes, fontSize, textSpeed, reduceMotion, colourblindAssist, highContrast }
           // stored globally in IndexedDB "prefs", not per slot (D-32)
```

## 6. Saving
- **Autosave** after every meaningful command (debounced 2 s) + on `visibilitychange`.
- **Slots:** autosave + 3 manual; each write keeps the previous version as `.bak` (one-step rollback).
- **Versioning:** `SaveData.version` with ordered migration functions; migration tests for every version bump.
- **Export/import:** JSON → gzip → base64 text file with a SHA-256 checksum header. Import validates with Zod before replacing.
- Size target: < 200 KB per save.

## 7. Performance
- Bake rigs to texture atlases (see `art_direction_spec.md` §8). Pool particles and damage numbers.
  *M2 status:* parts and face variants are baked to one texture each, cached by key and resolution (D-33); atlas packing is deferred until texture count matters. Static background layers are cached as textures (D-38).
- Budget: rig update ≤ 4 ms/frame for 12 animated rigs (measured ≈ 0.3–0.6 ms in CI, D-37).
- Pause the Pixi ticker when a DOM-only screen fully covers the canvas.
- Lazy-load chapter content (ink JSON, background recipes) per chapter; initial bundle ≤ 2 MB gzipped (excluding fonts).

## 8. Quality Gates (CI)
1. **Typecheck + lint.**
2. **Unit tests:** formulas (damage, healing, element, crit), status rules, targeting, gacha rates/pity (1M seeded samples), idle accrual and clock rules, save migrations.
3. **Sim golden tests:** a set of fixed `(seed, team, stage, inputs)` → hashed event logs must match committed snapshots. Changes require an explicit snapshot update in the PR.
4. **Content validation** (`tools/validate-content`): Zod schemas; hero identity matches `character_bible.md` table (a parsed fixture); ink speaker/expression/bg/knot checks; secret-keyword leak check; line lengths. *Built (M4):* `src/narrative/validate.ts` — compile, speakers, expressions per rig, bg/music/sfx/weather, tags, markup whitelist, ≤ 220-char lines, knot references and recaps, bark heroes, secrets (D-55).
5. **Balance harness** (`tools/balance`): runs thousands of headless battles: story-recruit-only teams vs every campaign stage at expected levels (must win ≥ 90% with Auto); per-role DPS spread within targets.
6. **E2E smoke** (Playwright): new game → P-1 win → Recall → save/reload; screenshot diff of the Hub and Battle at fixed seeds.
   *Now:* title → new game → the whole Prologue (scenes with advance, backlog, a choice, skip-scene + recap; P-1..P-3 battles incl. a manual Ultimate) → hub → save → reload → continue → story map → settings; then the Rig Lab: silhouette gate (D-36), 12-rig stress gate (D-37), screenshots of faces and poses stepped by a frozen clock.

## 9. Conventions
- IDs are `snake_case` strings, stable forever once shipped (saves depend on them).
- All player-facing strings go through `t(key)`; English JSON in `/data/i18n/en.json` (Q-04).
- No magic numbers in `src/systems` or `src/sim`: everything lives in `/data/balance`.
- Docs-first: a mechanic change updates its spec in the same PR.
