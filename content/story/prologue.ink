// The Unwritten Saga — Prologue: "The Last Page"
// Canon: docs/truth/story_bible.md (Prologue). Conventions: docs/specs/narrative_systems_spec.md §2.
// One knot per scene. Knot-top tags: recap, bg, music, weather, stage. Choice tags go inside the brackets.

VAR orrin_gift_response = ""
VAR pip_first_words = ""
VAR prologue_resolve = ""

=== s_p0 ===
# recap: On the night of the Lantern Festival, Ilse sneaked into Quillhaven's Sealed Stacks to read how the world's current volume ends. The last line broke off — "and then—" — over far fewer blank pages than there should be. Her mentor, High Loremender Orrin, caught her and gave her a plain leather book, the Marginalia, making her promise to keep it with her always.
# bg: quillhaven_stacks
# music: quiet
# weather: dust
Quillhaven, city of a thousand libraries. The night of the Lantern Festival.
Below the Athenaeum, past three locked doors and one very bored lock-ward, lie the Sealed Stacks.
ILSE: Left at the Concordances, right at the Apocrypha… # enter: ilse@C:determined
ILSE: Smudge. Smudge! Stop licking the Apocrypha.
SMUDGE: Smudge is not licking. Smudge is <i>tasting history</i>. # enter: smudge@R:smug
ILSE: History tastes of mould and regret. Ask anyone who's revised for Codex Theory. # expr: smug
ILSE: Here. The Transcript of the current volume. Everything that's happening, written as it happens. # expr: happy # sfx: pageTurn
SMUDGE: Ilse said "for the exam essay." # expr: neutral
SMUDGE: Ilse is going to read the ending. Ilse ALWAYS reads the ending.
ILSE: I am going to read the <b>most recent</b> page, which is a perfectly respectable scholarly— # expr: worried
ILSE: …Fine. Yes. I want to know how it ends. Is that so terrible? # expr: sad
She turned to the last written page. The ink there was still wet. # move: ilse@L # sfx: pageTurn
ILSE: "…and in the Sealed Stacks, the apprentice turned to the last written page, and then—" # expr: surprised # pause: 0.6
ILSE: And then nothing. It stops. It's describing <i>me</i>, and then it stops. # expr: worried
SMUDGE: …!? # expr: surprised # shake: light
ILSE: Of course it stops. That's the present. The Quill hasn't written the next line yet. That's all. That's— # expr: determined
ILSE: Huh. # expr: neutral # sfx: pageTurn
ILSE: I always thought the future would be thicker. # expr: worried
ORRIN: A good scholar reads the whole book, Ilse. Not just the last line. # enter: orrin@R:neutral # exit: smudge
ILSE: Master Orrin! I was— this is— it's for my exam essay! # expr: surprised # shake: light
ORRIN: Naturally. And the lock-ward is asleep because Codex Theory is so very soothing. # expr: smug
ILSE: He was asleep when I got here. Mostly. # expr: worried
ORRIN: Mm. # expr: neutral
He closed the Transcript gently, the way one closes a door on a sleeping child. He looked tired. More tired than a festival night should make anyone.
ORRIN: I have something for you. I meant to wait until your graduation, but I find I am impatient tonight. # sfx: confirm
It was a book. Plain brown leather, no title, no lock. It felt warm, like a hand.
ORRIN: The Marginalia. Keep it on you, Ilse. Always. Promise me that. # expr: determined
* [Thank him. It's beautiful. #tone: warm]
    ~ orrin_gift_response = "grateful"
    ILSE: It's beautiful. Thank you. I'll fill every page, I swear it. # expr: happy
    ORRIN: Leave a little room. The best things arrive in the margins. # expr: happy
* [Ask what it's really for. #tone: sharp]
    ~ orrin_gift_response = "suspicious"
    ILSE: You don't give gifts early. You don't do anything early. What is this really for? # expr: determined
    ORRIN: For keeping, Ilse. Some questions are best answered by waiting. # expr: neutral
    ILSE: That is the least satisfying answer anyone has ever given me. # expr: angry
    ORRIN: Then I've taught you well. Satisfaction makes poor scholars. # expr: smug
* [Joke that it has no ending to spoil. #tone: wry]
    ~ orrin_gift_response = "joke"
    ILSE: A blank book. Finally, one I can't skip to the end of. # expr: laugh
    ORRIN: I had considered that a feature. # expr: happy
- ILSE: …I promise. # expr: neutral
She glanced at the high window. Below, the canals were a river of light: a thousand lantern boats, drifting toward the sea.
ILSE: That's strange. Look at the streets. There's no one down there. Not a soul. # expr: worried
ORRIN: Everyone's at the boats. # expr: neutral
He said it quickly. Ilse would remember, later, how quickly.
ORRIN: Go and watch the lanterns, Ilse. Watch all of them. # expr: happy
-> END

=== s_p0b ===
# recap: A silence fell over Quillhaven and the colour drained out of the world. Orrin grabbed Ilse's wrist: "Don't let them write the ending. Go through the margin." He pressed her hand to the Marginalia, which opened like a door. The last thing she saw was Orrin standing in the white. He did not look afraid.
# bg: quillhaven_stacks
# music: none
# weather: none
# stage: ilse@L:happy orrin@R:happy
It began as a silence. Not the absence of sound — a silence that <i>had</i> a sound, like a held breath the size of a city. # pause: 0.8
ILSE: Master Orrin? Do you hear that? # expr: worried
ORRIN: Yes. # expr: sad
The lantern light in the window went grey. Then the window went grey. Then the grey went white. # bg: the_white # weather: letters # sfx: telegraph
Letters peeled off the spines of the books and rose into the air like startled moths. <pale>Codex. Concordance. Quillhaven.</pale>
ILSE: The books — they're coming <shake>unwritten</shake> — Orrin, what is this?! # expr: surprised # shake: heavy
He caught her wrist. His hand was steady. That was the first wrong thing. # move: orrin@C
ORRIN: Listen to me. Don't let them write the ending. # expr: determined
ORRIN: Go through the margin. # expr: determined
ILSE: The— what margin? I don't understand! # expr: hurt
He pressed her palm flat against the Marginalia. The leather was warm. The pages beneath it were warmer, and then they were not pages at all. # sfx: ult
The book opened like a door. # flash: white # exit: ilse
The last thing she saw was Orrin, standing alone in the white, with the letters rising around him like snow falling upward. # move: orrin@C
He wasn't afraid. # pause: 1.0
Later, that was the part she couldn't stop thinking about. # exit: orrin
-> END

=== s_p1_pre ===
# recap: Ilse woke on a grey moor at the edge of the Pale Shore, where the world thins into blank paper. A tall, polite stranger with a lantern, Mister Gloam, knew her name. When ink-creatures called Blotlings attacked, the Marginalia flipped open and Ilse wrote the first legend she could think of: Sir Bastian Fairweather, hero of her favourite childhood book. He stepped out of the page mid-boast.
# bg: pale_shore
# music: mystery
# weather: fog
# stage: smudge@C:tearful
Grey grass. Grey sky. A grey that went on until it stopped being a colour and started being a blank.
SMUDGE: Smudge is NOT scared. # expr: tearful
SMUDGE: Smudge is <i>strategically damp</i>. # expr: sad
ILSE: Smudge…? Smudge! Oh, thank the First Line. # enter: ilse@L:hurt
ILSE: Where are we? Where's the city? Where's — # expr: worried
She stopped. The Marginalia was still clutched against her chest. Its pages were blank. All of them.
ILSE: Right. Fine. Panicking is a valid scholarly method, but not yet. Not yet. # expr: determined
SMUDGE: Ilse. Light. # expr: surprised # move: smudge@R
A light was coming through the fog. Blue-white, and swinging gently, as if carried by someone in no hurry at all.
GLOAM: Good evening, Miss Verran. Mind the path. It minds you. # enter: gloam@C:neutral # name: The Lantern Man
ILSE: You — how do you know my name? # expr: surprised
GLOAM: One hears things, on the Shore. Most of them are names. # expr: smug
GLOAM: I am called Gloam. Mister Gloam, if you like. Most do not like, but they say it anyway.
ILSE: Mister Gloam. Where is Quillhaven? What happened to the — the white, it was everywhere — # expr: worried
GLOAM: That is a long question, and the night is short. And we are not alone. # expr: worried # sfx: telegraph
The fog shivered. Shapes slopped out of it: round, black, glistening, with too many eyes and no opinions at all. # shake: light
SMUDGE: BLOTS. Bad ink. Smudge does NOT know them. Smudge is <i>completely different</i>. # expr: angry
ILSE: Can you — I don't suppose you fight, Mister Gloam? # expr: worried
GLOAM: I do not fight, Miss Verran. I only light the way. # expr: neutral
GLOAM: But you have a book. # expr: smug
The Marginalia jumped in her hands and flipped open on its own. A pen she did not own was in her fingers. # sfx: pageTurn # flash: gold
ILSE: Write — write what? A legend, a hero, anyone — # expr: surprised
The first name in her head was the one that had always been there. Every bedtime. Every rainy afternoon. The hero of the book she'd read until the spine gave out.
ILSE: <b>Sir Bastian Fairweather.</b> # expr: determined # sfx: ult
BASTIAN: — AND THUS DID I SMITE THE WYRM OF COBBLE HILL, THRICE, UPON ITS — # name: ??? # enter: bastian@R:proud # flash: white
BASTIAN: …Ah. This is not Cobble Hill. # expr: surprised
ILSE: Oh no. Oh, it's really you. You're — you're much shorter in person. # expr: surprised
BASTIAN: Fear not, small scholar! For I am Sir Bastian Fairweather, the Thrice — the Thrice — # expr: proud
BASTIAN: Hm. Usually someone tells me this part. # expr: worried
ILSE: The Thrice-Victorious? # expr: smug
BASTIAN: THRICE-VICTORIOUS! Stand behind me. Those blots look positively unchivalrous! # expr: determined # shake: light
-> END

=== s_p1_post ===
# recap: Bastian won his first fight in the margin and was thoroughly delighted with himself. Ilse was mortified and thrilled in equal measure. Then the Marginalia began to tremble again.
# bg: pale_shore
# music: mystery
# weather: fog
# stage: ilse@L:surprised bastian@R:proud
BASTIAN: Ha! VICTORY! Write it down, P— # expr: laugh
BASTIAN: …Pip? # expr: worried
ILSE: You actually won. You actually — I mean, of course you won. You're Sir Bastian. It says so on the cover. # expr: happy
BASTIAN: It does! In gold leaf! I insisted on the gold leaf. # expr: proud
GLOAM: Well struck, sir knight. The Shore will remember it, for a little while. # enter: gloam@C:neutral
GLOAM: There is a chapel not far from here, Miss Verran. Its lamps are still lit. Lit lamps are rarer than they used to be. # expr: neutral
ILSE: Is that an answer? It sounded almost like an answer. # expr: smug
GLOAM: It sounded almost like one. Mind the path. # expr: smug
The Marginalia gave a small, indignant shudder. Something on the next page was trying very hard to be noticed. # shake: light # sfx: pageTurn
-> END

=== s_p2_pre ===
# recap: A second figure tumbled out of the Marginalia: Pip Tallow, Bastian's squire, who complained that he was only a footnote and Ilse never wrote his name. For all his grumbling, Pip was quietly delighted to exist. Then more Blots came out of the fog.
# bg: pale_shore
# music: mystery
# weather: fog
# stage: ilse@L:worried bastian@R:neutral
The book shuddered again, harder. Ilse held it at arm's length, which helped nobody. # shake: light
ILSE: I didn't write anything else! I swear I didn't — # expr: surprised
PIP: — oof. # name: ??? # enter: pip@C:hurt # flash: white # sfx: pageTurn
A boy in a dented kettle helm sat up in the grass, rubbing his elbow and glaring at everyone with professional thoroughness.
PIP: Right. Nobody help me up. That's fine. That's very on-brand. # expr: angry
BASTIAN: SQUIRE! You're here! Tell them my epithet! # expr: happy
PIP: Thrice-Victorious, sir. # expr: neutral
BASTIAN: THRICE-VICTORIOUS. # expr: proud
ILSE: Wait. You're the squire. From Footnote Fourteen. # expr: surprised
PIP: Oh, good, she's read it. # expr: smug
ILSE: But I didn't write you. I only wrote Sir Bastian. # expr: worried
PIP: I know. I'm in the footnotes. "And his squire, whose name is not important." # expr: angry
PIP: You didn't even write my name. Nobody ever writes my name. I came anyway. Somebody has to carry the shield. # expr: neutral
* [Apologise. Ask his name properly. #tone: warm #affinity: pip+15]
    ~ pip_first_words = "asked"
    ILSE: I'm sorry. That was badly done of me. What is your name? # expr: sad
    PIP: … # expr: surprised # pause: 0.5
    PIP: Pip. Pip Tallow. It's — nobody's asked that before. Huh. # expr: happy
* [Point out that footnotes are where the truth hides. #tone: wry #affinity: pip+10]
    ~ pip_first_words = "footnotes"
    ILSE: For what it's worth, the footnotes are where scholars hide everything true. # expr: smug
    PIP: …Is that so. # expr: smug
    PIP: Pip. Pip Tallow. Write that down somewhere, would you? # expr: happy
* [Say he's clearly very important now. #tone: quiet #affinity: pip+5, bastian+5]
    ~ pip_first_words = "important"
    ILSE: Well, you're here. That seems fairly important to me. # expr: happy
    BASTIAN: Hear, hear! My squire is MOST important! For carrying things! # expr: laugh
    PIP: Thank you, sir. Very moving. It's Pip, by the way. Pip Tallow. # expr: smug
- He stood, and for a moment he just stood: feeling the grass under his boots, the cold air, his own weight. He looked, very briefly, like someone opening a present. # pause: 0.6
SMUDGE: Squire is smiling. # enter: smudge@R:happy # exit: bastian
PIP: I am not. It's the cold. # expr: angry
GLOAM: Forgive the interruption. The fog has brought friends. # enter: bastian@R:determined # exit: smudge # sfx: telegraph
BASTIAN: To arms! Pip, my shield! # expr: determined # shake: light
PIP: Sir, it's <i>my</i> shield. # expr: neutral
-> END

=== s_p2_post ===
# recap: Pip fought beside Bastian and the Blots scattered. Ilse wrote Pip's name properly in the Marginalia, which seemed to matter to him more than he let on. Mister Gloam led them on toward the Waystation Chapel.
# bg: pale_shore
# music: quiet
# weather: fog
# stage: ilse@L:happy pip@C:neutral bastian@R:proud
BASTIAN: Another VICTORY! Pip, tally? # expr: laugh
PIP: Four hundred and twelve, sir. If we're counting hedges. # expr: smug
BASTIAN: We are ALWAYS counting hedges. # expr: proud
Ilse opened the Marginalia. On the second page, in her own handwriting, were the words <i>Sir Bastian Fairweather</i>. Below them, nothing. # sfx: pageTurn
She wrote, carefully: <i>Pip Tallow.</i> Then she underlined it, twice.
PIP: …You didn't have to do that. # expr: surprised
ILSE: I know. # expr: happy
PIP: Two Ps, by the way. Both of them important. # expr: happy
GLOAM: The chapel lies beyond the waystones. It is not far. Very little is far, now. # enter: gloam@R:neutral # exit: bastian
ILSE: That's an alarming thing to say in a reassuring voice. # expr: worried
GLOAM: I find it is the only voice I have. Mind the path. # expr: smug
-> END

=== s_p3_pre ===
# recap: Gloam led the party to the Waystation Chapel in Hollowmere, where an overturned ink-cart heaved itself up into an enormous Blot-Hulk. Pip pointed out that his Wild-ink sling would hurt the Stone-ink creature more than Bastian's sword.
# bg: hollowmere_waystation
# music: mystery
# weather: fog
# stage: ilse@L:worried gloam@C:neutral pip@R:neutral
The Waystation Chapel leaned at the edge of the moor, its windows lit, its tower drawn in a hurry and never quite finished.
GLOAM: Hollowmere. Travellers rest here, between one story and the next. # expr: neutral
ILSE: There's a cart on its side by the door. It's full of… ink? # expr: worried
The spilled ink was moving. Pooling. Rising. Growing an opinion. # shake: heavy # sfx: telegraph
SMUDGE: BIG Blot. VERY big Blot. Smudge is going to hide in Ilse's satchel now. # enter: smudge@C:tearful # exit: gloam
ILSE: That's — Smudge, that's Stone-ink, look at it, it's like wet slate. # expr: surprised
PIP: Stone. Good. Sir, that means your sword's going to bounce. My sling won't. # expr: determined
BASTIAN: Bounce?! My sword has never — well. Once. On the wyrm. # enter: bastian@L:worried # exit: ilse
PIP: The goose, sir. # expr: smug
BASTIAN: THE WYRM, PIP. Wild beats Stone! Everyone knows that! Fire at will! # expr: determined
PIP: Kill the little ones first. If it eats them, it gets bigger. # expr: neutral
-> END

=== s_p3_post ===
# recap: From the chapel bell-tower, Ilse looked back and saw a perfect white hole where Quillhaven had stood. She resolved to find out who had done it. Gloam said Aurel was forgetting its queen's name, and that such holes tend to be related. Then he was gone, leaving his lantern on the chapel door. Inside the Marginalia, Ilse found a hidden place: the Scriptorium.
# bg: waystation_belltower
# music: none
# weather: letters
# stage: ilse@C:neutral
The bell-tower stairs were narrow and creaked like old pages. At the top, the whole of Hollowmere lay below them, grey on grey. # sfx: pageTurn
Ilse looked back the way they had come. Toward home. # pause: 0.8
Where Quillhaven should have been — its towers, its bridges, its lantern canals, the Athenaeum on its hill — there was nothing.
Not ruins. Not smoke. A perfect white hole in the world, as clean as a page no one had ever written on. # flash: white # music: white
ILSE: <pale>Oh.</pale> # expr: hurt # pause: 1.0
SMUDGE: … # enter: smudge@R:tearful
Smudge was crying. His tears were ink. They ran down the stones and faded before they reached the floor. # expr: tearful
ILSE: The canals. The lantern boats. Old Hennet at the bakery. The lock-ward. Master Orrin. # expr: sad
ILSE: Everything I've ever read. Everyone I've ever — # expr: tearful
PIP: Here. # enter: pip@L:sad
Pip held out a handkerchief. It was grubby, folded with great precision, and clearly his only one.
PIP: It's a clean bit. That corner. # expr: sad
ILSE: Thank you. # expr: sad # pause: 0.6
BASTIAN: Small scholar. Whoever did this — # enter: bastian@L:angry # exit: pip
BASTIAN: In my book, it is very clear what happens to villains. Chapter Nine. Quite a long chapter. # expr: determined
* [Promise to find out who did this. #tone: sharp]
    ~ prologue_resolve = "find"
    ILSE: Someone did this. Things don't just go white. Someone did this, and I am going to find out who. # expr: determined
* [Promise to bring it back. #tone: warm]
    ~ prologue_resolve = "restore"
    ILSE: It isn't over. Nothing's over until it's written. I'm going to find a way to bring it back. # expr: determined
* [Say nothing. Hold on to the book. #tone: quiet]
    ~ prologue_resolve = "silent"
    Ilse said nothing. She held the Marginalia against her chest, and it was warm, and she held on. # expr: sad
- GLOAM: The kingdom of Aurel is forgetting its queen's name. # enter: gloam@R:neutral # exit: smudge # music: mystery
ILSE: What? # expr: surprised
GLOAM: The people of Aurel cannot recall it. They call her "Your Majesty" and look at their feet. # expr: worried
GLOAM: Holes like that, Miss Verran, tend to be… related. # expr: neutral
BASTIAN: AUREL? That's MY kingdom! Pip! We're going home! # expr: laugh
PIP: Sir, it's been two hundred years.
BASTIAN: Then they'll be VERY pleased to see us. # expr: proud
ILSE: Mister Gloam, how do you know that? Who are — # expr: determined
When she turned around, the doorway at the top of the stair was empty. # exit: gloam # pause: 0.6
They found his lantern hanging on the chapel door, still lit, blue-white and steady. As if he had meant to come back for it. As if he meant them to keep it.
ILSE: He never answers anything directly, does he. # expr: worried
SMUDGE: Lantern man is <i>suspicious</i>. Smudge approves of his hat. # enter: smudge@R:neutral # exit: bastian
The Marginalia stirred in her arms. Not a shudder this time. A breath. # sfx: pageTurn
She opened it. Past Bastian's name, past Pip's, the pages folded inward into something with depth: a desk, a lamp, shelves going up into warm dark. # flash: gold
ILSE: There's a room. There's a room <i>inside the book</i>. # expr: surprised
SMUDGE: The Scriptorium. # expr: proud
ILSE: How do you know what it's called? # expr: surprised
SMUDGE: … # expr: stare # pause: 0.8
SMUDGE: Smudge is very well read. # expr: smug
ILSE: All right. All right. One page at a time. # expr: determined
ILSE: Let's go and find out how this ends. # expr: happy
-> END
