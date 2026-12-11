# THE UNWRITTEN SAGA — Master Game Design Document

> Working title: **The Unwritten Saga** (subtitle candidate: *Loremender*)
> Status: Pre-production, documentation baseline v1.0
> Genre: Narrative-driven idle auto-battler / hero collector (web)
> Inspiration: *Demian Saga* (formation auto-battles, story-forward hero collection), idle RPGs

This is the **root document**. It defines the vision and the shape of the game, and points to the truth-source and spec documents that own the details. If this document and a child document disagree, see §12 (Document Hierarchy).

---

## 1. Elevator Pitch

The world of **Vellumere** is a living book: everything that happens is inked onto the pages of the **Ever-Codex**. Now the pages are running out. The edges of the world are fading to white, and someone is *erasing the past*.

You are **Ilse Verran**, an apprentice **Loremender** who escapes the night her city is unwritten. She carries a strange blank book, the **Marginalia**, which lets her do what masters spend lifetimes failing at: **Recall** the heroes of legend off their pages and into the world. Knights cursed as traitors, witches cursed as monsters, pirates who were written to drown all step out of their stories. In the margin, for the first time, they can **choose a different ending**.

Build a company of legends, place them in formation, and watch them fight. Time your ultimates. Uncover a conspiracy that reaches back to the hand that wrote the world.

**Theme in one line:** *No one should have to live inside someone else's ending.*

## 2. Design Pillars

1. **Story First, Always.** Every system has an in-world reason that ties into the theme of authorship. The story is the reward. Players should pull for a hero because they want to hear them talk.
2. **Legends With Second Chances.** Every hero has a *written fate* (their legend) and a *truth* (what really happened). Their arcs, bond stories, talent capstones and battle barks all explore that gap.
3. **Easy to Watch, Deep to Build.** Battles are readable at a glance and satisfying to watch. Depth comes from formation, element and faction synergy, relics, talents, and ultimate timing.
4. **Generous and Respectful.** There is no real-money spending of any kind. Gacha currency is earned only. Idle rewards are fair. There are no stamina walls on the story. Pity is generous.
5. **Handmade in Code.** Every visual is drawn procedurally by the game: chibi rigs, ink-wash backgrounds and particle effects. One consistent "ink on vellum" look.

## 3. Target Audience & Platform

- **Audience:** Players aged 16+ who enjoy story-rich gacha and idle RPGs, visual novels, and team-building auto-battlers. Sessions of 5–30 minutes, plus idle check-ins.
- **Rating target:** PEGI 16 / ESRB T–M boundary. See `truth/style_guide.md` §5 for content boundaries.
- **Platform:** Web browser, **desktop first** (landscape, mouse and keyboard, 1280×720 minimum, 1920×1080 reference). Mobile landscape is a stretch goal and must not compromise the desktop experience.
- **Persistence:** Client-only. Saves live in IndexedDB, with export and import. There are no accounts and no server. The game is hosted as a static site.

## 4. Core Loops

### 4.1 Moment-to-moment (Battle, 30–90 s)
Pick and place up to 5 heroes on a 3×2 formation grid → battle runs automatically → heroes build **Ink** (ultimate energy) → the player clicks a portrait to unleash an **Ultimate** at the right moment, or toggles Auto → win, earn rewards, and maybe trigger a story scene.

### 4.2 Session loop (5–30 min)
Collect idle rewards ("The Unfinished Tale") → level up and equip heroes → push the next Campaign stage and its story scenes → do daily Trials and errands → Recall (gacha) with earned Ink → spend time in the Scriptorium (bonds, upgrades, expeditions).

### 4.3 Long loop (days–weeks)
Finish chapters → recruit and promote heroes (stars) → unlock talent capstones (*Fated* vs *Unwritten*) → read bond stories → climb the Endless Index → play limited **Margin Events** (time-limited story events) → expand the Scriptorium.

### 4.4 The Narrative Loop
Stage clears unlock story scenes → scenes reveal mysteries and recruit heroes → heroes unlock bond stories via affinity → bond stories unlock talent capstones → stronger heroes push the story.

## 5. Game Structure Overview

