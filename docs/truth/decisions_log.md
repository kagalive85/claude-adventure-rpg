# Decisions Log

The record of every direction decision. Add new entries at the bottom of §2. Never rewrite history: supersede an entry with a new one.

## 1. Founding Decisions (Direction Interview, 2026-12-11)

| # | Topic | Decision | Notes / Consequences |
|---|---|---|---|
| D-01 | Genre reference | Web-based auto-battler in the vein of *Demian Saga* | Formation, auto battle, story-forward hero collection |
| D-02 | Setting & tone | **Hopeful high fantasy** | Warm, adventurous, found family; real stakes and loss |
| D-03 | Session/progression model | **Idle / live-service style** | Idle rewards, dailies, rotating banners and events, all driven by the local clock |
| D-04 | Hero acquisition | **Gacha-style Recall, in-game currency only** | No real money anywhere. Generous rates and pity |
| D-05 | Primary platform | **Desktop browser first** | Landscape, mouse and keyboard; 1920×1080 reference |
| D-06 | Combat model | **Formation + auto battle, manual ultimates** (Auto toggle) | 3×2 grid, 5 heroes |
| D-07 | Visual style | **Stylised vector chibi**, all graphics generated in code | Layered-shape rigs, procedural animation |
| D-08 | Protagonist | **Named non-combat lead**: Ilse Verran, apprentice Loremender | Speaks in scenes, commands heroes; never a combat unit |
| D-09 | Tech stack | **TypeScript + PixiJS** (with Vite) | See `specs/technical_architecture.md` |
| D-10 | Premise | **"The Unwritten Saga"**: the world is a living book whose pages are running out; heroes are Recalled from legends | |
| D-11 | Story delivery | VN scenes + bond stories + dialogue choices + in-battle barks | All four |
| D-12 | Branching | **Linear with flavour choices** | Choices affect affinity, lines and small rewards only |
| D-13 | Rating | **Mature (PEGI 16)** | Darker themes allowed; no explicit sexual content or gore fetishism |
| D-14 | Backend | **Client-only, local saves** (IndexedDB + export/import) | Static hosting |
| D-15 | Progression systems | Levels + stars, Relics (equipment), Talent trees, Base building (Scriptorium) | All four in v1.0 |
| D-16 | Team-building axes | **Both** elements (5) and factions (Volumes) | Plus 5 roles |
| D-17 | v1.0 scope | **Act 1: 3 chapters, ~20 heroes** | 45 stages (Prologue 3 + 3×14) |

## 2. Derived Design Decisions (made while writing the baseline docs)

| # | Decision | Rationale |
|---|---|---|
| D-18 | Elements are called **Inks**: Flame, Wild, Stone, Storm, Tide. Cycle: Flame → Wild → Stone → Storm → Tide → Flame (→ = "beats") | Five-way cycle, each Ink with one advantage and one weakness; "Ink" fits the fiction |
| D-19 | Factions are **Volumes**: Aurelian Chronicle, Wildsong Ballads, Tidebound Sagas, Ember Canticles, Hollow Fables | Each Volume is a genre of legend |
| D-20 | Roster balance: exactly 4 heroes per Ink, per Role and per Volume; 1 Legend (SSR) per Volume | Clean synergy math and fair representation |
| D-21 | Rarity names: **Tale (R), Epic (SR), Legend (SSR)** | In-world language |
| D-22 | 10 story-granted heroes (incl. Corvina, SSR); story-critical heroes the player doesn't own appear as **Guests** | Story never blocked by gacha luck |
| D-23 | The talent tree capstone is a choice: **Fated** (embrace the legend) vs **Unwritten** (defy it), respec-able | Puts the core theme into a mechanic |
| D-24 | No stamina on Campaign. Daily attempt limits only on Trials and Retold stages | Pillar 4: Generous & Respectful |
| D-25 | Narrative scripting uses **ink** (inkle) via **inkjs** | Proven tool for linear-with-choices; fits the theme |
| D-26 | Menus and text-heavy UI in DOM (Preact) over a PixiJS canvas for battle, hub, VN stage and portraits | Accessibility, text quality, development speed |
| D-27 | Battle simulation is deterministic, headless and seeded; the renderer only plays back events | Testability, replays, idle calculations |
| D-28 | Heroes kept in the Marginalia cannot be Redacted or Concluded | Lore reason why the player's roster is safe from story events |
| D-29 | **Title: _The Unwritten Saga_** (resolves Q-03) | Chosen by the team on the director's request; "Loremender" stays an in-world term |
| D-30 | **Audio is fully procedural WebAudio**, music and SFX alike (resolves Q-01) | No audio files. Generated reverb, music-box/pad synthesis, seeded generative melodies |
| D-31 | Q-02, Q-04, Q-05 and Q-06 resolved with their stated defaults | OFL fonts self-hosted via @fontsource; English only with strings externalised; mobile is a stretch goal; dialogue blips optional |
| D-32 | Player settings are stored globally (IndexedDB `prefs`), not inside each save slot | They must apply on the title screen before any save is loaded |

## 3. Open Questions

| # | Question | Default until decided |
|---|---|---|
| Q-01 | ~~Audio direction~~ | **Resolved → D-30** |
| Q-02 | ~~Fonts~~ | **Resolved → D-31** |
| Q-03 | ~~Final title~~ | **Resolved → D-29** |
| Q-04 | ~~Localisation~~ | **Resolved → D-31** |
| Q-05 | ~~Mobile landscape~~ | **Resolved → D-31** |
| Q-06 | ~~Dialogue blips~~ | **Resolved → D-31** |
