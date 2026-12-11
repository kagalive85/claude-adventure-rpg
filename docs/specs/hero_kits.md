# Hero Kits Spec

Combat kits for the 20 Act 1 heroes. Identity (name, rarity, Ink, role, Volume) **must match** `truth/character_bible.md` §3. Rules and formulas are in `combat_spec.md`.

## Conventions
- Multipliers are × ATK unless stated (e.g., `120%` = 1.2 × ATK). `maxHP` means the caster's unless stated.
- Durations are in seconds. Cooldowns (CD) are in seconds.
- **Profile** = per-stat multipliers on role base (`hp/atk/def/spd`).
- **Skill levels:** Basic, Skill and Ult have levels 1–5 (raised via star promotion; see `progression_spec.md` §3). Listed values are **level 1**. Default per-level gain: +8% multiplier per level, unless "(Lv5: …)" is noted.
- Passives unlock at 1★ (all heroes have them from the start); the capstone choice unlocks at Bond 4 + talent tier 5.
- `ultAI` tag: see `combat_spec.md` §4.

---

## Aurelian Chronicle

### Corvina — Dame Corvina Ashmantle (Legend · Stone · Vanguard · Melee)
- **Profile:** hp 1.10 · atk 0.95 · def 1.10 · spd 0.95 · `ultAI: defensive`
- **Basic — Ashen Edge:** 100% to target.
- **Skill — Bar the Gate (CD 9):** Taunt self 3 s; gain a Shield = 15% maxHP.
- **Ult — The Night and the Day:** For 6 s, Corvina takes 40% less damage and **redirects 50%** of damage dealt to back-row allies onto herself. Ends with a shield-bash: 220% to all front-row enemies, Stun 1 s (60%).
- **Passive — Oath to the Many:** +15% DEF for each ally below 50% HP (max +45%).
- **Capstone Fated — The Wall at Hearthwick:** Ult duration +3 s; while active, Corvina cannot drop below 1 HP.
- **Capstone Unwritten — Sworn to the Many:** Ult also grants all allies a Shield = 10% of *Corvina's* maxHP.

### Bastian — Sir Bastian Fairweather (Epic · Flame · Striker · Melee)
- **Profile:** hp 1.00 · atk 1.05 · def 1.00 · spd 1.00 · `ultAI: burst`
- **Basic — Flamberge Flourish:** 100%; 20% chance to Burn (30%/s, 3 s).
- **Skill — A Most Excellent Deed (CD 8):** 180% to target; gain one **Boast** stack (+6% crit rate, max 5, permanent this battle).
- **Ult — The Wyrm-Slayer's Technique:** Leaping strike: 320% to target + 120% splash to adjacent; Burn (40%/s, 4 s). Consumes all Boast stacks for +15% cdmg each on this hit.
- **Passive — Thrice-Victorious:** After killing an enemy, gain ATK Up 15% (5 s).
- **Fated — As Told by Himself:** Boast max 8; at 5+ stacks, Basic attacks also splash 40%.
- **Unwritten — The Quiet Deed:** When Bastian crits, the lowest-HP% ally gains a Shield = 60% of the damage dealt (CD 3 s).

### Lysande — Lysande of the Seven Bells (Epic · Storm · Support · Ranged)
- **Profile:** hp 1.00 · atk 1.00 · def 1.05 · spd 1.00 · `ultAI: heal`
- **Basic — Bell-Toll:** 90% to target.
- **Skill — Six Bells (CD 10):** Heal the 2 lowest-HP% allies for 150%; Cleanse 1 debuff each.
- **Ult — Storm-Turned:** Heal all allies 180%, grant Ward (1) and Regen (40%/s, 5 s).
- **Passive — Abbess's Vigil:** Heals on targets below 30% HP are +25%.
- **Fated — Storm-Tolled:** Ult also strikes all enemies for 150% (Storm) and Silences the highest-ATK enemy for 2 s.
- **Unwritten — The Seventh Voice:** Ult Cleanses all debuffs and its heal is +30%.

