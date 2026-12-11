# Progression Spec

Owns hero levels, stars, skill levels, talents, relics, bonds and account progression. Currency sources and prices are in `gacha_economy_spec.md`.

---

## 1. Account Progression

- **Scribe Rank** (account level) 1–60 in v1.0. XP comes from campaign clears, dailies and Trials.
- Rank unlocks: 3× speed (Rank 10 or Ch1 clear), Sweep (Rank 5), Endless Index (Ch1-7), Trials (Ch1-3), Expeditions (Map Table built), Retold Campaign (chapter clear), Margin Events (Ch2-1).
- Feature gates are in `/data/unlocks.json`; the story gate is checked first and the rank second.

## 2. Hero Levels

- Spend **Lore** (and Gilt) to level up. Level cap by stars: **cap = 10 + 10 × stars** (1★ 20 … 6★ 70).
- Cost per level `L → L+1`: `Lore = floor(40 × L^1.6)`, `Gilt = floor(20 × L^1.5)`.
- **Reading Room Study:** heroes placed in study slots gain idle XP (`scriptorium_idle_spec.md`).
- **Level Sync (QoL):** from Scriptorium Archive level 5, up to 5 "synced" heroes are set to the level of your 5th-highest hero (AFK Arena-style resonating crystal). This is the anti-grind measure for trying new heroes.

## 3. Stars (Promotion)

| Rarity | Starting ★ | Max ★ (v1.0) |
|---|---|---|
| Tale | 1★ | 6★ |
| Epic | 2★ | 6★ |
| Legend | 3★ | 6★ |

**Torn Page cost to promote:**

| To | Pages | Gilt |
|---|---|---|
| 2★ | 20 | 2,000 |
| 3★ | 40 | 8,000 |
| 4★ | 80 | 25,000 |
| 5★ | 120 | 60,000 |
| 6★ | 200 | 150,000 |

Totals from start: Tale 460, Epic 440, Legend 400.

**Each promotion grants:** a star multiplier (`combat_spec.md` §2.2), +10 level cap, and **+1 skill level** in rotation: 2★ Basic, 3★ Skill, 4★ Ult, 5★ Skill, 6★ Ult. Heroes start with all skills at Lv1, plus the levels their starting stars would have granted. Skill levels can also be raised with **Skill Scrolls** up to Lv5.

**Duplicate conversion:** a duplicate Recall gives Torn Pages: Tale 20, Epic 40, Legend 80. At 6★, duplicates convert to **Blank Pages** at the same quantity ÷ 4.

## 4. Talent Trees

Each hero has a **Talent Folio**: three branches of 5 nodes each, plus the **Capstone** choice.

| Branch | Shared by | Example nodes |
|---|---|---|
| **Role branch** | All heroes of the role | Vanguard: +HP%, +DEF%, shield strength, taunt duration, damage reduction while taunting |
| **Ink branch** | All heroes of the Ink | Flame: Burn damage, ATK%, crit dmg vs Wild, etc. |
| **Personal branch** | Unique per hero | Modifies the hero's own Skill/Passive (e.g., Bastian: Boast also grants +2% cdmg) |
| **Capstone** | Unique per hero | **Fated** or **Unwritten** (`hero_kits.md`) |

- **Tiers:** node *n* in every branch unlocks at hero level `10 × n` (10/20/30/40/50).
- **Cost:** Insight + Gilt: node 1: 50 Insight; then ×2 per node (50/100/200/400/800).
- **Capstone:** requires all 15 nodes, **Bond 4**, and 1,500 Insight. The choice scene is a short in-hub vignette (1–3 lines) where the hero reacts to Ilse's choice.
- **Respec:** free for branches during v1.0 Act 1 (anti-frustration). Switching the capstone costs 200 Gilt per hero level (no Insight is lost).
- **Node values** live in `/data/talents/*.json`. Each node is +3–8% of a stat or a small mechanical tweak; a full role+Ink branch ≈ +25% to the primary stat.

## 5. Relics (Equipment)

