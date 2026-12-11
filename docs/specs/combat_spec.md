# Combat Spec

Owns battle rules, formulas, targeting, statuses, synergies and battle flow. Hero-specific abilities are in `hero_kits.md`; enemy data is in `enemies_spec.md`. All numbers are **initial tuning values** and live in data files (`/data/balance/*.json`). Code must never hard-code them.

---

## 1. Overview

- Two sides: **Allies** (≤ 5 heroes) and **Enemies** (≤ 6 per wave, 1–3 waves).
- Each side has a **3×2 grid**: 3 **lanes** (top, middle, bottom) × 2 **rows** (front, back). One unit per cell.
- The battle runs **automatically** in a deterministic simulation at a fixed **30 ticks/second**. The renderer plays back the sim's event stream.
- The player's only live input is **Ultimates** (click a portrait or press keys 1–5), plus **Auto**, **Speed (1×/2×/3×)** and **Pause**.

```
   ALLIES                                ENEMIES
 back   front                         front   back
[ B1 ] [ F1 ]   lane 0 (top)        [ F1 ] [ B1 ]
[ B2 ] [ F2 ]   lane 1 (mid)        [ F2 ] [ B2 ]
[ B3 ] [ F3 ]   lane 2 (bottom)     [ F3 ] [ B3 ]
```

## 2. Stats

| Stat | Key | Meaning | Base default |
|---|---|---|---|
| Health | `hp` | Max HP | by role |
| Attack | `atk` | Damage and healing scaler | by role |
| Defence | `def` | Damage mitigation | by role |
| Speed | `spd` | Action gauge fill rate | by role |
| Crit Rate | `crit` | Chance to crit (%) | 10% |
| Crit Damage | `cdmg` | Crit multiplier (%) | 150% |
| Effect Accuracy | `eff` | Increases debuff landing chance (%) | 0% |
| Effect Resistance | `res` | Reduces debuff landing chance (%) | 0% |
| Healing Bonus | `heal` | Outgoing heal modifier (%) | 0% |
| Ink Gain | `inkGain` | Ultimate energy gain modifier (%) | 0% |

### 2.1 Base stats by Role (Level 1, 1★, rarity Tale)

| Role | HP | ATK | DEF | SPD | Range |
|---|---|---|---|---|---|
| Vanguard | 900 | 60 | 70 | 92 | Melee |
| Striker | 620 | 95 | 40 | 105 | Melee or Ranged (per hero) |
| Arcanist | 520 | 105 | 32 | 98 | Ranged |
| Warden | 680 | 75 | 50 | 102 | Ranged |
| Support | 600 | 70 | 45 | 100 | Ranged |

A hero's per-hero **stat profile** (in `hero_kits.md`) applies ±10% tweaks per stat on top of role base.

### 2.2 Stat scaling
```
stat(L, stars, rarity) = base × profile × (1 + 0.08 × (L − 1)) × starMult[stars] × rarityMult[rarity]
                         + relics + talents + bond
```
- `rarityMult`: Tale 1.00 · Epic 1.12 · Legend 1.25
- `starMult`: 1★ 1.00 · 2★ 1.10 · 3★ 1.22 · 4★ 1.36 · 5★ 1.52 · 6★ 1.70
- SPD, crit, cdmg, eff and res do **not** scale with level/stars; they come from base, relics, talents and buffs.

## 3. Time, Gauges & Actions

- **Tick:** `dt = 1/30 s`. All timers are in ticks internally and in seconds in data.
- **Action Gauge (AG):** 0 → 100. Each tick, `AG += spd × dt`, so SPD 100 gives ~1 action/s.
- When `AG ≥ 100` and the unit is not **locked** (stunned, mid-action): the unit **acts** and `AG −= 100`.
- **Action choice:** if the Skill is off cooldown and has a valid target → Skill; else → Basic.
- **Action lock:** each action has `castTime` (default Basic 0.5 s, Skill 0.8 s). AG does not fill while locked. The effect resolves at `hitFrame` (data, default 60% of castTime), so damage lands with the animation.
- **Skill cooldowns** are in seconds and start at `initialCooldown` (default 50% of cooldown).
- **Battle start:** each unit starts with `AG = random(0, 30)` from the seeded RNG, plus any SPD-lead bonuses.

