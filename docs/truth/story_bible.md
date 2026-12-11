# Story Bible — The Unwritten Saga

**CANON.** This document owns the plot. Character details live in `character_bible.md`; world rules in `lore_bible.md`. Scene scripting conventions are in `specs/narrative_systems_spec.md`.

---

## 1. Story Spine

**Theme:** *No one should have to live inside someone else's ending.*
**Counter-themes the story takes seriously:**
- *Endings give meaning* (Perpetua).
- *Some sacrifices are worth it* (Orrin).
- *Some legends are true* (Sahrazad).

**Ilse's arc (all three acts):** a girl who wants to know *how the story ends* → learns that knowing the end is a cage → becomes someone who protects other people's right to an unwritten future.

| Act | Title | Question | Ilse learns |
|---|---|---|---|
| 1 | **The Margin** | Who is erasing the world, and why? | Legends can be wrong. Fate can be broken. Her mentor is the eraser. |
| 2 | **The Palimpsest** | Who wrote the world, and what happens when the pages run out? | She was written to replace the Author. |
| 3 | **The Unwritten** | Who should hold the pen? | No one should hold it alone. |

Each act has 3 chapters. v1.0 ships **Act 1** (Prologue + Chapters 1–3).

---

## 2. Act 1 — "The Margin" (FULL DETAIL)

Stage IDs: `P-1..P-3`, `1-1..1-14`, `2-1..2-14`, `3-1..3-14`. Mid-bosses are at `X-7`, chapter bosses at `X-14`.
Scene tags: **[PRE]** plays before the battle, **[POST]** after victory, **[MAP]** on the chapter map without a battle. **★** marks a dialogue choice. **+Hero** marks a permanent story recruit. **Guest: Hero** marks a hero lent for that stage if not owned.

### PROLOGUE — "The Last Page"

**Setting:** Quillhaven, night of the Lantern Festival → the white → Hollowmere's Waystation Chapel.

| Stage | Title | Beats |
|---|---|---|
| [MAP] P-0 | *The Sealed Stacks* | **Cold open.** Ilse (19) sneaks into the Sealed Stacks with Smudge to read the Transcript of the current volume "for my exam essay" (really: she wants to know how it ends). The final line breaks off: *"And then—"*, followed by blank pages. Orrin catches her. Warm, teasing mentor scene with an undercurrent: he is tired and tender. He gives her a plain leather book, **the Marginalia**, "an early graduation gift", and insists she keep it on her at all times. **Clue:** through the window, the canals are full of lantern boats but **the streets are empty**. "Everyone's at the boats," Orrin says, too quickly. ★ *Ilse's response to the gift* (grateful / suspicious / joke), which sets early Orrin-memory flavour lines. |
| [MAP] P-0b | *The White* | A silence that has a sound. The colour drains from the room; letters peel off book spines like startled moths. Orrin grabs Ilse's wrist: "Don't let them write the ending. Go through the margin." He presses her hand to the Marginalia, which opens like a door. Last image: Orrin standing in the white, *not afraid*. (**Clue**: he isn't surprised.) |
| P-1 | *The Lantern in the Fog* | Ilse wakes on grey moor at the edge of the Pale Shore. Smudge is panicking (comic). A lantern approaches: **Mister Gloam**, tall and polite, face in shadow. He knows her name. (**Clue**.) "I don't fight, Miss Verran. I only light the way. But you have a book." **Blotlings** attack. Tutorial: the Marginalia flips open, and Ilse, panicking, writes the first legend that comes to mind, the hero of her favourite childhood book, **Sir Bastian Fairweather**. He appears mid-boast. +**Bastian**. Tutorial battle 1 (Bastian alone vs 2 Blotlings). |
| P-2 | *Not Important* | A second figure tumbles out of the book, protesting: **Pip Tallow**, Bastian's squire. "I'm in the *footnotes*. You didn't even write my name." Comic beat; then the first hint of theme: Pip is quietly delighted to exist. +**Pip**. Tutorial: formation placement and the first **manual Ultimate** (Bastian's). |
| P-3 | *Waystation* | Gloam leads them to the Waystation Chapel. A **Blot-Hulk** (boss) forms from a spilled ink-cart. Tutorial: elements and Auto. **[POST]** From the chapel bell-tower, Ilse looks back: where Quillhaven stood is a **perfect white hole in the world**. Smudge cries ink. Ilse resolves to find out who did this. Gloam: "The kingdom of Aurel is forgetting its queen's name. Holes like that tend to be… related." He is gone when they turn around; his lantern hangs on the chapel door. Ilse opens the Marginalia and finds the **Scriptorium** inside (hub unlock). **First Recall** (guaranteed Epic+ tutorial pull). |

