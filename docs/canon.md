# Source, canon, and open questions

## Where the story comes from
Chapters 1-8, 11-126 come from `chapters-data.js` in the `legends-of-daybreak-v2` repository
(`journey2daybreak/`), imported unedited with `tools/import-journey.mjs`. Re-running the importer refreshes
them and never touches chapters marked `written: true`.

**Chapters 9, 10 and 127-138 were written for this project** (the source had only a summary or just a title for
them). They carry `written: true`, show a "Draft" label in the reader, and are yours to rewrite. Every fact I
invented in them is listed in `docs/new-canon.md`.

The importer also adds the quest data: required level per chapter (1-8 from the source, then one level per three
chapters), the boss, and who joins the party.

## Characters worth knowing
- **Aisy and Aisyah are different people.** Aisy is an old-office friend who arrives with the department
  (chapters 62 and 106, standing next to Mimi). Chapter 137 plays on the near-identical names.
- **Mezstorm** is "he" in most of the source; chapter 122 says "she", which looks like a slip. New chapters use "he".
- **Soel** is "he" and does not speak in words.

## Other gaps
1. Boss art is missing for 25 bosses (listed by `node tests/check-project.js`); they show an icon.
2. Level and reward numbers for chapters 9 onward are tunable (`tools/import-journey.mjs`, `src/engine/quests.js`).
3. Hunting-ground monsters are generic placeholders (`src/data/enemies.js`).

## Decisions for you
- Should daily bounties also include real-life habits (the v2 game tracks chores, meals, focus time)?
- Should party members level independently instead of sharing one level?
- Which allies (Mimi, KW Liang, Iris, Aisy) should become recruitable?