| Mode | Purpose | Gate | Spec |
|---|---|---|---|
| **Campaign** | Main story, 45 stages in Act 1 | Linear | `specs/narrative_systems_spec.md`, `truth/story_bible.md` |
| **Retold (Hard) Campaign** | Remixed stages, hero Torn Page drops | Clear the chapter | `specs/progression_spec.md` |
| **Trials of the Volumes** | Daily material dungeons by element | Ch.1 | `specs/gacha_economy_spec.md` |
| **The Endless Index** | Tower climb, 100 floors in Act 1 | Ch.1-7 | `specs/combat_spec.md` §12 |
| **Expeditions** | Idle dispatch missions | Map Table | `specs/scriptorium_idle_spec.md` |
| **Margin Events** | Time-limited stories and shops | Ch.2 | `specs/narrative_systems_spec.md` §9 |
| **Rehearsal Hall** | Sandbox and test battles | Ch.1 | `specs/ui_ux_spec.md` |
| **The Scriptorium** | Hub and base building | Prologue | `specs/scriptorium_idle_spec.md` |
| **Recall Circle** | Gacha | Prologue | `specs/gacha_economy_spec.md` |

## 6. The Story (Summary)

Full detail lives in `truth/story_bible.md` and `truth/lore_bible.md`.

- **Prologue — "The Last Page":** On festival night in the library-city of Quillhaven, Ilse finds that the final volume's pages are blank. Her mentor, High Loremender **Orrin Vael**, gives her the Marginalia and pushes her "through the margin" as the city is **unwritten**. A courteous, eerie figure with a lantern, **Mister Gloam**, leads her out of the white. Her first Recall goes gloriously wrong.
- **Chapter 1 — "The Oathbreaker's Lay" (Aurel):** A kingdom has forgotten its queen's name. A *misprinted* version of Dame Corvina, the legendary traitor knight, is fulfilling her cursed ballad. Ilse rebuilds the true verse from folk memory and Recalls the real Corvina, whose "betrayal" was refusing to burn a village.
- **Chapter 2 — "Salt in the Ballad" (Brinewold coast & Thornwood):** The search for the Concordance (the index of all things) leads across the Drowned Lanes with pirate-legend Maren Saltgrave, toward the monster written to sink her. The **Order of the Last Word** appears, led by the gentle and terrifying **Perpetua**, who wants to give the world a *Good End*: a final, happy, frozen sentence. Maren survives her written death. Fate can be broken in the margin.
- **Chapter 3 — "The Burning Index" (Sunscour & Qasr Lumen):** In the Lamp-Library, Ilse learns the true crisis: the Ever-Codex has **no pages left**. The masked **Redactor** who erases history is unmasked as **Orrin**, alive, scraping the past to buy the world more days. "Quillhaven bought you three years." Act 1 ends with Smudge, Ilse's ink-blot familiar, speaking in a voice not its own: *"And she picked up the pen."*
- **Acts 2–3 (outlined):** The Author's identity, Ilse's origin, Perpetua's tragedy, Gloam's secret, and a final choice: Ilse refuses to become the world's sole new Author and instead writes *"And everyone picked up the pen."* The future becomes unwritten in the good sense: open.

## 7. Heroes Overview

- **Act 1 roster:** 20 heroes from 5 **Volumes** (factions), 4 per Volume. The canonical list is `truth/character_bible.md` §3. Combat kits are in `specs/hero_kits.md`.
- **Rarity:** Tale (R) ×7 · Epic (SR) ×8 · Legend (SSR) ×5, one Legend per Volume.
- **Elements ("Inks"):** Flame, Wild, Stone, Storm, Tide. 4 heroes each. They form a five-way advantage cycle.
- **Roles:** Vanguard, Striker, Arcanist, Warden, Support. 4 heroes each.
- **Acquisition:** 10 heroes join for free through the story (including 1 Legend: Corvina). The rest come from Recall (gacha) using earned currency. Story stages lend missing story-critical heroes as **Guests**.

## 8. Systems Overview

