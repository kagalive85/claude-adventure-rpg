# Narrative Systems Spec

How story content is authored, stored, triggered and presented. *What* the story says lives in `truth/`.

---

## 1. Content Types

| Type | Where shown | Length | Authoring |
|---|---|---|---|
| **Story scene** | VN stage (between/around battles, or on the map) | 15–60 lines | ink file per chapter |
| **Bond episode** | VN stage, from the Hearth | 20–35 lines | ink file per hero |
| **Hearth chat** | Hub overlay | 2–4 lines | ink file of knots per hero |
| **Capstone vignette** | Hub overlay | 1–3 lines | hero ink file |
| **Battle bark** | Speech bubble over unit | 1 line | JSON bark tables |
| **Duet bark** | Two bubbles in sequence | 2 lines | JSON |
| **Hub idle bark** | Speech bubble in the Scriptorium | 1 line | JSON |
| **Archive entry** | Archive screen (text page) | 80–250 words | Markdown in `/content/archive/` |
| **Expedition vignette** | Expedition result card | 1 line | JSON |

## 2. Scripting: ink

- Story is written in **ink** (inkle). Files compile to JSON at build time via the inkjs compiler and are run by **inkjs** at runtime (D-25).
- Folder layout:
```
/content/story/
  prologue.ink
  ch1.ink  ch2.ink  ch3.ink
  interludes.ink
/content/bonds/<heroId>.ink
/content/shared/characters.ink     ← CONST declarations and shared functions
```
- **One knot per scene**, named by stage and timing: `=== s_1_14_post ===`, `=== bond_corvina_2 ===`, `=== chat_bastian_03 ===`.

### 2.1 Line format & tags
```ink
=== s_1_14_post ===
# bg: hearthwick_dawn  # music: theme_hope  # weather: none
# stage: corvina@L:neutral  elowen@R:worried
ELOWEN: You held the gate. Against my— against <i>him</i>.
CORVINA: # expr: grave
    I held a gate, Majesty. It's what gates are for.
* [Let them have this moment. #tone: quiet #affinity: corvina+20]
    ILSE: (Quietly) Smudge. Don't say anything.
    SMUDGE: …! # expr: tearful
* [Tell Elowen it wasn't her fault. #tone: warm #affinity: corvina+10, elowen+10]
    ILSE: None of this was yours, Your Majesty.
- CORVINA: # expr: soft
    Hold. …Good.
-> END
```
- `SPEAKER:` prefix = speaker ID (uppercase of the character ID). `ILSE:` and `SMUDGE:` are always valid. `NARRATOR:` or no prefix = narration box.
- **Scene tags** (first lines): `recap` (required: the skip-scene summary), `bg`, `music`, `ambience`, `weather` (`rain|snow|fog|embers|pages|letters|dust|none`), `stage` (initial portrait layout: `id@L|C|R:expression`).
- **Line tags:** `expr` (speaker expression), `enter` / `exit` (`id@pos`), `move`, `shake` (`light|heavy`), `flash` (`white|ink|gold`), `sfx`, `pause` (seconds), `cg` (special composed scene), `strike` (strike-through text effect, used at 2-14), `redact` (text whitens out as it's read), `voice` (Smudge's "other voice" style at 3-14).
- **Choice tags:** `tone` (`warm|sharp|wry|quiet`), `affinity` (`heroId±N` list), `flag` (`set:name`). They go **inside the brackets** (D-47); a tag after `]` belongs to the next line.
- Inline markup: `<i>`, `<b>`, `<shake>`, `<wave>`, `<ink>` (text drips), `<pale>` (text fades). Allowed tags are whitelisted by the parser.

### 2.2 Variables & flags
- Global ink variables persist in the save: `orrin_gift_response`, `p27_perpetua_response`, `orrin_final_answer`, etc.
- Story code may read save data via external functions: `owns(heroId)`, `bond(heroId)`, `guest(heroId)`.
- Flags only change dialogue, affinity and small rewards (D-12). **Never gate the main plot on a choice.**

## 3. Triggers

