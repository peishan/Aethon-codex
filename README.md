# The Aethon Codex

A browser RPG, *Legends of Daybreak*, told through illustrated chapters, party battles, loot and crafting across five books. It is a static site: no build step and no server code. It installs as a PWA and saves in the browser (`localStorage`, with JSON export/import from the header).

## Running it

```
python3 -m http.server 8080
# open http://localhost:8080/index.html
```

Serve it over http (not `file://`) so the service worker and scripts load.

## Layout

- `index.html`: page shell and UI containers. It loads the game scripts in order.
- `scripts/NN-*.js`: the game, split by area and loaded in numeric order. They are plain scripts sharing one global scope (no bundler), so **load order matters**:
  `01` config and haggling, `02` save system, `03` spellbooks, `04` art manifest (`ART_ASSETS`), `05` story data (`GAME_DATA`: chapters, party, quests), `06` equipment and loot, `07` party roster rules, `08` potions and afflictions, `09` game state and save/load, `10` dice and party helpers, `11` battle engine and AI, `12` game flow and traders, `13` Explore tab and the Unmapped Road, `14` navigation and quests, `15` inventory and crafting, `16` party UI and boot.
- `styles.css`: all styling.
- `assets/comics/book1..book5/`: chapter art. `assets/party/`, `assets/boss/`: portraits and boss art, mapped in `scripts/04-art-assets.js`. `assets/icons/`: PWA icons.
- `sw.js`, `manifest.json`: PWA support.
- `docs/`: planning notes. `archive/`: old single-file builds, kept for reference and not deployed.

## Adding things

- **New script:** add it to `index.html` (at the end of the list, or where its load order needs it) and to `SHELL` in `sw.js`. `tests/check-assets.js` fails if either is missed.
- **Portrait or boss art:** drop the file in `assets/party/` or `assets/boss/` and add the path to `ART_ASSETS` in `scripts/04-art-assets.js`. Missing art falls back to the character's emoji icon.
- **Releasing a code change:** bump `CACHE_VERSION` in `sw.js` so players get the new files. Art does not need a bump.

## Tests and deploys

```
node tests/check-syntax.js     # every script parses
node tests/check-assets.js     # index.html, sw.js and manifest point at real files; warns on missing art
npm i --no-save playwright && node tests/smoke.js   # loads the game, starts a new game, opens every tab
```

- `.github/workflows/ci.yml` runs these on every branch push and pull request.
- `.github/workflows/pages.yml` runs the first two, then publishes `index.html`, `styles.css`, `manifest.json`, `sw.js`, `scripts/` and `assets/` to GitHub Pages on every push to `main`.