### CHAPTER 1 — "The Oathbreaker's Lay"

**Setting:** Aurel. **Inciting problem:** no one can remember the Queen's name; oaths sworn to "the Crown" are unravelling; lords squabble for the throne. **Central legend:** Dame Corvina Ashmantle, "the Oathbreaker". **Antagonist presence:** Lord Varrance (claimant), a Concluder emissary (first sight of the Order's white livery), and the Misprinted Corvina.

| Stage | Title | Beats |
|---|---|---|
| 1-1 | *Golden Roads* | Entering Aurel. The fields are golden, but the edges are fraying. Bastian is ecstatic to be "home" and narrates the landscape wrongly. Blotlings and Pale Moths. |
| 1-2 | *The Riddle at Puddlewick* | A mossy troll blocks the bridge with riddles (**Mossbelly**). Bastian wants to fight him; Pip answers the riddle. ★ *Answer the riddle* (correct / funny / ask Mossbelly a riddle back). Every option resolves; affinity differs. Pale creatures attack the bridge; Mossbelly protects travellers. |
| 1-3 | *Keeper of the Bridge* | Mossbelly's legend says he is slain by the clever Prince Corrin. He has been "waiting to be slain for four hundred years. It's very boring." Ilse Recalls him properly into the margin. +**Mossbelly**. |
| 1-4 | *Hearthwick* | A village festival under strain. Children play "Kill the Oathbreaker" and sing the **Lay of Ashmantle**'s curse verse. Bastian recounts the legend (theatrically): Dame Corvina, King Aldric's sworn shield, turned her blade on her king at the Siege of Hearthwick. Ilse notices the village's *own* version of the song has an odd extra verse that nobody can finish. Old **Bettany Thrush**, the village's oldest woman, hums it. |
| 1-5 | *Bells Without a Ringer* | Storm of Blot-rain over the Bell-Abbey. The abbey's bells hang silent. The inscription on the bell-frame is the **Canticle of Saint Lysande**. Ilse uses it as an anchor. |
| 1-6 | *Seven Bells* | **Lysande** Recalled, serene and amused ("Oh, *this* is theologically inconvenient."). She rings the storm away. +**Lysande**. She tells Ilse that Aurel's royal archive in Gildmarch keeps the original Lay of Ashmantle. |
| 1-7 | **MID-BOSS:** *The Gilded Claimant* | Outside Gildmarch, **Lord Galen Varrance** besieges the gate, claiming the throne "since the Crown has no name". At his side is a smiling woman in white: **Sister Amity**, an Epilogue Sister of the Order of the Last Word (first sight of the Order). Boss: **Varrance's Gilded Champion** (armoured knight construct). Sister Amity watches, unbothered, and leaves a wax-sealed card: *"When you're tired of endings that fray, come find a good one."* |
| 1-8 | *The Queen With No Name* | Inside Gildmarch: the Queen (Elowen, though no one can say it, and the text shows her name as a scratched-out blot) is gracious, frightened, and dissolving at the edges. Her courtiers refer to her as "Your… Your Majesty." She asks Ilse to find what was taken. |
| 1-9 | *The Archive* | The royal archive. **Mender Quill-Tamsworth**, a surviving Loremender, is terrified. The original Lay of Ashmantle has **redaction scrapes**: whole stanzas scraped to white. Not damage. Deliberate. **Clue:** in the archive margin, a tiny note in a hand Ilse *almost* recognises: "Forgive me — O." She doesn't catch the initial (it's half-smudged; the player can see it). |
| 1-10 | *Scraped* | Redaction-wraiths (Pale) emerge from the scraped pages. Ilse realises the Redaction targeted **King Aldric's entire reign**, and the Queen's name went with it because names are rooted in history. Someone erased a reign *on purpose*. Why that reign? "Because it's old, and long, and there's a lot of it," Lysande says. "Like a field you'd harvest." (**Clue**: Redaction harvests pages.) |
| 1-11 | *Treason in the Throne Room* | Screams. A knight in ash-grey plate, outline doubled and letters peeling from her armour, cuts through the Royal Guard: **the Misprinted Corvina**, compulsively acting out her ballad's betrayal against the nameless Queen. The party holds her off; she retreats into the fraying city. Corvina's Misprint keeps whispering lines of the curse verse. |
| 1-12 | *What the Village Remembers* | Back to Hearthwick. Ilse asks Bettany to sing the *unfinished* verse. Folk memory survived the Redaction: the village never wrote the verse down, it only sang it. The true verse: King Aldric ordered Hearthwick burned for sheltering rebels; Corvina refused, held the gate *against her own king's army*, and was executed at dawn for it. The royal scribes rewrote the Lay. ★ *How Ilse reacts* (anger at the scribes / pity for Corvina / insight about stories). |
| 1-13 | *The Gate of Hearthwick* | The Misprint comes to Hearthwick to "fulfil the siege". The party defends the village gate at the same spot where the real Corvina stood. |
| 1-14 | **BOSS:** *The Oathbreaker* | With the true verse as anchor, Ilse Recalls the **true Corvina**, who fights beside the party against her own Misprint. (Guest: Corvina for the fight; granted permanently on clear.) **[POST]** The Misprint dissolves into ash-grey letters. The village sings the true Lay; in Gildmarch the Queen suddenly remembers her own name: **Elowen**. (**Clue/theme seed S-10**: retelling restores.) Corvina and Elowen, descendant of the king who executed her, share a quiet, enormous moment. From a tower, a **masked figure in white with a pen-shaped blade** watches. Ilse sees him; he looks at her, and *lowers the blade*. Gone. Corvina: "Whoever scraped my page didn't care about me. They wanted the paper." Gloam (on the road, of course): "There's an index of all things, Miss Verran. It used to be in Quillhaven. It was moved, long ago, to the Lamp-Library of Qasr Lumen. The desert road is gone white. One would have to go by sea." +**Corvina**. |

