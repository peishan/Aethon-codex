# The Aethon Codex

*Legends of Daybreak*, relived as a text-first **system RPG**: you have a level, a quest log, daily bounties, hunting grounds, a party and bosses, and the story is read as full chapters. No comics are needed; art is optional.

It is a static site with no build step, installable as a PWA, saving in the browser (JSON backup and restore in the Menu). The previous builds are kept, untouched, in `archive/` and are not deployed.

## How the system works
- **Main quests:** each of the 138 chapters is a quest. It needs a minimum level, then you read it. Chapters with a boss end in a fight; winning completes the quest and pays XP and gold. Some chapters recruit a party member.
- **Hunt:** five zones unlock as you level. Fights give XP, gold and supplies; losing costs nothing (you wake at camp, rested).
- **Daily bounties:** three per day (same all day, new tomorrow): clear a zone, win battles, defeat elites, earn gold.
- **Party:** one shared level; up to 4 fight at once. Skills cost MP, items scale with the target, and there is an Auto mode.
- **Status:** shows what to do next (the objective card), XP, gold and a system log.

## Running it
```
python3 -m http.server 8080      # then open http://localhost:8080/
```
Serve over http (not `file://`) so modules, chapters and the service worker load.

## Layout
- `content/story/NNN-title.md`: chapters. `content/index.json`: the quest list (title, required level, boss, who joins).
- `tools/import-journey.mjs`: regenerates both from the Daybreak v2 repo's `chapters-data.js`.
- `src/data/`: characters, skills, items (`characters.js`) and enemies, zones, boss scaling (`enemies.js`).
- `src/engine/`: rules with no DOM: `battle.js`, `progress.js` (levels and XP), `quests.js` (quests, bounties, shop), `rng.js`.
- `src/state.js`: save format. `src/story.js`, `src/content.js`: chapter parsing and loading. `src/ui/` and `src/main.js`: screens.
- `assets/portraits`, `assets/bosses`, `assets/maps`: optional art. A missing image is skipped.
- `docs/canon.md`: what the source leaves open and decisions to make.

## Balance
All enemy and boss strength comes from level formulas in `src/data/enemies.js`. `node tools/balance-sim.mjs` plays every boss and hunting ground with the auto AI and prints win rates; `tests/balance.test.js` guards them.

## Tests and deploys
```
npm test                                   # engine, quest, parser, save and balance tests
node tests/check-project.js                # all 138 chapters parse; index, joins, levels, art and the service-worker list are consistent
npm i --no-save playwright && node tests/playthrough.js   # clicks through chapter 1, a level-gated chapter 2, hunting, bounties, party, reload
```
`ci.yml` runs these on branches and pull requests. `pages.yml` runs the first two, then publishes `index.html`, `styles.css`, `manifest.json`, `sw.js`, `src/`, `content/` and `assets/` on every push to `main`.

When you change code, styles or `index.html`, bump `CACHE_VERSION` in `sw.js`.