## 4. Ink & Ultimates

- Each hero has **Ink** 0 → 100.
- Gains: Basic +15 · Skill +10 · Taking damage `+ 40 × (damage / maxHP)` · Kill +10 · Passive +2/s. All are multiplied by `(1 + inkGain)`.
- At 100 the portrait glows; the player may click to cast. The Ultimate is **queued** and fires at the next tick, interrupting nothing but **bypassing the action gauge** (the unit's AG is unaffected).
- **Ult cut-in:** time freezes for 0.6 s (sim-paused, render-only) for a portrait flash, unless "Reduce cut-ins" is on. Multiple ults queued in the same tick cast in portrait order.
- **Can't cast while** stunned, silenced (silence blocks Skill and Ult) or dead.
- **Auto mode** heuristics (per hero, data-tagged `ultAI`):
  - `asap`: cast when ready.
  - `heal`: cast when any ally < 60% HP or 2+ allies < 80%.
  - `burst`: cast when ≥ 2 enemies are alive or a boss is present; hold up to 3 s to sync with another `burst` ult.
  - `defensive`: cast when the hero or the frontmost ally < 50% HP.
  - `control`: cast when the enemy with the highest ATK is not already controlled.
- **Enemy ultimates:** enemies with Ink use the same system on AI rules. Bosses **telegraph**: a 1.5 s warning banner and an ink-circle on the targeted cells.

## 5. Targeting

### 5.1 Default targeting
| Attacker range | Rule |
|---|---|
| **Melee** | Front row first: same lane → adjacent lane (lower index first) → far lane. If the front row is empty, the back row by the same order. |
| **Ranged** | Same lane: front, then back → adjacent lanes → any. (Ranged can reach the back row only when the lane's front is empty, unless the skill says otherwise.) |

### 5.2 Target selectors (data keys for skills)
`self`, `frontFirst`, `laneFirst`, `lowestHpPct`, `highestHpPct`, `highestAtk`, `random`, `backRow`, `frontRow`, `row(target)`, `lane(target)`, `adjacent(target)` (target plus orthogonal neighbours), `allEnemies`, `allAllies`, `allyLowestHpPct`, `allyHighestAtk`, `allyRow`, `allyLane`.

### 5.3 Taunt
A **Taunted** unit's single-target selections are forced onto the taunter. AoE is unaffected. If several taunters exist, the most recent applies.

## 6. Damage & Healing

### 6.1 Damage formula
```
raw        = attacker.atk × skill.multiplier            (+ flat terms if the skill defines them)
mitigation = K / (K + target.def × (1 − pen))           where K = 300 + 10 × attacker.level
elem       = 1.30 if advantage, 0.80 if disadvantage, else 1.00
crit       = rng < attacker.crit (+ elemCritBonus) ? attacker.cdmg : 1.00
variance   = rng uniform 0.95..1.05
mods       = (1 + Σ damageDealtUp − Σ damageDealtDown) × (1 + Σ damageTakenUp − Σ damageTakenDown)
final      = max(1, floor(raw × mitigation × elem × crit × variance × mods))
```
- `elemCritBonus` = +10% crit rate when attacking with advantage.
- `mods` components are each clamped to the range [0.2, 3.0].
- **Shields** absorb damage before HP. Multiple shields: newest first.
- **True damage** (rare, data flag `true`) skips mitigation and elem.

### 6.2 Healing
```
heal = source.atk × skill.multiplier × (1 + source.heal) × (1 + target.healTakenMod)
```
Overheal is wasted, unless converted by a skill. **Blank** status prevents healing.

### 6.3 Damage over time
DoT ticks once per second, using a snapshot of the source's stats at application. DoTs don't crit unless a skill says so.

## 7. Elements (Inks)

**Cycle (→ beats):** `Flame → Wild → Stone → Storm → Tide → Flame`

| Attacker | Strong vs | Weak vs |
|---|---|---|
| Flame | Wild | Tide |
| Wild | Stone | Flame |
| Stone | Storm | Wild |
| Storm | Tide | Stone |
| Tide | Flame | Storm |

Advantage: ×1.30 damage, +10% crit rate, +15% effect accuracy. Disadvantage: ×0.80 damage. Elemental icons must use both shape and colour (see `art_direction_spec.md` §2).

**Elemental Accord:** fielding 3+ heroes of the same Ink gives +8% ATK to those heroes; 5 of the same Ink gives +15%.

## 8. Status Effects

Debuffs land if `rng < baseChance × (1 + eff − res)`, clamped to the range [15%, 100%]. Buffs always land. Effects of the same type do **not** stack unless `stacks` is listed; reapplication refreshes duration and keeps the stronger value.

| Effect | Type | Description | Stacks |
|---|---|---|---|
| ATK Up / Down | Buff/Debuff | ±X% ATK | No |
| DEF Up / Down | Buff/Debuff | ±X% DEF | No |
| SPD Up / Down | Buff/Debuff | ±X% SPD | No |
| Crit Up | Buff | +X% crit rate | No |
| Shield | Buff | Absorbs X damage | Separate instances |
| Regen | Buff | Heals X per second | No |
| Inspired | Buff | +X% Ink gain | No |
| Ward | Buff | Blocks the next debuff | Up to 2 |
| Taunt | Buff (self) | Forces enemy single-target selection | No |
| Burn | DoT | Flame damage per second | Up to 3 |
| Bleed | DoT | Physical damage per second, +50% if target moves (displaced) | Up to 3 |
| Poison (Bramble) | DoT | % max HP per second (cap vs bosses: 3× ATK of source) | Up to 5 |
| Stun | Control | Cannot act; AG frozen | No |
| Freeze (Glass) | Control | Stun; the next hit taken deals +30% and breaks it | No |
| Silence | Control | Cannot use Skill or Ult | No |
| Slow | Debuff | −X% AG fill | No |
| Smudged | Debuff | −X% crit rate and 20% chance for single-target attacks to target randomly | No |
| Marked | Debuff | Takes +X% damage | No |
| Blank | Debuff | Cannot be healed or shielded (Pale enemies) | No |
| Displace | Instant | Pull/push between rows (if the cell is free) | — |
| Cleanse | Instant | Remove N debuffs | — |
| Dispel | Instant | Remove N buffs from an enemy | — |

**Boss control resistance:** bosses take 50% duration from Stun, Freeze and Silence, and gain **Control Immunity** for 4 s after any control ends.

## 9. Synergies

### 9.1 Volume Resonance
Counted by **distinct heroes** of that Volume in the active team.

| Volume | 2 | 3 | 4 |
|---|---|---|---|
| **Aurelian Chronicle** | +10% DEF (team) | +15% DEF; shields +15% | +20% DEF; the first time an ally drops below 30% HP, the frontmost Aurelian gains Taunt and a 20% maxHP shield for 3 s |
| **Wildsong Ballads** | Team Regen 0.5% maxHP/s | +10% eff (team) | Debuffs applied by Wildsong heroes last +1 s |
| **Tidebound Sagas** | +8% HP (team) | +10% Ink gain (team) | When a Tidebound hero casts an Ult, all allies heal 5% maxHP |
| **Ember Canticles** | +8% ATK (team) | +12% crit dmg | Every 3rd Ember skill deals +30% damage |
| **Hollow Fables** | +10% res (team) | +10% SPD (team) | When an ally falls, enemies are Smudged (20%, 4 s) |

### 9.2 Duets
When both heroes of a Duet (`character_bible.md` §4) are fielded: both gain **+5% ATK and +5% HP**, and Duet barks activate. Each pair also has one specific perk:

| Duet | Perk |
|---|---|
| Knight and Footnote | Pip's skill also grants Bastian Crit Up 15% (4 s) |
| Shield and Bell | Lysande's heals on Corvina also grant a 5% shield |
| The Crew Remembered | Hrolf's anthem grants Maren +10 Ink |
| What the Sea Keeps | Ondine's Ult Slow duration +1 s on targets Maren hits |
| Bridge and Dew | Fennick heals Mossbelly for +20% |
| Witches of the Wood | Thessaly's Bramble and Hasp's Burn on the same target: +15% damage taken |
| Storm and Thorn | Rook's skill marks also Root (Slow 30%) |
| Gate and Flame | Ahzar taunt also grants Sahrazad DEF Up 20% |
| Glass and Ink | Freeze on a target makes Sahrazad's next hit on it crit |
| Light the Way | Wick's revive triggers Gloam's Ward on the revived ally |
| Card Sharps | Tamsin's stolen buffs last +2 s |
| Oar and Anchor | Brannoc's Haul target is Marked 15% for Maren |
| Field and Feather | Mourn's crows target what Rook last hit |
| Oath and Glory | When Corvina taunts, Bastian gains ATK Up 10% |

Multiple Duets can be active at once.

## 10. Battle Flow

1. **Prep screen:** formation, enemy preview (Ink and role icons, boss traits), recommended power, Volume/Duet indicators.
2. **Intro** (1.5 s): units slide in; battle-start bark.
3. **Wave loop:** sim runs until all enemies of the wave are dead → 1.0 s wave transition (heroes keep HP, statuses expire, Ink keeps **50%**) → next wave.
4. **End:**
   - **Victory:** all waves cleared.
   - **Defeat:** all heroes down, or the **time limit** expires (default 90 s per wave; bosses 150 s).
5. **Results:** stars, rewards, MVP (most damage, healing or mitigation), and a **Battle Log** button.

### 10.1 Stage stars (3 max)
1. Win. 2. No hero fell. 3. Win within the stage's `parTime` (data, typically 60 s total).

### 10.2 Fallen heroes
A downed hero "returns to the margin" (ink-dissolve animation). They are revived after battle with full HP. No permanent loss, ever.

## 11. Battle Speed, Skip & Sweep

- Speeds 1×, 2× and 3× (3× unlocked after Chapter 1). Pause is always available.
- **Skip (Sweep):** stages cleared with 3 stars can be swept, running the sim headless and granting rewards instantly. Sweep is used for Trials and Retold dailies.
- **Battle Log:** a readable timeline of every action, damage number, buff and death (from the sim event stream). It powers "why did I lose".

## 12. The Endless Index (Tower) rules
- Floors scale enemy level and add **Annotations** (modifiers) every 10 floors, e.g. "Enemies gain 20% SPD", "Healing −30%", "Storm Ink +25%".
- Every 5th floor is a boss floor. No time-limit leniency; no sweeping above the player's highest cleared floor.
- Act 1 cap: 100 floors. Rewards in `gacha_economy_spec.md` §6.

## 13. Power Rating
Shown on prep screens for guidance only (never used in the sim):
```
power = Σ heroes( hp × 0.08 + atk × 1.0 + def × 0.6 + spd × 2 + (crit × cdmg) × 50 + skillLevels × 40 + relicScore )
```
Recommended power for a stage = enemy team power × 0.9.

## 14. Determinism Requirements
- Seeded PRNG (`mulberry32` or `sfc32`) per battle; the seed is stored with the replay.
- The sim must never read wall-clock time, `Math.random`, or render state.
- Same `(seed, team, stage, inputs[])` ⇒ identical event log. Enforced by golden tests (`technical_architecture.md` §8).
- Player Ult inputs are recorded as `(tick, heroSlot)`.