| System | Summary | Owner doc |
|---|---|---|
| Combat | Real-time-with-gauge auto battle, 3×2 grid, manual ults, elements, Volume Resonance, Duets | `specs/combat_spec.md` |
| Hero kits | Basic, Skill, Ultimate and Passive for each hero, plus *Fated/Unwritten* capstones | `specs/hero_kits.md` |
| Progression | Levels, stars (Torn Pages), talent trees, relic equipment, bond levels | `specs/progression_spec.md` |
| Gacha & Economy | Recall banners, rates and pity, currencies, faucets and sinks, shops | `specs/gacha_economy_spec.md` |
| Scriptorium & Idle | Hub base buildings, idle rewards, expeditions, daily reset | `specs/scriptorium_idle_spec.md` |
| Narrative systems | ink-script scenes, choices, affinity, bond stories, barks, events | `specs/narrative_systems_spec.md` |
| Enemies | Enemy families, bosses, Act 1 encounter tables | `specs/enemies_spec.md` |
| Art direction | Procedural chibi rigs, expressions, animation, backgrounds, VFX, UI art | `specs/art_direction_spec.md` |
| UI / UX | Screen list, flows, HUD, accessibility | `specs/ui_ux_spec.md` |
| Technology | TypeScript, PixiJS, Vite, inkjs, deterministic sim, saves, testing | `specs/technical_architecture.md` |

## 9. Monetisation Statement

There is **none**. No real-money purchases, ads or premium currency for sale. The gacha exists because collecting legends is fun and it fits the fiction. It is tuned for generosity and paced for long-term play. Its "live-service" rhythm (dailies, rotating Spotlight banners, Margin Events) is driven by the **local clock** and by content shipped in updates.

## 10. Scope: Version 1.0 = "Act 1: The Margin"

- Prologue plus 3 chapters, **45 campaign stages** (Prologue 3 + 14 × 3), plus Retold versions of the 42 chapter stages
- 20 playable heroes, about 35 enemy types, 7 bosses (see `specs/enemies_spec.md`)
- At least 3 bond episodes per hero (60 total)
- 9 Scriptorium buildings, levels 1–10
- Trials (5 elements), Endless Index floors 1–100, Expeditions, Rehearsal Hall
- 1 launch Margin Event template (with 1 sample event)
- Full save, idle and offline systems

The Act 2 and Act 3 story is **outlined** in the truth docs so that Act 1 foreshadowing is correct. It is not in v1.0 scope. See `roadmap.md`.

## 11. Success Criteria

- A new player reaches their first Recall within 10 minutes and their first manual Ultimate within 5 minutes.
- At least 70% of testers say they want to know "what happens next" at the end of each chapter.
- Each hero can be identified by silhouette alone (art test).
- Battles at 1× resolve in 30–90 s. Players can understand "why I lost" from the battle log and results screen.
- 60 fps on a mid-range laptop with integrated graphics, with 10 units and effects on screen.

## 12. Document Hierarchy & Single Source of Truth

Every fact has **one home**. Other documents reference that home instead of restating it.

```
docs/
├── master_gdd.md                 ← vision, pillars, scope, map of everything (this file)
├── roadmap.md                    ← milestones and build order
├── truth/                        ← CANON. Narrative and world facts. Wins on any story/lore conflict.
│   ├── decisions_log.md          ← every direction decision and why
│   ├── lore_bible.md             ← cosmology, history, geography, factions, secrets
│   ├── story_bible.md            ← full plot: Acts 1–3, Act 1 stage-by-stage beats, mystery clues
│   ├── character_bible.md        ← protagonist, NPCs, villains, all 20 heroes (canonical roster)
│   ├── style_guide.md            ← narrative voice, writing rules, content boundaries, naming
│   └── glossary.md               ← every in-world term, one definition
└── specs/                        ← IMPLEMENTATION. Numbers, rules, data shapes. Wins on mechanics.
    ├── combat_spec.md
    ├── hero_kits.md
    ├── progression_spec.md
    ├── gacha_economy_spec.md
    ├── scriptorium_idle_spec.md
    ├── narrative_systems_spec.md
    ├── enemies_spec.md
    ├── art_direction_spec.md
    ├── ui_ux_spec.md
    └── technical_architecture.md
```

**Conflict rules**
1. Story, lore, character and name conflicts: `truth/` wins.
2. Numbers, formulas and data-shape conflicts: `specs/` wins.
3. Vision, scope and pillar conflicts: `master_gdd.md` wins.
4. Any change to a truth doc must be logged in `truth/decisions_log.md`.
5. Hero identity (name, rarity, element, role, Volume) is owned by `truth/character_bible.md` §3. `specs/hero_kits.md` must match it.

## 13. Open Questions

Tracked in `truth/decisions_log.md` §3. These include audio direction, fonts, the final title and localisation.
