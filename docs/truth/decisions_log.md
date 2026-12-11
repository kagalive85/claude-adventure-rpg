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
| D-33 | Rig parts are baked once with Canvas 2D (fill → cel-shade crescent → rim → ink outline) and posed as flat, z-sorted sprites; the part hierarchy is composed in our own matrix code | One texture per part/face variant, no per-frame vector work; draw order independent of the bone tree (a hand can pass in front of the head) |
| D-34 | Clips are shared per body type (`humanoid`) and address parts by id; tracks for parts a rig lacks are ignored (e.g. `weapon`) | 20 heroes reuse one clip set; per-hero flavour comes from parts, springs and a few optional tracks |
| D-35 | Ink blobs (Smudge, Blots) have no skeleton: a procedural outline baked once, animated by procedural clips with the same names and event timings as humanoid clips | Blobs squash and stretch rather than bend; the battle view treats every unit as one `Actor` |
| D-36 | Silhouette gate: solid-black masks, each normalised to its own bounding box, must have pairwise IoU < 0.85 (Bastian, Pip, Blot) | Measures shape, not size, so a small unit cannot pass just by being small |
| D-37 | Performance gate in CI is rig-update CPU time with 12 animated rigs (< 4 ms/frame), not wall-clock fps | Headless CI renders on a software GPU (SwiftShader) where even an empty full-screen sky misses 60 fps; real fps is checked by hand in the Rig Lab HUD |
| D-38 | Background recipes: runs of static layers are cached as one texture each; only drifting layers (fog) stay live | Cuts full-screen overdraw from 11 layers to about 3, which is what bounds integrated GPUs |
| D-39 | Developer **Rig Lab** page (`lab.html`) ships with the build | Lets art be reviewed in a browser with no tooling; also the target of the M2 automated checks |
| D-40 | Skills are data: a small **effect DSL** (`damage`, `heal`, `shield`, `status`, `cleanse`, `stack`, `consumeStacks`, `ink`) with named target selectors, interpreted by the sim. Ultimates fire at a fixed hit frame (0.6 of the cast) | New heroes need data, not sim code; `validateBattle` catches bad references at build time. The renderer times the attack clip so its hit lands on the sim hit frame |
| D-41 | Enemy defs may carry a **`statMult`** that overrides the tier multiplier per stat (hp/atk/def) | Bosses need shapes the tier table can't express (the Blot-Hulk: lots of HP, gentle hits) |
| D-42 | **Prologue battles use story-fixed parties and levels** (Bastian L3–5, Pip L4–5) and tutorial hints; P-1 locks the formation | The prologue teaches; it must not depend on the player's roster. Target from the harness: ≥ 90% Auto win rate on P-1..P-3 (measured 100 / 100 / 94%) |
| D-43 | Battle **golden tests** hash the full event stream (cyrb53, numbers rounded to 3 dp) for fixed seeds and inputs. Any change to sim code or battle data that moves a hash needs a deliberate `npx vitest run tests/golden.test.ts -u` | Catches accidental behaviour changes, keeps intended ones explicit in review |
| D-44 | Ally Ultimate **cut-ins freeze battle time for 0.6 s**; off when Reduce Motion is on. Opening the battle log pauses the battle | The cut-in is the payoff for a manual Ult, but it must never cost the player time or hide a telegraph |
| D-45 | Deferred from M3: Volume tier-4 resonance effects and Wildsong regen (stat bonuses only for now); per-hero kits beyond Bastian and Pip arrive with their chapters | Only the prologue cast fights in M3 |
| D-46 | Ink source lives in `content/story/*.ink` and is **compiled at build time** by a Vite plugin (`tools/vite/inkPlugin.ts`); the game ships ink JSON and the runtime-only `inkjs` engine | The compiler is large and Node-only; compile errors fail the build with ink's own messages |
| D-47 | **Choice tags go inside the brackets**: `* [Text #tone: warm #affinity: pip+15]`. Tags after the bracket belong to the next line of output | That is how ink attaches tags; the validator rejects stage tags on choices |
| D-48 | **Save format v2** adds `seenScenes`, `seenLines` and `pendingAffinity`; v1 saves migrate with the Scriptorium already open. Affinity for a hero not yet recruited (Pip at P-2) is held and applied on recruit | Choices can name heroes who join later in the same scene or chapter |
| D-49 | **Story flow:** a chapter is an ordered list of scene and stage nodes. New Game walks the Prologue (scene → pre-scene → prep → battle → post-scene …); pre/post scenes play on the first attempt and first clear only; finishing the chapter sets `scriptorium` and opens the hub. Before that, Continue resumes the story | The Prologue is one unbroken run start-to-hub (M4 exit), and replays never force scenes again |
| D-50 | **Skip** fast-forwards seen lines only (setting *Skip unseen text*, off by default). **Skip scene** takes each choice's first option, then shows the scene's authored `# recap:` card | Players never lose story they haven't read without seeing a summary; every scene must carry a recap (validated) |
| D-51 | Mister Gloam uses a **"shadow" face library**: glowing eyes only, no brows or mouth. Blob rigs show expressions as **body moods** (eye shape, squash, tears, stare) | Gloam's face must stay unreadable; Smudge has no face parts, so mood is carried by the whole body |
| D-52 | VN portraits are the battle rigs drawn at bust scale (≈ 5–8×), baked at a matching resolution; speaker full-bright, others dimmed | One rig per character serves battle and story (art_direction_spec §8) |
| D-53 | Prologue backgrounds: `quillhaven_stacks`, `the_white`, `pale_shore` (P-1, P-2), `hollowmere_waystation` (P-3), `waystation_belltower`. Prologue music adds the `quiet`, `mystery` and `white` tracks | The first battles happen on the Pale shore outside the white, as the story describes |
| D-54 | **Barks** are view-side only (`src/narrative/barks.ts`): driven by sim events with their own RNG, never by the sim. One bubble per side, 4 s global cooldown, Ults and battle end always speak, 30 % opening duet, 35 % of skill casts | Keeps golden tests independent of flavour text and fights readable |
| D-55 | **Secret-leak check:** `content/secrets.json` lists each secret's reveal chapter and spoiler phrases; the validator fails any scene in an earlier chapter, or any bark, that contains one | Clues are planted on purpose, so leaks must be caught mechanically (story_bible §clue map) |

## 3. Open Questions

| # | Question | Default until decided |
|---|---|---|
| Q-01 | ~~Audio direction~~ | **Resolved → D-30** |
| Q-02 | ~~Fonts~~ | **Resolved → D-31** |
| Q-03 | ~~Final title~~ | **Resolved → D-29** |
| Q-04 | ~~Localisation~~ | **Resolved → D-31** |
| Q-05 | ~~Mobile landscape~~ | **Resolved → D-31** |
| Q-06 | ~~Dialogue blips~~ | **Resolved → D-31** |