### Pip — Pip Tallow (Tale · Wild · Warden · Ranged)
- **Profile:** hp 0.95 · atk 0.95 · def 1.00 · spd 1.10 · `ultAI: control`
- **Basic — Sling Stone:** 90%.
- **Skill — Caltrops & Cheek (CD 9):** Throw caltrops at the enemy front row: 70% each + Slow 25% (4 s).
- **Ult — Not Important?!:** Net the highest-ATK enemy: Stun 2.5 s; it takes Marked +20% (5 s).
- **Passive — Footnote:** While Pip is alive, the ally with the highest ATK gains +8% crit rate.
- **Fated — Ever the Squire:** Passive bonus doubles and also grants that ally +10% SPD.
- **Unwritten — Main Character:** Ult also grants Pip ATK Up 40% and SPD Up 30% for 6 s, and his Basics bounce to 2 targets.

## Wildsong Ballads

### Thessaly — Thessaly Thornwhistle (Legend · Wild · Arcanist · Ranged)
- **Profile:** hp 0.95 · atk 1.10 · def 0.95 · spd 1.00 · `ultAI: burst`
- **Basic — Thorn Whistle:** 100% + Bramble (1.5% maxHP/s, 4 s, stacks 5).
- **Skill — Briar Ballad (CD 10):** 140% to target's lane (front and back), apply 2 Bramble stacks each.
- **Ult — Thornwhistle's Hunger:** 260% to all enemies; each enemy with Bramble takes +10% per stack. Thessaly heals for 20% of damage dealt.
- **Passive — Little Lamp:** Thessaly's debuffs gain +15% eff.
- **Fated — Hunger:** Ult lifesteal 40%, and the Ult detonates all Bramble stacks for their remaining damage instantly.
- **Unwritten — Lullaby:** Ult heal is distributed to all allies instead (doubled total), and enemies hit are Slowed 30% (3 s).

### Rook — Rook Vantasel (Epic · Storm · Striker · Ranged)
- **Profile:** hp 0.90 · atk 1.10 · def 0.90 · spd 1.05 · `ultAI: burst`
- **Basic — Wind-Read Shot:** 100%; ignores Smudged.
- **Skill — Crow's Mark (CD 8):** 160% to the lowest-HP% enemy (any row); Marked +15% (5 s).
- **Ult — Who Shot the Storm:** 3 lightning arrows: each 180% to the highest-HP enemy (recalculated each arrow), the last chains 80% to 2 others.
- **Passive — Listen:** +20% crit rate against Marked targets.
- **Fated — Skyfall:** Ult arrows execute targets below 15% HP (non-boss).
- **Unwritten — Weather-Eye:** Each Rook crit reduces Skill CD by 1 s.

### Mossbelly (Tale · Stone · Vanguard · Melee)
- **Profile:** hp 1.15 · atk 0.85 · def 1.05 · spd 0.90 · `ultAI: defensive`
- **Basic — Plank Bonk:** 90%; 15% chance Stun 0.5 s.
- **Skill — Riddle Me This (CD 10):** Taunt all enemies 2.5 s; gain DEF Up 30% (4 s).
- **Ult — The Old Bridge:** Gain a Shield = 30% maxHP; for 5 s reflect 25% of damage taken.
- **Passive — Patient:** Regen 1% maxHP/s while above 50% HP.
- **Fated — Under the Bridge:** Reflect 40% and duration +2 s.
- **Unwritten — Over the Bridge:** Ult shield is also given to the entire back row at 50% strength.

### Fennick — Fennick Dew (Tale · Tide · Support · Ranged)
- **Profile:** hp 0.90 · atk 1.00 · def 0.95 · spd 1.10 · `ultAI: heal`
- **Basic — Dewflick:** 80%; heals the lowest-HP% ally for 40%.
- **Skill — Bedside Manner (CD 7):** Heal the lowest-HP% ally 220%.
- **Ult — Morning Dew:** Heal all allies 150% and grant Regen 30%/s (6 s).
- **Passive — Not On My Watch:** The first time each ally drops below 25% HP, instantly heal them 100% (once per ally per battle).
- **Fated — Single Dewdrop:** Skill heal 400% but CD 12.
- **Unwritten — Morning Mist:** Ult Regen lasts 12 s and also Cleanses 1 debuff per second.