**Interlude I — "Fireside Fables"** [MAP]: Camp scene. Heroes tell stories. Granny Hasp, Little Wick and Mourn appear *in a shared dream* told by Gloam as Hollow Fables. It introduces the Hollow Fables Volume, and it is funny and eerie. (Cameo; unlocks their Archive entries.) Ilse dreams of Orrin's voice reading her a bedtime story she has never heard before.

### CHAPTER 2 — "Salt in the Ballad"

**Setting:** Brinewold Coast → the Thornwood → the Drowned Lanes. **Goal:** reach Qasr Lumen by sea through the Drowned Lanes, which only one legend ever sailed. **Central legend:** Captain Maren Saltgrave. **Antagonist presence:** the Order of the Last Word in force; **Prelate Perpetua** debuts.

| Stage | Title | Beats |
|---|---|---|
| 2-1 | *Saltmarrow* | A port where sailors are forgetting how to sail: knots untie themselves, charts go blank. Drowned-folk (Tide) wash up. |
| 2-2 | *The Figurehead Graveyard* | Old ships' figureheads in a shore yard. One of a grinning oarsman: **Brannoc the Unsunk**, the man who rowed a holed ship to shore alone. |
| 2-3 | *Unsunk* | Brannoc Recalled; delighted by everything, especially food. +**Brannoc**. He says only one captain ever sailed the Lanes: Maren Saltgrave, and "she didn't come back, which is a sort of sailing, I suppose". |
| 2-4 | *Queen of the Drowned Lanes* | Ilse Recalls **Maren** from the town's tavern song (sung by a skald in the tavern, a Retold she didn't make: **Hrolf Skaldsson**, Recalled by the song itself as the Blanking thins the Codex; an anomaly Ilse files away). Guest: Maren, Hrolf. Maren: swagger, rum, and a hole where her crew's names should be. **Her saga left them out.** She knows how her saga ends: the **Leviathan of the Last Verse** drags her ship down. She agrees to sail anyway, "for the dramatic irony". |
| 2-5 | *The Songline* | To navigate the Lanes, they need the **Songline**, a forest-ballad that is also a sea-chart, kept in the Thornwood. In the forest edge, **Fennick Dew** is Recalled from a dewdrop shrine, tiny and anxious; he will evaporate at noon (in legend). +**Fennick**. |
| 2-6 | *Thornwhistle's Hollow* | Deep wood. The forest's singing trees hum the ballad "Thornwhistle's Hunger". **Thessaly Thornwhistle** steps out, the witch who stole children. Guest: Thessaly. Playful and menacing. She will teach the Songline only if Ilse can say what really happened. ★ *Guess* (she ate them / she hid them / "I don't know, tell me"). The third option gets the warmest response. **Rook Vantasel** (cameo, guest) shoots a Pale Moth off Ilse's shoulder from three hundred yards, blindfolded. |
| 2-7 | **MID-BOSS:** *The Concluded Village* | A forest village, Wrenfold, is perfectly still. Villagers are frozen mid-laugh at a wedding, wax-sheened, smiling forever. Horror beat (PEGI 16: unsettling, not gory). **Prelate Perpetua** debuts: soft-voiced, beautiful, gentle, entirely sincere. "They were happy. Now they always will be. Tell me what you'd give them instead. *Fraying?*" ★ *Respond* (argue / ask why / stay silent): Perpetua remembers the answer in Act 2. Boss: **the Vigil** (wax-and-text construct) + Concluder Knights. Perpetua leaves after the fight, saying a strange line: "You smell of very old ink, child." (**Clue** S-04/S-07.) |
| 2-8 | *Children of the Wood* | Thessaly's truth: Lord Mallory planned to sell a plague-village's children; she whistled them into the wood and raised them; the Wildsong folk are their descendants. She let the ballad stand because fear kept hunters out. Lesson for Ilse: some lies are protective, which complicates her anger at the Aurelian scribes. Thessaly teaches the Songline. |
| 2-9 | *Launch* | Back to Saltmarrow. Concluder Knights try to seize the ship (the *Gull's Defiance II*, a fishing cog with ambitions). Battle on the docks; they launch. |
| 2-10 | *The Ninth Wave* | In the Lanes the water is ink-dark; drifting wrecks are made of *words*. A drowned girl rises from the ninth wave: **Ondine Ninth-Wave**, Recalled by the sea itself (another anomaly; Ilse is unsettled). +**Ondine**. She can hear the sea's memory: everything that drowned here is still *remembered* by the water. |
| 2-11 | *The Unnamed Crew* | Night on deck. Maren talks about her crew without names. Hrolf (guest) admits he was her ship's skald and sang the saga, but the sea took the names out of the song. Ondine listens to the water and begins to hear them. |
| 2-12 | *Wreckwater* | Fight through wrecks of sunken text. The Leviathan's influence grows; the sea starts quoting Maren's saga aloud. Maren falters. ★ *Encourage Maren* (duty / defiance / "We'll write a better verse"). |
| 2-13 | *The Last Verse Approaches* | The water rises in the shape of words: *"…and the Leviathan of the Last Verse took the Gull's Defiance and all her crew, and Saltgrave was not seen again."* The party holds the line as the sea tries to pull Maren back into the text. |
| 2-14 | **BOSS:** *The Leviathan of the Last Verse* | Great sea-beast made of ink and the final stanza. During the fight the stanza is printed across the screen and **struck through** as Maren survives her death-line. (Guest: Maren.) **[POST]** **Maren lives.** In the margin, fate can be broken: the thesis of the game, stated by Ilse in her own words. Ondine and Hrolf give Maren her crew's names back, one by one: *Jory, Wenna, Big Cal, Little Cal, Teague, Morrow…* Maren weeps for the first time in three hundred years. Gulls. Shore of the Sunscour in sight. Gloam is sitting on a dune, waiting. "The Lamp is lit in Qasr Lumen. Someone else is reading the index, Miss Verran." |

**Interlude II — "Shore Leave"** [MAP]: Comedy decompression on the beach. Brannoc cooks, Bastian tells the Goose story wrong again, Pip corrects him, Granny Hasp (dream cameo) cheats at cards. Ilse writes a letter to Orrin she can't send. (Player sees it; it lands hard at 3-13.)

### CHAPTER 3 — "The Burning Index"

**Setting:** The Sunscour → Qasr Lumen. **Goal:** read the Concordance. **Central legend:** Sahrazad Vey, the scholar who burned the library. **Antagonist:** the Redactor.

| Stage | Title | Beats |
|---|---|---|
| 3-1 | *White Dunes* | Parts of the desert have gone white; glass scorpions and Pale things. Heat-haze shimmer over blankness. |
| 3-2 | *The Glass Field* | A field of glass statues. **Kasimir Glassbinder** (guest) is Recalled from a mirror-shard inscription along with his trapped reflection **Rimisak**; they bicker constantly (comic). |
| 3-3 | *The Lion Gate* | **Ahzar the Sun-Hound** (guest) guards Qasr Lumen's gate. In legend he failed only once, the night of the Burning. He tests the party. |
| 3-4 | *Qasr Lumen* | City of scholars in panic. The great Lamp flickers. The scholars reveal the Concordance is here, but its final leaf was burned centuries ago. Ilse Recalls **Sahrazad Vey** from the Canticle of the Burning engraved on the Lamp's base. (Guest: Sahrazad.) Ilse expects another misunderstood legend. Sahrazad: "Misunderstood? No, child. I did it." **Inversion**: this legend is *true*. She burned the leaf that held the page count, to spare the world despair; the fire spread; people died. She makes no excuses. Ahzar, who let her in that night, cannot look at her. |
| 3-5 | *The Thief of Shadows* | The Concordance has been *stolen*, by a Retold street-thief from a fable. |
| 3-6 | *Quickcoin* | Chase across rooftops. **Tamsin Quickcoin** stole it to sell, then read the first page and got scared. Recalled properly by Ilse. +**Tamsin**. She returns it (minus a gold clasp). |
| 3-7 | **MID-BOSS:** *The Lamp-Wyrm* | The fire-spirit bound in the Lamp goes mad as the Lamp's text unravels. Sahrazad, who bargained with it once, faces it. Boss: **the Lamp-Wyrm**. |
| 3-8 | *Reading the Index* | Ilse reads the Concordance: an index of every page of the Codex. It is enormous, beautiful and terrifying. Entries for Quillhaven are marked **[REDACTED]**. So are Aldric's reign and Perpetua's romance *The Rose of Everafter* (**Clue** S-08; the player may notice, Ilse doesn't remark). |
| 3-9 | *The Candle Crypt* | Below the library: a crypt where candles light themselves. **Little Wick** is Recalled, a ghost child who lights candles so no one dies in the dark. +**Little Wick**. He helps Ilse with the burned leaf: its ashes are kept in the crypt. |
| 3-10 | *Ash-Reading* | Ilse reads the **ashes** of the burned leaf. Sahrazad: "That is not possible." (**Clue** S-07.) The leaf reassembles in Ilse's mind: a ledger. Pages bound: a number. Pages used: nearly the same number. |
| 3-11 | *The Redactor* | The masked Redactor attacks the Lamp-Library to scrape the Concordance. Pale waves; shelves going white in real time. Battle through erasure. |
| 3-12 | *The Count* | Mid-chaos, Ilse finishes the count: the Codex is out of pages. At this rate, **41 days** remain. And the count *keeps going up*, a day here, three days there, exactly when Redactions happen. The Redactor isn't destroying the world. He is **buying it time**. |
| 3-13 | *Unmasked* | On the Lamp's gallery: the Redactor removes his mask. **Orrin Vael**. Alive. Tired. Not sorry, and very sorry. Key dialogue: Ilse: "You burned Quillhaven." Orrin: "I *unwrote* it. I sent everyone I could out onto the boats first." (S-03.) "Quillhaven bought the world three years, Ilse. Aldric's reign bought eleven months. I can't choose for you what matters more. I chose for me." He asks her to stop following him, to stay safe in the margin. ★ **Key choice (flavour):** *Ilse's answer* (rage / plead / "Then let me help you find another way"). It doesn't change the plot, but it changes Orrin's Act 2 opening lines and Ilse's journal. The Interlude II letter is visible in her hand. |
| 3-14 | **BOSS:** *The Redactor* | Two phases. **P1:** Orrin fights with the pen-blade and Pale constructs. **P2: "Redaction"**: the arena is erased column by column; survive the timer (scripted win condition; see `specs/enemies_spec.md`). **[POST]** Orrin withdraws, sparing her again, and leaves one line: "That book was never mine, Ilse. Ask it who wrote it." (S-05.) The party regroups in the ruined library. Sahrazad, of all people, comforts Ilse. Gloam sits with her and says nothing; that is a kindness. That night, Smudge wakes, eyes glowing a colour he never has, and says in a woman's voice not his own: ***"And she picked up the pen."*** Smudge doesn't remember saying it. **END OF ACT 1.** **Stinger:** a white wax cathedral. Perpetua, at prayer, opens her eyes. "She has the ink. Bring me the girl." |

### Act 1 Recruit Summary
- **Story recruits (10):** Bastian (P-1), Pip (P-2), Mossbelly (1-3), Lysande (1-6), Corvina (1-14), Brannoc (2-3), Fennick (2-5), Ondine (2-10), Tamsin (3-6), Little Wick (3-9).
- **Story guests (gacha heroes appearing in the story):** Maren, Hrolf, Thessaly, Rook (Ch2); Kasimir, Ahzar, Sahrazad (Ch3).
- **Story NPC appearances of gacha heroes:** Gloam (throughout), Granny Hasp and Mourn (interludes).

---

## 3. Act 2 — "The Palimpsest" (OUTLINE)

**Ch. 4 — "Margins of Error":** Ilse asks the Marginalia who wrote it. Its earliest pages open: someone else's handwriting, doodles, abandoned characters (Act 2 hero pool). Gloam leads the company into **the Hollow**, heartland of the oldest fables, to find who could have made such a book. They learn the Author's name, **Celandine Marrow** (S-06), and of a place at the end of the last page: **the Desk**. Hollow Fables heroes take centre stage. The Order kidnaps Queen Elowen to force Aurel to "conclude gracefully".

**Ch. 5 — "The Cathedral of the Good End":** Infiltration of the Order's white wax cathedral. The Order has found the **Final Quill**, but it is dry; it needs the Author's ink. Perpetua takes **Smudge** (S-04 revealed when the Quill drinks a drop of him and *writes*). The party is split. Perpetua's rehearsal Conclusion freezes Saltmarrow.

**Ch. 6 — "Palimpsest":** Ilse must ally with Orrin to get Smudge back. Uneasy, funny, painful road-trip chapter. Orrin finally explains: Ilse was found on the Athenaeum steps with ink-stained fingertips that would not wash. He read the sealed Transcript and found her *birth written in a hand that wasn't the Self-Writing Quill's*. **Ilse was written by the Author** (S-07). He redacted to buy her time to grow up. Climax: Perpetua writes "The End" across the Brinewold coast. Orrin redacts the sentence by **redacting himself**, the only page big enough at hand. "There. Now there's room for you." He is gone, and only the ink-touched remember him. Smudge rescued, dim and quiet.

## 4. Act 3 — "The Unwritten" (OUTLINE)

**Ch. 7 — "Lantern Home":** Grief chapter. Gloam reveals he is **Tobin**, the first character, the brother the world was written for (S-09). He has been waiting a thousand years to lead someone to his sister's desk. The company walks into the white with only his lantern.

**Ch. 8 — "The Good End":** Perpetua's final crusade. Her truth (S-08): she was the heroine of *The Rose of Everafter*, a romance whose happy ending Orrin Redacted in 1202. She remembers *having* her happy ending and losing it, and she wants no one to lose theirs again. She is sympathetic, wrong and heartbroken. The Order Concludes whole regions. The heroes face their written fates in the Blank: Corvina's dawn, Maren's sea, Fennick's noon. Each chooses.

**Ch. 9 — "And She Picked Up the Pen":** The Desk at the End of the World. Celandine's last letter: she stopped writing because a world with one author is a cage, and she wrote Ilse to choose what she could not. Perpetua arrives with the Final Quill and writes **FINIS**, an ending made monster (final boss). Ilse takes the pen. She could write anything: undo every Redaction, bring Orrin back, give everyone a perfect ending. Instead she writes one line: ***"And everyone picked up the pen."*** The Self-Writing Quill shatters into countless pens, one for every living soul. The Blank becomes possibility: new land that people write with their choices. **The future is unwritten, and that is a gift.**

**Epilogue:** Bittersweet. Quillhaven is partly restored by everyone who remembers it (palimpsest traces, S-10). Perpetua, unConcluded, chooses to start a new story. Heroes are free of their fates. Ilse becomes a Loremender: a keeper of stories, not a writer of other people's. In the rebuilt Scriptorium, a crowd of people who knew Orrin retell him, and a Retold Orrin, imperfect and made of their memories, steps out of the margin. "You're late for your exam," he says. The final image: a fresh ink blot beside Smudge, blinking.

**Post-game framing (live content):** "**New Pages**": the world now grows as people write. Margin Events and new regions are justified in-fiction as stories the people of Vellumere are writing.

---

## 5. Clue Ledger (Act 1 foreshadowing)

| # | Clue | Where | Pays off |
|---|---|---|---|
| C-01 | Quillhaven's streets empty on festival night; "Everyone's at the boats" | P-0 | 3-13 (S-03) |
| C-02 | Orrin's urgent gift of the Marginalia; he isn't surprised by the white | P-0, P-0b | 3-13, Act 2 |
| C-03 | Gloam knows Ilse's name | P-1 | Act 3 (S-09) |
| C-04 | Ilse Recalls with no anchor text (impossible) | P-1, every gacha pull | Act 2 (S-07) |
| C-05 | "Forgive me — O." in the archive margin | 1-9 | 3-13 |
| C-06 | Redaction "harvests" long reigns, like a field | 1-10 | 3-12 |
| C-07 | The Redactor lowers his blade on seeing Ilse | 1-14, 3-14 | 3-13 |
| C-08 | Folk memory restores the Queen's name | 1-14 | Act 3 (S-10) |
| C-09 | Retold appear on their own (Hrolf, Ondine) as the Codex thins | 2-4, 2-10 | Act 2 (the margin is "leaking") |
| C-10 | Perpetua: "You smell of very old ink" | 2-7 | Act 2 (S-04, S-07) |
| C-11 | *The Rose of Everafter* marked REDACTED in the Concordance | 3-8 | Act 3 (S-08) |
| C-12 | Ilse reads ashes; Sahrazad: "not possible" | 3-10 | Act 2 (S-07) |
| C-13 | "Ask it who wrote it." | 3-14 | Act 2 (S-05) |
| C-14 | Smudge: "And she picked up the pen." in a woman's voice | 3-14 | Act 2 (S-04, S-06, S-07) |
| C-15 | Smudge's ink stains never fade, and a Pale creature recoils from him | Ch.1 & Ch.3 barks | Act 2 (S-04) |

## 6. Bond Stories Index (Act 1)
Each hero has 3 bond episodes in v1.0, unlocked at Bond 2, 4 and 6. Synopses live in `character_bible.md` §3 per hero. Bond episodes are optional, never reveal 🔒 secrets early, and may deepen clues.
