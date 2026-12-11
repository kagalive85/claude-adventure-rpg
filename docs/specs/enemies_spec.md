# Enemies Spec

Enemy families, roster, bosses and Act 1 encounter design. Enemies use the same stat and skill system as heroes (`combat_spec.md`). Enemy stats = role base × `enemyProfile` × level scaling (no stars/rarity; use `tier` multipliers instead).

## 1. Enemy Tiers
| Tier | Stat mult | Notes |
|---|---|---|
| Minion | ×0.6 | Fodder; Basic only, sometimes a Skill |
| Standard | ×1.0 | Basic + Skill |
| Elite | ×1.8 | Basic + Skill + Passive; gold name |
| Boss | ×6–10 HP, ×1.6 other | Full kit, Ink + Ult, phases, telegraphs, control resistance |

## 2. Families

### 2.1 Blotlings (ink spills) — mixed Inks; Ch.P–3
Visual: glossy ink blobs with eyes, colour-tinted by Ink; they splash apart on death.
| ID | Name | Tier | Ink | Role | Notes |
|---|---|---|---|---|---|
| `blot` | Blot | Minion | any | Striker | Bounces into lane |
| `splatter` | Splatter | Standard | Flame/Tide | Arcanist | Ranged ink spit; Smudged 20% |
| `inkwisp` | Inkwisp | Standard | Storm | Support | Heals blots; flees front row |
| `blot_hulk` | Blot-Hulk | Elite/Boss(P-3) | Stone | Vanguard | Absorbs dead blots to grow (+10% HP each) |
| `drip_swarm` | Drip Swarm | Minion | Wild | Striker | Comes in 3s |

### 2.2 The Pale (blankness) — Ch.P–3
Visual: white, featureless shapes with faint pencil outlines; stray letters drift off them. Their attacks apply **Blank**.
| ID | Name | Tier | Ink | Role | Notes |
|---|---|---|---|---|---|
| `pale_moth` | Pale Moth | Minion | Storm | Striker | Fast, low HP |
| `eraser_hound` | Eraser Hound | Standard | Stone | Striker | Bite applies Blank 3 s |
| `whiteout` | Whiteout | Standard | Tide | Warden | Silences 2 s |
| `redaction_wraith` | Redaction Wraith | Elite | Storm | Arcanist | Lane-wide Blank beam |
| `the_unwritten` | The Unwritten | Elite | (none: neutral to all) | Vanguard | Takes 50% less from DoTs |

### 2.3 Misprints (corrupted legends) — Ch.1+
Visual: a hero's rig with doubled offset outline, desaturated palette, and letters peeling off. Reuses hero rigs (`art_direction_spec.md` §3.6).
| ID | Name | Tier | Notes |
|---|---|---|---|
| `misprint_knight` | Misprinted Knight | Standard | Generic Aurelian knight misprint |
| `misprint_corvina` | **The Oathbreaker** (Misprinted Corvina) | Boss 1-14 | see §3 |
| `misprint_sailor` | Drowned Misprint | Standard | Tide, Ch2 |
| `misprint_scholar` | Burned Misprint | Standard | Flame, Ch3 |

### 2.4 Order of the Last Word — Ch.1-7+
Visual: white/cream robes and wax armour, gold full-stop seals; they hum lullabies (bark text).
| ID | Name | Tier | Ink | Role | Notes |
|---|---|---|---|---|---|
| `acolyte` | Concluder Acolyte | Minion | Tide | Support | Shields allies |
| `epilogue_sister` | Epilogue Sister | Standard | Storm | Warden | "Lullaby": Slow + Inspired-steal |
| `concluder_knight` | Concluder Knight | Elite | Stone | Vanguard | Applies **Sealed** (custom: SPD −30%, stacks into Stun at 3) |
| `wax_vigil` | Vigil | Boss 2-7 | Stone | Vanguard | see §3 |
| `gilded_champion` | Gilded Champion | Boss 1-7 | Flame | Vanguard | Varrance's construct; see §3 |