## Tidebound Sagas

### Maren — Captain Maren Saltgrave (Legend · Tide · Striker · Melee)
- **Profile:** hp 1.00 · atk 1.10 · def 0.95 · spd 1.05 · `ultAI: burst`
- **Basic — Cutlass & Powder:** 100% + 40% pistol shot to a random back-row enemy.
- **Skill — Boarding Action (CD 9):** Dash to target: 200%; Bleed (35%/s, 4 s).
- **Ult — Last Verse, Struck Through:** Sweep the front row with three cuts: 150% each, then a pistol volley of 200% to the back row. Gain DEF Up 30% (5 s).
- **Passive — The Sea Always Wins:** +1% ATK per 2% missing HP (max +40%).
- **Fated — Down With the Ship:** Below 30% HP, Maren's Ink gain is doubled and she cannot be Stunned.
- **Unwritten — All Hands:** When Maren kills an enemy, all allies gain ATK Up 10% (4 s, stacks 3).

### Hrolf — Hrolf Skaldsson (Epic · Storm · Support · Ranged)
- **Profile:** hp 1.10 · atk 0.95 · def 1.00 · spd 0.95 · `ultAI: asap`
- **Basic — Harp-Strike:** 90%; grants the attacked target's lane allies +5 Ink.
- **Skill — Verse of Courage (CD 10):** All allies ATK Up 15% (6 s).
- **Ult — Saga of the Unnamed:** All allies gain +25 Ink and Inspired 20% (8 s).
- **Passive — Every Hero Needs a Skald:** Allies' Ultimates heal them for 5% maxHP.
- **Fated — War-Saga:** Skill ATK Up becomes 25% and adds Crit Up 10%.
- **Unwritten — Hearth-Saga:** Skill also grants Regen 25%/s (6 s) and Ward (1).

### Ondine — Ondine Ninth-Wave (Epic · Tide · Arcanist · Ranged)
- **Profile:** hp 0.95 · atk 1.05 · def 0.95 · spd 1.00 · `ultAI: burst`
- **Basic — Undertow:** 100%; 20% chance Slow 20% (3 s).
- **Skill — Riptide (CD 9):** 150% to target row; Displace (pull) the back-row target in that lane to the front if empty.
- **Ult — The Ninth Wave:** 240% to all enemies; Slow 30% (4 s).
- **Passive — The Water Remembers:** Ondine gains +3 Ink whenever any unit is defeated.
- **Fated — Ninth Wave:** Ult damage 300%. Every 9th action Ondine takes releases a free wave: 120% to all enemies.
- **Unwritten — Calm Water:** Ult also Cleanses 1 debuff from all allies and Slow becomes 45%.

### Brannoc — Brannoc the Unsunk (Tale · Stone · Warden · Ranged/Chain)
- **Profile:** hp 1.10 · atk 0.95 · def 1.05 · spd 0.90 · `ultAI: control`
- **Basic — Anchor Toss:** 95%.
- **Skill — Heave-Ho (CD 10):** Hook a back-row enemy: 130% and Displace it to the front row (if a cell is free); Stun 1 s.
- **Ult — Row Together:** Taunt self 3 s, gain a Shield 25% maxHP, and all enemies are Slowed 25% (4 s).
- **Passive — Have You Eaten?:** At battle start, all allies gain a Shield = 5% of Brannoc's maxHP.
- **Fated — Unsinkable:** Once per battle, survive lethal damage at 1 HP and gain a Shield 30% maxHP.
- **Unwritten — Haul Together:** Skill CD −3 s; hooked enemies are Marked 15% (5 s).

## Ember Canticles

