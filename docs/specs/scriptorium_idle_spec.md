# Scriptorium (Hub/Base) & Idle Spec

## 1. The Scriptorium

**Fiction:** A pocket realm inside the Marginalia: a cosy library-village built on a floating island of vellum in a soft ink-wash sky. Pages drift like leaves. Retold heroes live here between battles. It starts as a single reading desk and a lamp (Prologue), and grows into a bustling home.

**Presentation:** A PixiJS 2.5D side-view diorama (gently scrollable left/right, ~2.5 screens wide). Buildings are procedurally drawn and visibly grow with level (extra floors, banners, lights). Owned heroes wander, sit, chat in pairs (Duet partners prefer each other), and show idle barks in speech bubbles. Smudge bounces around and can be clicked for a random line.

### 1.1 Buildings (v1.0)

| Building | Unlock | Function | Levels |
|---|---|---|---|
| **The Reading Desk** (centre) | Prologue | Hub core; its level caps other buildings' levels; story map access | 1–10 |
| **The Recall Circle** | P-3 | Gacha banners | 1 (cosmetic upgrades via Index rewards) |
| **The Inkwell** | Ch1-1 | Raises idle Gilt/Vellum output; Starlit Ink trickle at Lv5+ | 1–10 |
| **The Reading Room** | Ch1-4 | Idle Lore +%; **Study** slots (1→4) give passive XP to placed heroes | 1–10 |
| **The Bindery** | Ch1-7 | Relic upgrade, salvage, craft (Lv3), reroll (Lv6) | 1–10 |
| **The Hearth** | Ch1-6 | Bonds: daily chats, gifts, bond episode viewer, capstone vignettes | 1–10 |
| **The Map Table** | Ch1-10 | Expeditions; more slots and longer/better missions with level | 1–10 |
| **The Archive** | Ch1-14 | Hero lore, read-scenes replay, enemy bestiary, Annotations (achievements), Level Sync at Lv5 | 1–10 |
| **The Lantern Post** | Ch2-1 | Gloam's Lantern Shop, login calendar, event board | 1–5 |
| **The Rehearsal Hall** | Ch1-3 | Sandbox battles vs dummies and recorded stage teams; DPS meter | 1 |

**Upgrade cost:** `Gilt = 5,000 × 2.2^(lvl−1)`, `Vellum = 20 × 2^(lvl−1)`. Duration: instant (respectful). The Reading Desk level gates others: `other.level ≤ desk.level`. Desk upgrades also require a chapter-progress milestone (Desk Lv4 needs Ch1 clear, Lv7 needs Ch2 clear, Lv10 needs Ch3 clear).

### 1.2 Decorations
Purely cosmetic hub props (Mossbelly's bridge, Maren's ship-in-a-bottle, Index milestone trophies). They are placed on predefined anchor points; no free-form building needed for v1.0.

## 2. Idle: "The Unfinished Tale"

**Fiction:** While Ilse rests, her heroes keep "reading ahead": rehearsing the furthest stage. Rewards accrue on the Reading Desk as a glowing stack of pages.

### 2.1 Accrual
Based on `progressIndex` = highest cleared campaign stage (0..45).

| Reward | Base rate per hour |
|---|---|
| Gilt | `600 + 90 × progressIndex` |
| Lore | `400 + 70 × progressIndex` |
| Insight | `0` before Ch1-1; then `10 + 1.5 × progressIndex` |
| Vellum | `2 + 0.2 × progressIndex` |
| Starlit Ink | 10/h (×1.0–1.5 by Inkwell level) |
| Random drops | Roll every 15 min of accrued time: relic (40%), Mementos (25%), Torn Pages for a story-recruit hero (15%), Skill Scroll (10%), Binding Thread (10%) |

Modifiers: Inkwell (+5% Gilt/Vellum per level), Reading Room (+5% Lore per level), Archive (+2% all per level).

### 2.2 Cap
Base cap **12 hours**; Reading Desk Lv5 → 16 h; Lv10 → 24 h.

### 2.3 Fast Read
Instantly grants 2 hours of accrual. First daily use free; then 50 / 100 / 150 Starlit Ink; max 6 per day.

### 2.4 Clock handling
- Store `lastClaimAt` (epoch ms) and `lastSeenAt` in the save.
- `elapsed = clamp(now − lastClaimAt, 0, cap)`. If `now < lastSeenAt − 5 min` (clock went backwards), elapsed = 0 and `lastClaimAt` resets to `now`. No punishment beyond that.
- Random drops use the save's seeded RNG stream advanced by the number of 15-minute rolls, so reclaiming can't be re-rolled by reloading.

## 3. Expeditions (Map Table)

- Dispatch idle heroes (who stay usable in battles; expeditions use "echoes", which matches the fiction and the QoL goal) on missions displayed on a parchment map.
- **Slots:** 2 at Lv1 → 6 at Lv10. Missions refresh daily (count = slots + 2).
- **Mission template:** duration (2/4/8/12 h), requirements (e.g., "2 Tide heroes", "a Vanguard of 3★+", "a Hollow Fables hero"), rewards (Vellum, Mementos, Torn Pages for Tale/Epic, Gilt, Starlit Ink at higher tiers).
- **Story flavour:** each mission has a one-line vignette ("Brannoc and Maren go fishing in the margin. They catch a sentence."). After Ch2, rare **"Lost Page"** expeditions reveal short lore snippets added to the Archive.
- Requirements met with **bonus traits** (matching Duets, the hero whose region the mission is in) give +20% rewards.

## 4. Hearth (Bonds UI)

- **Daily chats:** choose 3 heroes per day; each plays a short 2–4 line vignette from a pool (`narrative_systems_spec.md` §6) and grants +15 Affinity.
- **Gifts:** give Mementos (liked ×1.5, disliked ×0.5 with a funny reaction line).
- **Bond episodes:** listed per hero; locked ones show their unlock level.
- **Capstone vignettes:** short scenes when choosing Fated or Unwritten.

## 5. Daily Reset Tasks Touching the Hub
At 04:00 local: refresh expeditions, Hearth chat count, Lantern Shop, Trials attempts and errands. Show a gentle "A new page" morning card the first time the player opens the game after reset.