### 5.1 Slots & main stats
| Slot | Main stat options |
|---|---|
| **Blade** | ATK (flat) |
| **Mantle** | HP (flat) or DEF (flat) |
| **Charm** | Crit Rate / Crit Dmg / Eff / Res / SPD |
| **Tome** | ATK% / HP% / DEF% / Heal% / Ink Gain% |

### 5.2 Rarity
| Rarity | Colour | Starting substats | Max level |
|---|---|---|---|
| Common | Grey | 0 | +6 |
| Fine | Green | 1 | +9 |
| Rare | Blue | 2 | +12 |
| Epic | Purple | 3 | +15 |
| Legendary | Gold | 4 | +15 |

- Upgrading uses **Binding Thread** + Gilt. Every +3 adds a new substat (until 4) or raises an existing one.
- Substat pool: ATK, ATK%, HP, HP%, DEF, DEF%, SPD, Crit, Cdmg, Eff, Res. No duplicate of the main stat.
- **Salvage** → Glyph Dust (used for rerolling one substat at the Bindery, from Bindery Lv6).

### 5.3 Sets (Act 1)
| Set | Lore | 2-piece | 4-piece |
|---|---|---|---|
| **Oathkeeper** | Aurel's sworn shields | DEF +15% | Start battle with a Shield = 15% maxHP |
| **Songweaver** | Thornwood ballads | Eff +15% | Your debuffs last +1 s |
| **Tideborn** | Saltmarrow charms | HP +12% | When you cast an Ult, heal allies 4% of your maxHP |
| **Emberscript** | Lamp-Library inks | ATK +12% | Skill damage +25% |
| **Lanternlight** | Hollow lamps | Res +15% | Gain Ward (1) every 10 s |
| **Quickquill** | Loremender pens | SPD +8% | Start battle with 30 Ink |
| **Gilded Boast** | Bastian's "authentic" relics | Crit +10% | Crit Dmg +30% |
| **Margin-Ward** | Apprentice's charms | Heal +12% | Heals also grant a Shield = 20% of the heal amount |

### 5.4 Sources
Campaign first-clear and idle drops (rarity scales by chapter), Trials (set-targeted by day), Endless Index milestones, Bindery crafting (choose set, random main/subs), and event shops.

## 6. Bonds

- **Bond levels 1–10.** Affinity thresholds: 0/100/250/450/700/1000/1400/1900/2500/3200.
- **Sources:** story choices (+10 to +40), Mementos (gifts; liked tags ×1.5), Hearth chats (3 per day, +15 each), battles fielded (+1 per win, max +20/day per hero), Duet wins (+2).
- **Rewards:** Bond 2/4/6: bond episodes (story). Bond 3/5/7/9: +2% HP/ATK (cumulative). Bond 4: capstone unlock requirement. Bond 8: hero's Archive "True Page" (illustrated lore). Bond 10: alternate palette ("Retold" variant colours).
- **Memento preferences:** each hero likes 3 tags (e.g., Brannoc: `food`, `nautical`, `cosy`), dislikes 1, in `/data/heroes/*.json`.

## 7. Retold (Hard) Campaign
- Unlocks per chapter on chapter clear. Stages remix enemy composition, give enemies +40% stats and an Annotation (modifier).
- Each stage is tied to one hero (Tale or Epic) and drops that hero's **Torn Pages** (2–4 per clear). 3 clears per stage per day; sweepable after 3★.
- This is the main deterministic path to promote non-Legend heroes without gacha luck.

## 8. Power Curve Targets (Act 1)
| Milestone | Expected hero level | Expected stars (core team) | Enemy level |
|---|---|---|---|
| Prologue end | 5 | 1–2★ | 1–4 |
| Ch1 end | 22 | 2–3★ | 18–24 |
| Ch2 end | 34 | 3★ | 30–36 |
| Ch3 end | 45 | 3–4★ | 42–48 |
| Endless Index F100 | 65+ | 5–6★ | 70 |

Campaign difficulty should never require gacha luck: a team built only from the 10 story recruits, played well, must be able to clear Act 1 at the expected levels. This is verified by the balance harness.