### Sahrazad — Sahrazad Vey (Legend · Flame · Arcanist · Ranged)
- **Profile:** hp 0.90 · atk 1.15 · def 0.90 · spd 1.00 · `ultAI: burst`
- **Basic — Script of Cinders:** 110% + Burn (25%/s, 3 s).
- **Skill — Marginal Combustion (CD 9):** 170% to target and adjacent; each Burned target takes +20%.
- **Ult — The Canticle of the Burning:** 300% to all enemies, apply 2 Burn stacks (40%/s, 5 s).
- **Passive — I Did It:** +4% ATK each time an enemy dies (max +20%). Sahrazad is immune to Burn.
- **Fated — The Burning:** Burn stacks cap 5 on her targets; Ult damage +10% per Burn stack on target.
- **Unwritten — The Lamp:** Ult no longer Burns; instead all allies gain ATK Up 20% and crit Up 15% (6 s), and the Ult hits +25% harder.

### Kasimir — Kasimir Glassbinder (Epic · Stone · Warden · Ranged)
- **Profile:** hp 0.95 · atk 1.00 · def 1.00 · spd 1.05 · `ultAI: control`
- **Basic — Glint:** 90%; Smudged 10% (3 s, 25% chance).
- **Skill — Mirror, Mirror (CD 10):** Summon **Rimisak** for 6 s (copy with 50% of Kasimir's stats, uses Basic only).
- **Ult — Glass Prison:** Freeze the 2 highest-ATK enemies for 2.5 s.
- **Passive — Behold, Perfection:** Kasimir and Rimisak gain +10% eff for each Frozen enemy.
- **Fated — Glass Prison:** Freeze duration +1.5 s; Frozen targets shatter for 150% when broken.
- **Unwritten — Two of Us:** Rimisak is permanent (summoned at battle start), and Rimisak casts its own Skill (Smudge all front row).

### Ahzar — Ahzar the Sun-Hound (Epic · Flame · Vanguard · Melee)
- **Profile:** hp 1.10 · atk 1.00 · def 1.05 · spd 0.95 · `ultAI: defensive`
- **Basic — Sun-Spear:** 100%; 15% Burn (25%/s, 3 s).
- **Skill — None Pass (CD 9):** Taunt 3 s; enemies that hit Ahzar while taunting take 50% reflected Flame damage.
- **Ult — Lion Gate:** For 6 s, Ahzar and the ally behind him (same lane) take 35% less damage; Ahzar's Basics hit his whole column.
- **Passive — Thousand-Year Watch:** +20% DEF while in the front row.
- **Fated — Thousand-Year Watch:** Ult duration +3 s, and Ahzar gains Control Immunity during it.
- **Unwritten — Sunrise:** Once per battle, the first ally to fall is revived at 30% HP (Ahzar takes 10% maxHP damage).

### Tamsin — Tamsin Quickcoin (Tale · Wild · Striker · Melee)
- **Profile:** hp 0.90 · atk 1.05 · def 0.90 · spd 1.15 · `ultAI: asap`
- **Basic — Quick Cut:** 2 hits of 55%.
- **Skill — Pickpocket (CD 8):** 150% and steal 1 buff from the target.
- **Ult — The Sultan's Shadow:** Dash through the back row: 160% to each; Dispel 1 buff each; Tamsin gains SPD Up 30% (5 s).
- **Passive — Finders Keepers:** Stolen buffs last 50% longer on Tamsin.
- **Fated — Thief of Shadows:** Pickpocket steals 2 buffs; Ult steals instead of Dispelling.
- **Unwritten — Robin's Share:** Stolen buffs are given to the lowest-HP% ally instead, and Tamsin gains +10 Ink per buff given.

## Hollow Fables

### Gloam — Mister Gloam (Legend · Storm · Warden · Ranged)
- **Profile:** hp 1.00 · atk 1.00 · def 1.00 · spd 1.10 · `ultAI: control`
- **Basic — Will-o'-Wisp:** 100% Storm; 25% chance Smudged (3 s).
- **Skill — Mind the Path (CD 10):** All allies gain Ward (1); the enemy with the highest SPD is Slowed 40% (4 s).
- **Ult — Follow the Lantern:** All enemies are **Lured**: Stun 1.5 s (bosses: Slow 40% instead), then Smudged 4 s. Allies gain SPD Up 20% (4 s).
- **Passive — He Never Lies:** Gloam is immune to Smudged and Silence.
- **Fated — Off the Path:** Ult also makes enemies attack each other for their next action (single-target only, non-boss).
- **Unwritten — Lead Them Home:** Ult also grants all allies a Shield = 120% of Gloam's ATK and Cleanses 1 debuff.

### Hasp — Granny Hasp (Epic · Wild · Arcanist · Ranged)
- **Profile:** hp 1.05 · atk 1.05 · def 0.95 · spd 0.90 · `ultAI: burst`
- **Basic — Ladle Whack (ranged slop):** 100% + Burn (scald, 25%/s, 3 s).
- **Skill — Eat Your Soup (CD 10):** Heal the lowest-HP% ally 150% *or*, if no ally is below 70%, deal 180% to the lowest-HP% enemy.
- **Ult — Into the Pot:** 220% to all enemies + 3 Burn stacks (scald 30%/s, 5 s).
- **Passive — Bah:** Hasp takes 20% less damage from Burns and Bramble.
- **Fated — Into the Pot:** Burn stack cap 5 for Hasp's scald, and the Ult applies 5.
- **Unwritten — Hearty Broth:** Ult deals 160% but heals all allies 120% and grants DEF Up 20% (5 s).

### Wick — Little Wick (Tale · Flame · Support · Ranged)
- **Profile:** hp 0.85 · atk 1.00 · def 0.95 · spd 1.10 · `ultAI: heal`
- **Basic — Candle-Flick:** 85%; grants the lowest-HP% ally Regen 15%/s (3 s).
- **Skill — I'll Stay (CD 11):** Heal the lowest-HP% ally 180% and grant Inspired 25% (6 s).
- **Ult — Window Candles:** All allies heal 140%; for 8 s, the first ally to receive lethal damage survives at 1 HP and is healed 100%.
- **Passive — Not in the Dark:** Allies adjacent to Wick gain +10% res.
- **Fated — Last Light:** Once per battle, when an ally falls, revive them at 40% HP (Wick loses 30% current HP).
- **Unwritten — Hearth-Light:** Basic Regen applies to all allies at 50% strength.

### Mourn — Mourn (Tale · Tide · Vanguard · Melee)
- **Profile:** hp 1.15 · atk 0.85 · def 1.00 · spd 0.95 · `ultAI: defensive`
- **Basic — Pitchfork:** 95%.
- **Skill — Sorrow and Joy (CD 9):** Two crows strike random enemies for 80% each; Mourn gains Taunt 2 s.
- **Ult — Weeping Rain:** Rain over the field for 6 s: enemies Slowed 20%; allies Regen 25%/s; Mourn takes 30% less damage.
- **Passive — Damp of Soul:** When Mourn is hit, 10% chance a crow counters for 60%.
- **Fated — Rain of Tears:** During Ult, 30% of damage allies take is redirected to Mourn.
- **Unwritten — Crow's Mercy:** Crow counter chance 25%; crows also Cleanse an ally when they strike.

---

## Kit Validation Checklist (enforced by content tests)
- Each hero has exactly 1 Basic, 1 Skill, 1 Ult, 1 Passive and 2 Capstones.
- Every effect keyword exists in `combat_spec.md` §8 or is defined as a hero-specific mechanic (Boast, Rimisak, Lure).
- Every hero's `ultAI` tag is valid.
- Identity fields match `character_bible.md` §3.0.
- **Balance target:** at equal investment, no hero's team-DPS contribution exceeds the role median by more than 20% (measured by the sim balance harness, `technical_architecture.md` §8).
