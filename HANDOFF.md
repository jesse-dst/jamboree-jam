# Jamboree Jam — handoff to Claude Code on the Mac mini

## What this is
Jamboree Jam is the family Mario Party companion app (5–8 players, Switch Mario Party caps at 4).
It is a static web app (no server, no build step): `index.html` + ES modules + local three.js in `vendor/`.

Each round it picks:
- which 4 players play (fair rotation, the rest are shown as "sitting out")
- the round type: Free-for-all, 1 vs 3 or 2 vs 2
- the exact mini-game from the chosen title (Superstars, Jamboree, Super Mario Party), from real lists in `minigames.js`
Players play it on the Switch, then tap the winner or winning team.

Two play styles: **Farm board game** (3D farm board, dice, coins, stars; a mini-game ends each round) and **Scoreboard only**.

## History
- Built in Perplexity (thread "Mario Party Jamboree Rotating Scoreboard", Nov 23 2026, project Jamboree Jam). The 3D rebuild there was never pushed live; `mariosb.pplx.app` still runs the old 2D scoreboard.
- Dec 19 2026 (Claude chat): pulled the Perplexity source, then added:
  - `minigames.js`: real mini-game lists per title and type (source: Super Mario Wiki), shuffled decks with no repeats until a list is used up
  - the exact mini-game name in the farm mini-game screen (with a "Different mini-game" button) and as a tappable chip in scoreboard mode; changing the title re-picks
  - fonts moved from Fontshare (Chillax/General Sans) to Google Fonts (Fredoka/DM Sans). Outside claude.ai you could switch back if you prefer.
  - removed Perplexity's inline-edit script from `index.html`
- Tested in headless Chrome: scoreboard mode, the farm board, and the farm mini-game screen all work with no errors.

## Files
```
index.html  style.css  app.js  stage.js  minigames.js
farm/core.js  farm/stage.js  farm/ui.js
vendor/three.core.min.js  vendor/three.module.min.js   (three.js r180)
deploy.sh   (Cloudflare Pages deploy)
```

## Task for Claude Code
1. Put this folder at `~/Projects/jamboree-jam`, then `git init` and commit. If the user wants it on GitHub, create a private repo `jesse-dst/jamboree-jam` and push.
2. Give it a working public link **the same way Monster Potion was hosted**. First check how Monster Potion is deployed (look in `~/Projects` and the jesse-dst repos for its deploy setup) and copy that method.
   - If Monster Potion uses Cloudflare Pages: run `./deploy.sh`. It creates/deploys the Pages project `jamboree-jam` and should print `https://jamboree-jam.pages.dev`.
   - If it uses something else (GitHub Pages, Railway static), use that instead.
3. Open the link on a phone in landscape and cast it to the 55" TV. Check: setup screen, start the Farm board game, roll once, and open a mini-game (it shows after every player has had a turn). Then switch to Scoreboard only and confirm the mini-game chip.
4. Tell Joey the final link. Ask before making it public anywhere other than an unlisted link.

## Local test
`python3 -m http.server 8080` in this folder, then open http://localhost:8080. It must be served over http; ES modules don't load from file://.

## Ideas not done yet
- Family-made builder (houses, barns, pens, routes, vehicles), from the original farm board request
- Weighting mini-game picks toward games the family likes, or hiding ones they skip
