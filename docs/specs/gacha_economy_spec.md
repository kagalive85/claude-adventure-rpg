# Gacha (Recall) & Economy Spec

**Principle:** No real money, ever (D-04). Every currency is earned through play. The gacha is tuned for *delight and steady progress*, not scarcity.

---

## 1. Currencies

| Currency | Type | Primary use | Cap |
|---|---|---|---|
| **Gilt** | Soft | Levels, promotions, relic upgrades, buildings | none |
| **Lore** | Soft | Hero XP | none |
| **Starlit Ink** | Premium-like (earned) | Recalls (100 per pull), Fast Read, shop refresh | none |
| **Recall Quill** | Ticket | 1 Recall on any standard or Spotlight banner | none |
| **Torn Pages (hero)** | Shard | Star promotion for that hero | none |
| **Blank Pages** | Universal shard | Substitute for any hero's Torn Pages 1:1 (max 50% of any single promotion) | none |
| **Insight** | Progression | Talent nodes | none |
| **Binding Thread** | Material | Relic upgrade | none |
| **Glyph Dust** | Material | Relic substat reroll; Bindery crafting | none |
| **Vellum** | Material | Scriptorium buildings | none |
| **Mementos** | Gift items | Bond affinity | none |
| **Skill Scrolls** | Material | Raise a skill level | none |
| **Bookmarks** | Shop token | Recall Shop (earned 1 per Recall) | none |
| **Event Tokens** | Temporary | Event shop; convert to Gilt when the event ends | per event |

## 2. Recall Banners

### 2.1 Rates (all banners unless stated)
| Rarity | Rate |
|---|---|
| Legend | **4%** |
| Epic | **20%** |
| Tale | **76%** |

- **10-Recall** costs 1,000 Starlit Ink (or 10 Quills) and guarantees at least one Epic or better.
- **Pity (Legend):** soft pity from pull 45 (Legend rate +5% per pull after the 44th); **hard pity at 60**. The counter is shared across the Open Shelf and Spotlight banners only within their own banner type.
- **Spotlight 50/50:** on a Spotlight banner, a Legend has a 50% chance to be the featured Legend; if not, the *next* Legend is guaranteed featured. Featured Epics (2) share 50% of Epic results.
- Rates and counters are shown in the UI ("Recall Details") with the current pity count.

### 2.2 Banner types
| Banner | Pool | Duration | Notes |
|---|---|---|---|
| **Open Shelf** (standard) | All Recallable heroes | Permanent | — |
| **Spotlight** | Featured Legend + 2 Epics + full pool | 14 days, rotating (local-clock schedule in data) | Rotation shows 3 upcoming banners in advance |
| **First Edition** (beginner) | Full pool | Until used | 20 Recalls at 50% cost (max 1 per 10-pull pack ×2); **guaranteed Legend within these 20**; the Legend is **chosen** from Thessaly, Maren or Sahrazad if not rolled naturally by pull 20 |
| **Volume Shelf** | One Volume's heroes only | Rotates weekly | Unlocks Ch3; pity independent |

- Story recruits (§ `character_bible.md`) are **in** the Open Shelf pool too, so duplicates feed their promotions.
- **First Recall** (P-3 tutorial) is scripted: an Epic+ guaranteed from {Rook, Hrolf, Kasimir, Ahzar, Hasp}.

### 2.3 Recall Shop (Bookmarks)
Bookmarks are earned 1 per Recall. The shop sells: specific hero Torn Pages (Tale 1 Bookmark each, Epic 2, Legend 5; weekly limits), Blank Pages, and at 300 Bookmarks a **Legend selector** (once per Spotlight rotation for the featured Legend; this is the "spark").

## 3. Income Targets (engaged free player, Act 1)

| Source | Starlit Ink / day (avg) |
|---|---|
| Daily errands (complete all) | 150 |
| Weekly errands (÷7) | 70 |
| Idle "Unfinished Tale" drops | 60 |
| Campaign first-clears (amortised over Act 1) | 120 |
| Endless Index milestones (amortised) | 50 |
| Expeditions | 40 |
| Achievements ("Annotations") (amortised) | 60 |
| Margin Event (when running, amortised) | 50 |
| **Total** | **≈ 600 (≈ 6 Recalls/day)** |

