# Source and open canon questions

## Where the story comes from
The 138 chapters in `content/story/` were imported, unedited, from `chapters-data.js` in the
`legends-of-daybreak-v2` repository (`journey2daybreak/`) with `tools/import-journey.mjs`. Re-run the importer
to refresh them. The importer adds the quest data: the level needed for each chapter (chapters 1-8 use the
source's levels, later chapters rise by one level per three chapters), the boss, and who joins the party.

## Things the source leaves open
1. **14 chapters only have a summary** (no scenes): 9, 10 and 127-138. They play as a short summary until written.
2. **"Aisy"** appears once as a speaker; it is probably a typo for Aisyah.
3. **Boss art is missing** for 25 bosses (listed by `node tests/check-project.js`); they show an icon instead.
4. **Level and reward numbers for chapters 9+** are new and tunable (`tools/import-journey.mjs`, `src/engine/quests.js`).
5. **Hunting-ground monsters are generic placeholders** (`src/data/enemies.js`). Zone names and maps come from the Daybreak art; rename the creatures to fit your world.
6. **Party stats** for the eight original members come from the old Aethon build; Ser Aldric and Sister Wren are new, based on the old notes.

## Decisions for you
- Is the game purely in-world, or should daily bounties also include real-life habits (the v2 game tracks chores, meals and focus time)? Bounties are in-game for now.
- Should party members level independently, or share one party level as now?
