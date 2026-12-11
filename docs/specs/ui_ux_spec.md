# UI / UX Spec

Desktop-first (D-05): **1920×1080 reference**, scales down to 1280×720 minimum, landscape only. Mouse primary, full keyboard support.

---

## 1. Screen Map

```
Title ─┬─ New Game → Prologue (P-0 scene) → … → Scriptorium (Hub)
       ├─ Continue → Scriptorium
       └─ Settings / Saves / Credits

Scriptorium (Hub) ─┬─ Story Map (Campaign / Retold toggle) → Stage Prep → Battle → Results → [Scene]
                   ├─ Heroes → Hero Detail (Stats | Skills | Relics | Talents | Bond | Story)
                   ├─ Recall Circle → Banner → Recall Animation → Results
                   ├─ Bindery (Relics: Upgrade | Salvage | Craft | Reroll)
                   ├─ Hearth (Chats | Gifts | Episodes)
                   ├─ Map Table (Expeditions)
                   ├─ Archive (Story | Heroes | Bestiary | Lore | Annotations)
                   ├─ Lantern Post (Shop | Login | Events)
                   ├─ Trials · Endless Index · Rehearsal Hall · Margin Event
                   └─ Inventory · Errands · Mail (system grants) · Settings
```

## 2. Global HUD (Hub & menus)
- **Top bar:** Scribe Rank and XP; currencies (Gilt, Lore, Starlit Ink, Quills); settings gear. Hovering a currency shows its sources.
- **Left rail:** Errands (with badge), Events, Mail.
- **Bottom dock:** Story · Heroes · Recall · Scriptorium · Battle modes. Large icons with labels.
- **Idle stack** on the Reading Desk glows when ≥ 1 h accrued; clicking it opens the claim dialog.
- **Notification badges** (ink-drop dot) appear only for actionable items. Badge noise is capped: no badges for "new item exists".

## 3. Story Map
- Each chapter is a hand-drawn-style parchment map (procedural, using region recipes) with ink-path stage nodes connected by a dashed trail that animates as stages clear.
- Node types: battle (crossed quills), boss (wax seal), scene-only (open book), interlude (campfire).
- Node hover: stage name, enemy Inks, recommended power, star status, first-clear rewards.
- The chapter's map edges show the Blanking creeping (pure flavour).

## 4. Stage Prep
- **Left:** formation grid (3×2) with drag-and-drop from a hero strip (filterable by Ink/Role/Volume, sortable by power/level/stars).
- **Right:** enemy preview: waves, unit portraits with Ink and Role icons, boss trait cards ("Gilded Guard: …").
- **Bottom:** active **Volume Resonance** chips and **Duet** chips, which light up when met; team power vs recommended; **Auto-fill** (best by power with Ink advantage) and **Saved Teams** (5 presets).
- **Guest heroes** show a "Guest" ribbon; they can't be removed when story-required.
- Hotkeys: `1–5` select a slot, `Enter` starts the battle.

## 5. Battle HUD
```
┌────────────────────────────────────────────────────────────────────┐
│ Wave 1/3   ⏱ 1:12          [Battle Log] [Auto ⟳] [1×|2×|3×] [⏸]    │
│                                                                    │
│   (allies grid)                         (enemies grid)              │
│                                                                    │
│ ┌──────┐┌──────┐┌──────┐┌──────┐┌──────┐        Boss HP ████████░░  │
│ │portr.││portr.││portr.││portr.││portr.│                            │
│ │HP ▓▓▓││      ││      ││      ││      │                            │
│ │Ink ◔ ││      ││      ││      ││      │                            │
│ └──1───┘└──2───┘└──3───┘└──4───┘└──5───┘                            │
└────────────────────────────────────────────────────────────────────┘
```
- **Portrait cards** (bottom): HP bar, Ink ring that fills; when full, the card **glows and lifts** and its key number pulses. Click or press `1–5` to cast. Hover to see the Ult tooltip.
- Units have small HP bars and status icons overhead; the boss has a large top-right bar with phase pips.
- Telegraphs: red-ink circles on target cells and a short banner ("The Last Verse…").
- `Space` pauses; `A` toggles Auto; `S` cycles speed; `L` opens the log.

## 6. Results
- Victory: stars earned (with criteria checks), rewards cascading in, MVP card with a bark, "Next Stage" / "Replay" / "Back to Map".
- Defeat: **"Why we lost"** panel with up to 3 auto-generated tips from the sim log (e.g., "Your back row took 62% of damage — try a Vanguard with Taunt", "Enemies were mostly Tide — Storm heroes deal +30%"), plus quick links to Level up / Relics / Formation.

## 7. Hero Detail
Tabs:
- **Stats:** level-up button (hold to repeat), star promotion, stat breakdown on hover (base, level, stars, relics, talents, bond).
- **Skills:** each skill with level and per-level values.
- **Relics:** 4 slots, compare on hover, auto-equip by role.
- **Talents:** the Talent Folio (3 branches + capstone). Capstone choice UI shows two facing pages: *Fated* (the legend's words in old ink) vs *Unwritten* (blank page with Ilse's handwriting).
- **Bond:** level, affinity bar, likes, episodes.
- **Story:** Legend / Truth (unlocks progressively), voice-line sampler (bark text), Archive True Page (Bond 8).

A large idle-animating chibi sits on the left, with an expression cycler on click.

## 8. Recall Screen
- Banner art is composed procedurally (featured hero rig in victory pose + Volume-themed background + title calligraphy).
- Buttons: Recall ×1, Recall ×10; cost shown with currency fallback (Quills first).
- "Details" shows rates, pool and pity count.
- Animation is skippable after the first reveal; the ×10 results grid shows NEW ribbons and Torn Page conversions.

## 9. Settings
- **Text:** speed, auto-advance delay, font size (S/M/L/XL), dyslexia-friendly font toggle.
- **Battle:** default speed, auto-Ult default, reduce cut-ins, damage numbers (on/compact/off), bark frequency.
- **Accessibility:** reduce motion, screen-shake off, high-contrast UI, colourblind-assist (adds letter labels to Ink icons: F/W/S/St/T), flashing-effects limiter.
- **Audio:** master/music/SFX/blips (when audio exists, Q-01).
- **Save:** manual save slots (3) + autosave; export to file / import from file; reset.

## 10. Input & Accessibility Rules
- Every action is reachable by keyboard (Tab order, focus ring in `ilse.indigo`).
- Hit targets ≥ 32×32 px at 1080p.
- Text contrast ≥ 4.5:1 on parchment.
- Never convey information by colour alone.
- No timed inputs required for progress (manual Ult timing is optional with Auto).
- Pause is allowed everywhere; scenes have a backlog.

## 11. Onboarding (first 15 minutes)
| Step | Teaches | Where |
|---|---|---|
| 1 | Advance dialogue, Skip/Log | P-0 |
| 2 | Watching a battle | P-1 |
| 3 | Formation drag-and-drop, manual Ultimate | P-2 |
| 4 | Ink advantage, Auto toggle | P-3 |
| 5 | The Scriptorium, idle stack, Recall (scripted Epic+) | After P-3 |
| 6 | Level up, Hero Detail | Before 1-1 |
| 7 | Relics | 1-3 |
| 8 | Hearth & Bond | 1-6 |
| 9 | Talents | 1-10 |
Tutorial prompts are diegetic where possible (Smudge points; Gloam explains). Each can be dismissed and is reviewable in Archive → Guides.
