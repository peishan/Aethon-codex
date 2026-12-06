# The Aethon Codex

A text-first story RPG: read full chapters, make choices, fight with a party, grow. No comics; art is optional and never carries the story. It is a static site with no build step, installable as a PWA, saving in the browser (with JSON backup and restore).

This is the reboot. The previous build (Unified v12) is kept, untouched, in `archive/aethon-v12/`; it is not deployed.

## Running it

```
python3 -m http.server 8080      # then open http://localhost:8080/
```

Serve it over http (not `file://`) so modules, chapter files and the service worker load.

## Layout

- `content/`: the story. `content/index.json` lists books and chapters; each chapter is a markdown file (see the format at the top of `src/story.js`). **To add a chapter:** create the `.md` file, add it to `content/index.json`, add it to `SHELL` in `sw.js`, and bump `CACHE_VERSION`. `tests/check-project.js` fails if any of that is missed.
- `src/data/characters.js`: the cast, skills, items and enemies.
- `src/engine/`: pure game rules with no DOM (`battle.js`, `progress.js`, `rng.js`), unit tested.
- `src/story.js`, `src/content.js`: chapter parsing and loading. `src/state.js`: save format and storage. `src/main.js`: all screens.
- `assets/party/`: character portraits (optional). `assets/icons/`: PWA icons. Chapter art goes in `assets/art/` and is set per chapter with `art:`; a missing image is skipped.
- `docs/canon.md`: open story decisions to settle before writing more.

## Chapter format

```
---
id: b1c3
title: Chapter title
quote: Optional epigraph
art: assets/art/b1c3.webp
---
Prose paragraphs, separated by blank lines. *italic* and **bold**.

@choice Label | flag=value | reply=What happens next
@choice Another label | flag=other
@battle static_wisp
@reward xp=60 gold=20 item=tonic
@join soel
@codex A system-voice aside
```

## Tests and deploys

```
npm test                         # unit tests for the battle rules, progression, parser and saves
node tests/check-project.js      # chapters parse, references and the service-worker list match the files
npm i --no-save playwright && node tests/playthrough.js   # clicks through both chapters, the fight, saving and reloading
```

`ci.yml` runs all of these on branch pushes and pull requests. `pages.yml` runs the first two, then publishes `index.html`, `styles.css`, `manifest.json`, `sw.js`, `src/`, `content/` and `assets/` to GitHub Pages on every push to `main`.
