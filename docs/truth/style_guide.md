# Narrative Style Guide

**CANON** for how the game *sounds*. For how it looks, see `specs/art_direction_spec.md`.

## 1. Tone Compass

**Hopeful high fantasy with honest shadows.** Think of a warm campfire at the edge of a very dark wood.

| Dial | Setting |
|---|---|
| Hope ↔ Despair | 70 / 30. Things are bad; people are good more often than not. |
| Humour ↔ Gravity | 40 / 60 overall. Each scene can swing hard either way, but never mocks a serious moment. |
| Whimsy ↔ Grit | 55 / 45. Talking ink blots and grieving pirates in the same scene. |
| Explicit ↔ Implied | Implied. Horror is quiet; violence is fast and not lingered on. |

**Touchstones (for tone, not content):** *The Princess Bride*'s framing affection for stories, *Discworld*'s warmth and wit, the bittersweetness of *Frieren*, and the "every legend has a truth" spirit of *The Last Unicorn*.

## 2. Writing Rules

1. **Every scene must do two of:** advance plot, reveal character, plant/pay a clue, make the player laugh, make the player ache.
2. **Short lines.** Dialogue boxes hold **≤ 220 characters**; aim for 80–140. Split long speeches across beats with expression changes.
3. **Act 1 scene length:** 15–40 lines (story stages), 25–60 (chapter climaxes), 20–35 (bond episodes). Barks ≤ 70 characters.
4. **Show the legend, then the truth.** Every hero intro first presents their legend as the world tells it, then cracks it open. Never reveal a hero's full truth in their recruit scene; save part for bond episodes.
5. **Ilse is not always right.** She gets things wrong, apologises, and changes her mind. Other characters push back.
6. **No villain monologue dumps.** Orrin and Perpetua speak with restraint. Their best lines are short.
7. **Comedy comes from character, not from winking at the player.** No fourth-wall breaks, with one exception: Smudge can stare at the "camera" for a beat once per chapter.
8. **Mysteries are fair.** Every 🔒 secret must have at least two clues planted before it is revealed (see `story_bible.md` §5).
9. **Choices are expressive, not tests.** No "wrong" choice. Each option should be something a player might genuinely want Ilse to say. Label the tone in the data (`warm`, `sharp`, `wry`, `quiet`) for affinity, not in the UI.
10. **Use the book idioms** (lore_bible §1.1) lightly: about one per scene, never two in a row.

## 3. Character Voice Quick Reference

| Character | Register | Tics | Never |
|---|---|---|---|
| Ilse | Quick, bookish, warm | Talks to Smudge; corrects herself mid-sentence; book metaphors | Cruel; certain about feelings |
| Smudge | Short bursts, third person | "Smudge is…"; punctuation-only lines ("…!?") | Long sentences |
| Orrin | Measured, dry, gentle | Calls her "Ilse" in full, never a nickname, except once (3-13: "little reader") | Raising his voice |
| Gloam | Archaic, courteous | "Miss Verran"; "Mind the path"; never answers directly | Lies; contractions |
| Perpetua | Soft, maternal, sincere | "child"; "kindly"; sentences that end in comfort | Threats; sarcasm |
| Corvina | Clipped, grave | Military brevity; rare deadpan | Self-pity out loud |
| Bastian | Theatrical, boastful | CAPITALISED TITLES; "Fear not!"; asks Pip for his own epithets | Admitting the plague town |
| Pip | Sardonic, practical | "Sir, that's a…"; muttering | Grandiosity |
| Sahrazad | Precise, cutting | Corrects grammar; "Again." | Excuses |
| Granny Hasp | Cranky, salty | "Bah."; threats involving soup | Admitting she cares (until B6) |

## 4. Naming Conventions

- **Aurelian:** Anglo-French chivalric: Corvina, Bastian, Aldric, Elowen, Varrance, Gildmarch, Hearthwick.
- **Wildsong:** English folk, nature compounds: Thornwhistle, Mossbelly, Fennick Dew, Puddlewick.
- **Tidebound:** Norse and Cornish sea-flavour: Hrolf, Maren, Brannoc, Saltmarrow, Jory, Wenna, Teague.
- **Ember:** Persianate and Arabic-*inspired* invented names, used respectfully; no real religious terms: Sahrazad, Ahzar, Qasr Lumen, Sunscour. Avoid caricature (no "exotic" mysticism tropes; scholarship and city life first).
- **Hollow Fables:** Plain-spoken English with an eerie edge: Gloam, Hasp, Wick, Mourn.
- **Order of the Last Word:** Virtue names and endings: Perpetua, Amity, Constance, Vespers, Finis.
- **No real-world IP.** Don't use the names of existing folk-tale characters (no Baba Yaga, no Robin Hood); create originals that *rhyme* with archetypes.

## 5. Content Boundaries (PEGI 16)

**Allowed:** Fantasy violence with brief, non-graphic injury; death of characters (on- and off-screen); grief, guilt, mass loss handled with weight (Quillhaven, the Burning); existential horror (Conclusion, erasure); mild-to-moderate profanity (Granny Hasp, Maren: "damn", "hell", "bastard" sparingly); alcohol use by adults; romantic subtext and confessions between adult characters; morally grey choices by protagonists' allies.

**Not allowed:** Explicit sexual content or nudity; graphic gore or lingering bodily harm; sexualisation of any character, *especially* any character who reads as young (Pip, Little Wick, Ilse's design is non-sexualised); slurs; real-world religions or ethnic caricature; torture played for entertainment; suicide depicted as a method. Ondine's legend is self-sacrifice to calm a storm, framed mythically; never method-detailed.

**Sensitive handling notes:**
- *Ondine:* Her death is a myth of sacrifice. Do not write it as suicide-adjacent despair. She chose to save her village.
- *Little Wick:* A ghost child. His death is never described.
- *Plague backstories* (Pip, Thessaly): historical-feeling, not graphic.
- *Concluded villages:* Uncanny, not body horror. Wax-sheen, frozen smiles, silence.

## 6. Battle Barks

- Trigger types: battle start, Skill, Ultimate, ally down, kill, low HP, victory, defeat, idle (hub).
- 2–4 lines per trigger per hero in v1.0 (Ultimate lines are mandatory and unique).
- **Duet barks:** when paired heroes are both fielded, 30% chance their battle-start line is replaced by a Duet exchange (2 lines).
- Barks must make sense out of context and stay under 70 characters.
- Examples:
  - Bastian (Ult): "BEHOLD! The technique that slew the Wyrm of— PIP DON'T."
  - Pip (ally down): "Sir! …Fine. I'll do it myself."
  - Corvina (victory): "Hold. …Good. Stand down."
  - Gloam (battle start): "Mind the path, everyone."
  - Hasp (kill): "Into the pot with you."
  - Smudge (hub idle): "Smudge requires a biscuit. For morale."

## 7. UI Text Voice

System text speaks gently and in-world without being cute: "Recall" not "Summon"; "Torn Pages" not "Shards". Error messages are plain English, e.g. "Your save could not be loaded. A backup from 10:42 is available." Never let in-world flavour obscure meaning; when in doubt, add the plain term in a tooltip.
