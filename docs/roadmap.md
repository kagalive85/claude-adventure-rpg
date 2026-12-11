# Roadmap — v1.0 "Act 1: The Margin"

Milestones are sequential. Each ends in a playable, testable build. Exit criteria must pass before moving on.

| # | Milestone | Content | Exit criteria |
|---|---|---|---|
| **M0** | **Design baseline** ✅ | Master GDD, truth docs, specs | Docs reviewed and approved by the director |
| **M1** | **Foundations** ✅ | Vite/TS/Pixi/Preact skeleton, state store, save/load, data pipeline with Zod, content validator, CI, procedural audio engine, title and placeholder hub scenes | Empty game boots; save round-trips; CI green |
| **M2** | **Rig & Art Prototype** ✅ | Chibi rig builder, part baking, expressions, idle/attack/hit/defeat clips; Bastian, Pip, Smudge, Blot; grain/panel generators; one background recipe | Silhouette test on 3 rigs; 60 fps with 12 animated rigs |
| **M3** | **Combat Vertical Slice** ✅ | Headless sim (gauges, targeting, damage, statuses, Ink/Ults), BattleView playback, battle HUD, results, battle log | Golden tests; P-1..P-3 battles playable with manual Ults |
| **M4** | **Narrative Slice** ✅ | inkjs runner, tag parser, VN stage, choices, backlog, skip/recap, barks | Full Prologue playable start-to-hub with scenes |
| **M5** | **Meta Core** | Levels, stars, Recall (banners, pity, animation), Scriptorium hub v1 (Desk, Recall Circle, Inkwell, Reading Room), idle accrual | First 15-minute onboarding passes playtest |
| **M6** | **Chapter 1** | 14 stages, Ch1 enemies + 2 bosses, Mossbelly/Lysande/Corvina rigs and kits, relics + Bindery, Hearth + bonds, Rehearsal Hall | Ch1 clearable with story recruits; balance harness ≥ 90% |
| **M7** | **Chapter 2** | 14 stages, Order faction, Leviathan, talents + capstones, Map Table expeditions, Lantern Post, first Margin Event | Ch2 complete; event schedule works on the local clock |
| **M8** | **Chapter 3 & Endgame** | 14 stages, Redactor fight, Archive, Trials, Endless Index 1–100, Retold campaign, remaining hero rigs (all 20) | Act 1 complete end-to-end |
| **M9** | **Polish & Release** | Bond episodes (60), barks pass, accessibility pass, performance pass, economy tuning, audio polish (D-30) | Success criteria in `master_gdd.md` §11 met |

## Content Production Checklist (per hero)
- [ ] Rig data (parts, expressions, clips) passes the art tests
- [ ] Kit data (5 skills + capstones) passes the kit validator
- [ ] Barks (all triggers, duets)
- [ ] 8 Hearth chats, 3 bond episodes, 2 capstone vignettes
- [ ] Archive entry + True Page
- [ ] Balance harness pass

## Post-v1.0 (outline)
- **v1.x:** Margin Events cadence, Act 1 QoL, mobile landscape (Q-05).
- **v2.0 "The Palimpsest":** Act 2 (Ch. 4–6), new heroes from the Marginalia's abandoned characters, Hollow region.
- **v3.0 "The Unwritten":** Act 3 (Ch. 7–9), finale, "New Pages" post-game.