`/data/stages/*.json` links stages to scenes:
```json
{ "id": "1-14", "preScene": "s_1_14_pre", "postScene": "s_1_14_post",
  "guests": ["corvina"], "grantsHero": "corvina", "unlocks": ["archive"] }
```
- **Pre** scenes play on the first attempt only (rewatchable in the Archive). **Post** scenes play on first victory.
- **Map scenes** (no battle) are standalone nodes on the chapter map.
- The Skip button is always available; a skipped scene shows a 2–3 sentence **recap card** (authored `# recap:` tag on the knot) so players aren't lost.

## 4. VN Stage Presentation

- 16:9 stage: background (procedural scene, `art_direction_spec.md` §5), up to **3 portrait slots** (L/C/R) plus an "off-stage" narrator.
- Portraits are the same chibi rigs rendered at **bust scale** with a higher-detail face layer and expression set (§ art spec 3.3). The speaker is lit; non-speakers are dimmed to 70% and slightly lowered.
- Dialogue box: parchment panel, nameplate in the speaker's Volume colour, typewriter text (speed setting), click/space to advance, **Auto** mode, **Log** (backlog of the last 200 lines), **Skip** (seen-lines only by default; option for all).
- Choice UI: 2–3 ink-written options; hover shows a quill underline. Tone is never shown.

## 5. Affinity Hooks
- Choice `affinity` tags apply immediately; a small floating heart-quill icon shows "+Corvina" (configurable off).
- Affinity totals are summed in progression (`progression_spec.md` §6).

## 6. Hearth Chats
- Each hero has ≥ 8 chat knots in v1.0. Selection: weighted random, never repeat the last 3; some chats are gated by story progress (`# requires: ch2`) or bond (`# bond: 3`).
- Chats may reference another owned hero (`# with: pip`) for cross-character banter.

## 7. Barks

`/data/barks/<heroId>.json`:
```json
{ "battleStart": ["Fear not!", "Pip, my helm!"],
  "skill": ["A most excellent deed!"],
  "ult": ["BEHOLD! The technique that slew the Wyrm of— PIP DON'T."],
  "allyDown": ["Pip? PIP?! …Oh, it's someone else. Still! Avenge!"],
  "kill": ["Thrice! …Four times? I've lost count."],
  "lowHp": ["A strategic… kneel."],
  "victory": ["Write that down, Pip."],
  "defeat": ["We shall call that… a rehearsal."],
  "hubIdle": ["Has anyone seen my good plume?"],
  "duet": { "pip": [["BASTIAN: Squire! My epithet!", "PIP: Thrice-Victorious, sir."]] } }
```
- **Rate limiting:** at most one bark on screen per side; global cooldown 4 s; Ult barks always play. Barks display for 2.2 s.

## 8. Recap, Archive & Replay
- **Archive → Story:** every seen scene, replayable, grouped by chapter. Bond episodes are under each hero.
- **Archive → Lore:** entries unlocked by story progress, bestiary kills, expeditions and Bond 8 "True Pages".
- **Chapter recap:** when resuming after 3+ days away, offer a "Previously…" card for the current chapter.

## 9. Margin Events (time-limited stories)
- **Fiction:** short stories that happen "in the margin": side adventures, comedic or poignant, that never alter the main canon.
- **Structure:** 1 event story (4–6 scenes), 8–12 event stages, an event shop, and optional featured Spotlight synergy.
- **Scheduling:** data file with `start`/`end` in local time; events become permanently replayable in the Archive ("Past Margins") after they end, at reduced rewards (respectful of returning players).
- **Launch sample event:** *"The Great Scriptorium Bake-Off"*: Brannoc and Granny Hasp feud over soup vs pie; Smudge is the judge; Bastian claims he once baked a wyrm. Pure comedy, PEGI 7-safe. It unlocks a cosy decoration and Brannoc/Hasp Torn Pages.

## 10. Content Validation (build-time)
- Every `SPEAKER:` resolves to a known character ID.
- Every `expr` exists in that character's expression set.
- Every `bg` and `music` key exists in the registries.
- Every knot referenced by stage data exists; every knot has a `# recap:` if it is a story scene.
- No 🔒 secret keywords appear in scenes before their reveal stage (keyword list per secret in `/content/secrets.json`, cross-checked against `lore_bible.md` §6).
- Line length ≤ 220 characters (`style_guide.md` §2).