Plus ~1 Recall Quill per day from logins and events. **Target:** roughly one Legend every 3.5–4.5 days of engaged play; full Act 1 roster collected by about week 6–8; a specific Legend at 6★ is a ~3-month goal (via dupes, Bookmarks and Blank Pages).

Initial grant: 3,000 Starlit Ink + 10 Quills by the end of the Prologue and Chapter 1-3 (onboarding generosity).

## 4. Faucets & Sinks

| Resource | Faucets | Sinks |
|---|---|---|
| Gilt | Idle, campaign, Trials (Gilt day), expeditions, salvage, selling | Levels, promotions, relics, buildings, talents, capstone swap |
| Lore | Idle, campaign, Trials (Lore day), Reading Room | Levels |
| Starlit Ink | Errands, first-clears, achievements, Index, events, idle | Recalls, Fast Read (2nd: 50, 3rd: 100, 4th+: 150), shop refresh (50) |
| Insight | Idle (from Ch1), Trials (Insight day), Index | Talents |
| Binding Thread | Trials (Relic days), idle, salvage | Relic upgrades |
| Vellum | Idle (Inkwell), expeditions, chapter clears | Buildings |
| Torn Pages | Dupes, Retold campaign, Recall Shop, events, expeditions (Tale/Epic only) | Promotions |
| Mementos | Expeditions, Gloam's Lantern Shop, events, errands | Bonds |

## 5. Trials of the Volumes (daily)
| Day | Trial | Reward focus |
|---|---|---|
| Mon | Flame Trial (Ember Canticles-themed) | Emberscript/Gilded Boast relics, Binding Thread |
| Tue | Wild Trial | Songweaver relics, Insight |
| Wed | Stone Trial | Oathkeeper relics, Gilt |
| Thu | Storm Trial | Quickquill relics, Lore |
| Fri | Tide Trial | Tideborn/Margin-Ward relics, Skill Scrolls |
| Sat–Sun | All open | Player choice |

- 3 attempts per day (shared), 10 difficulty tiers, sweep after 3★. Each Trial gives enemies of the Ink that the featured element beats, encouraging element-matched teams.

## 6. Endless Index rewards
- Every floor: Gilt + Lore. Every 5th floor: Starlit Ink 50 + Insight. Every 10th: Starlit Ink 150 + relic chest. Floors 25/50/75/100: a Recall Quill ×5 and a cosmetic Scriptorium decoration.

## 7. Shops

| Shop | Currency | Stock | Refresh |
|---|---|---|---|
| **Gloam's Lantern Shop** | Gilt / Starlit Ink | Mementos, Lore, Thread, Torn Pages (Tale/Epic), relics | Daily (free) + paid refresh 50 Ink |
| **Recall Shop** | Bookmarks | Torn Pages, Blank Pages, Legend selector | Weekly limits |
| **Index Exchange** | Index Seals (from Endless Index) | Legendary relic selectors, Skill Scrolls | Monthly |
| **Event Shop** | Event Tokens | Event hero Torn Pages, decorations, Quills | Per event |

## 8. Daily / Weekly Structure
- **Daily reset:** 04:00 local time. **Weekly:** Monday 04:00 local.
- **Daily Errands (6):** clear 3 stages, collect idle twice, do 1 Hearth chat, 1 Recall, upgrade a relic, finish 1 Trial. Reward: 150 Starlit Ink + Gilt/Lore + activity chest.
- **Weekly Errands:** 5 tasks → 500 Starlit Ink + 2 Quills + Blank Pages ×10.
- **Login calendar:** 28-day cycle with small rewards; days 7/14/21/28 give Recall Quills.

## 9. Fairness & Integrity Rules
1. Displayed rates must equal implemented rates. A unit test samples 1,000,000 seeded Recalls and checks rates within tolerance; pity is tested exhaustively.
2. Recall results use a separate seeded RNG stream persisted in the save (`recallSeed`, `recallCount`), so reloading doesn't re-roll.
3. No "near miss" animations that fake a Legend before revealing a lower rarity.
4. The local-clock schedule tolerates clock tampering silently (it's single-player), but caps idle accrual and ignores backward clock jumps (`scriptorium_idle_spec.md` §2.4).