### 2.5 Regional wildlife (one set per chapter)
| Chapter | Enemies |
|---|---|
| Ch1 Aurel | `hedge_wyrmling` (Flame Striker; a joke callback: actually goose-shaped), `bramble_boar` (Wild Vanguard), `windmill_golem` (Storm Elite) |
| Ch2 Coast/Forest | `drowned_folk` (Tide Striker), `thorn_sprite` (Wild Arcanist), `gull_harpy` (Storm Striker), `wreck_crab` (Stone Vanguard), `text_eel` (Tide Arcanist) |
| Ch3 Desert | `glass_scorpion` (Stone Striker; Freezes), `dune_djinnling` (Flame Arcanist), `mirage` (Storm Warden; clones), `lamp_moth` (Flame Minion) |

**Count:** Blotlings 5 + Pale 5 + Misprints 4 + Order 5 + wildlife 12 + bosses (unique forms) ≈ 35 enemy types. ✔

## 3. Bosses (Act 1)

Each boss has a **mechanic the player must notice**. Telegraphs give 1.5 s warning.

| Stage | Boss | Ink | Mechanic | Lesson taught |
|---|---|---|---|---|
| P-3 | **Blot-Hulk** | Stone | Every 10 s absorbs a live Blot to heal 10% and grow. Kill minions first. | Target priority via formation; Ult timing |
| 1-7 | **Gilded Champion** | Flame | **Gilded Guard**: takes 70% less damage from the front until its shield is broken by 3 control effects. | Control and Wardens |
| 1-14 | **The Oathbreaker** (Misprinted Corvina) | Stone | **Turned Blade**: periodically taunts and "betrays", attacking the back row with an AoE (telegraphed lane). Guest Corvina's Skill cancels Turned Blade if timed (taunt contest). | Manual Ult/skill interplay, Taunt |
| 2-7 | **The Vigil** | Stone | **Concluding Hymn**: every 15 s, the lowest-HP ally is Sealed (Stun 4 s) unless Cleansed. Spawns Acolytes. | Cleanse/Support value |
| 2-14 | **The Leviathan of the Last Verse** | Tide | 3 segments (head + 2 coils as separate targets). **The Last Verse**: a stanza prints across the screen over 20 s; if the head isn't below 50% HP when it completes, Maren is "dragged under" (removed for 10 s). On success, the stanza is **struck through** (scripted VFX). | DPS checks, focus targeting |
| 3-7 | **The Lamp-Wyrm** | Flame | Burns stack on all heroes; **Lamp Gutter** at 50%: the arena darkens (Smudged all heroes) until the 3 lamp-moths are killed. | Element counters (Tide), adds |
| 3-14 | **The Redactor** (Orrin) | Storm (P1) / neutral (P2) | **P1:** Pen-blade combo + Pale constructs; at 60% HP → **P2 "Redaction"**: every 8 s a grid column on the player's side is erased (units in it take 30% maxHP and Blank). Survive **45 s** or bring him to 30% → scripted win. He never truly dies. | Positioning, sustain |

**Boss narrative rule:** after story boss fights, a post-battle scene always follows; bosses never "die on screen" unless canon says so (Misprints dissolve into letters; the Leviathan sinks back into text).

## 4. Encounter Design Guidelines
- **Waves:** normal stages 2 waves, chapter mid/finals 3 waves (boss in the final wave).
- **Ink theming:** each chapter leans on 2 Inks (Ch1 Stone/Flame, Ch2 Tide/Wild, Ch3 Flame/Storm), so swapping teams is rewarded but never mandatory.
- **New-mechanic cadence:** introduce one new enemy mechanic per 3 stages; it appears alone first, then combined.
- **Retold variants:** same stage + Annotation modifier + 1 elite swap.
- **Level curve:** stage `C-N` enemy level = `round(start[C] + (end[C] − start[C]) × (N − 1) / (stages[C] − 1))`, with ranges P: 1→4, Ch1: 6→23, Ch2: 24→36, Ch3: 37→48. Bosses get +2. This matches `progression_spec.md` §8.
