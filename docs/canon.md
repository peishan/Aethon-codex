## Where the story comes from
All 106 chapters in `content/aethon/` are transcribed from the Aethon comic pages (Books 1-6, 112 pages),
one chapter per comic page. Panel text, SYSTEM messages, Codex notes, hints and closing quotes are kept; the
narration is written in the comic's own voice. The Daybreak story (138 chapters) lives in the Daybreak repo and is
not in this one.

Game chapter numbers equal the comic file number up to 61. The bonus page `ch61b` is chapter 62, so every later
chapter is one higher than its comic file (comic ch62 = game 63 ... comic ch82g = game 90 ... comic ch98 = game 106).

## Aethon canon (differs from Daybreak)
- Everyone has amnesia and remembers in fragments. San and Joel remember each other.
- Mezstorm has the worst amnesia (and is "he" in the comics). Robin and Jeff appear but remember less.
- No real-life habit tracking. The game is a story RPG with levels, quests, bounties and hunting only.
- Aisy and Aisyah are different people (Aisy does not appear in the comics).

## Books
1. The Aethon Codex (ch 1-11) 2. The Gathering (12-29) 3. The Bonds We Carry (30-52)
4. The Open Doors (53-70) 5. The Names Left Behind (71-90) 6. The First Light (91-106)

## Open items
1. Boss art is missing for 29 bosses (see `node tests/check-project.js`); they show an icon.
2. Some comic text is tiny; lines marked unclear were reconstructed. Compare against your source script if you have one.
3. Chapters 84-90 and 95-100 use real names and personal details from the comics (exes, employer, health). Swap them
   for neutral labels before making the repo public if you want.
4. Party members share one level. Iris and Ash (ch 105) are in the story but not recruitable yet.
5. Boss strength follows `BOSS_EASE` in `src/data/enemies.js`, fitted with `node tools/balance-sim.mjs`: a party of the first
   four joiners (San, Soel, Joel, Aisyah) at the required level wins about 67-92% of boss fights; five levels under it
   mostly loses. Re-run the sim after changing party joins, chapter levels or stats.

## Music

`assets/audio/*.mp3` are re-encoded (80 kbps) copies of the tracks in Legends of Daybreak v2: story = The Forgotten Keep (kaazoom), hunts = Upbeat RPG Battle (vespidaze) and RPG Battle Chiptune (hauntsync), bosses = Battle Music (the_mountain), One Life Left to Live and Battle of the Abyss (psychronic), Battle of the Dragons, Under Siege (dummy_daniel). Check each track's licence on its original page before the repo is shared more widely. `src/audio.js` picks the track by scene and boss (`bossTrack`). The service worker never caches audio.

## Party and boss balance

San, Soel and Joel always fight and take no companion slot; up to four other companions join them (up to seven fighters). `bossFor(entry, partySize)` scales a boss's HP and attack for every fighter beyond four (`PARTY_SCALE`), on top of the per-level `BOSS_EASE` table. Both were fitted with `tools/balance-sim.mjs` (about 70-90% auto-battle wins at the required level up to level 35). Known limit: from level 35 on, the simulated seven-fighter party wins about as often a few levels under as at level, so the level gate matters little in the late game; `tests/balance.test.js` only checks the early and mid game for that reason.

## Book 7: The Door That Opens on Purpose (chapters 107-119)

The comic stops at chapter 106, so Book 7 is written directly from the last story beats of Legends of Daybreak (the door that is not yet a door, the seam, the Bunnies' mark, the undecided world, Varel's language, Mezstorm's count, Aisy and Aisyah, the door opened on purpose), retold in San's first-person voice with a system-novel twist: forced-answer popups, a Codex that recommends the wrong thing, and a final choice where both answers are valid. Real-life chapters of the Daybreak story (work, money, family habits) were left out on purpose. Bosses: An Unwritten Thing (114), The Draft That Kept Drawing (116). New speakers without portraits: Jorvin, Varel, Aisy, KW Liang (portrait exists). They have no comic page, so their scene art is reused from Daybreak story art (see src/data/scenes.js).

Eliz and Soel can never be reduced below 1 HP in battle (`UNDYING` in `src/engine/battle.js`): they stay up and keep healing, but the fight is lost once everyone else is down. That made every boss easier, so `bossFor` multiplies boss stats by `UNDYING_EASE` (1.3 up to level 30, easing to about 1.1 from level 38), refit with `tools/balance-sim.mjs`.

## Gear and traders

24 story-linked items (weapon, armour, charm) in 8 tiers (`src/data/gear.js`), unlocked by the highest chapter reached and sold by three traders on the Hunt screen: **Codex Supply** (from the start, tiers 1-5), then **Jorvin's Workshop** (weapons and armour) and **Zul's Crossing Cart** (charms) from chapter 76, where both are introduced. Gear is owned as counts and equipped per character on the Party screen (one copy per wearer). Bonuses are modest because bosses are tuned for an ungeared party (`tools/balance-sim.mjs` ignores gear). Chapters 2 and 76 announce the traders with a Codex notice.
