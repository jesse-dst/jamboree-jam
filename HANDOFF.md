# Jamboree Jam

A 3D farm party board game and scoreboard for 5 to 8 players, played on a phone or computer cast to the TV. Static web app: `index.html`, plain JavaScript modules, three.js r180 in `vendor/`. No server, no build step.

Live: https://jesse-dst.github.io/jamboree-jam/ (GitHub Pages, `main` branch, root folder). Pushing to `main` publishes it. The version before the Dec 2026 3D rebuild is the git tag `before-3d-redo`.

## Two ways to play
- **Farm game:** roll around the family's farm for coins and barn stars; a mini-game on the Switch (or Flip 7) ends every round. One winner per mini-game; a coin flip settles ties.
- **Scoreboard:** picks who plays each round and the mini-game, and keeps score.

## Files
```
index.html style.css app.js      the page, its look, players, scoreboard, sound
stage.js                         lobby and scoreboard in 3D
farm/core.js                     rules only, no screen code (coins, stars, spaces, events)
farm/ui.js                       the flow of a game: turns, cards, signs, mini-games, ending
farm/stage.js                    the 3D board: camera, players, dice, stars, weather
farm/map.js                      where every building, animal and ride stands
farm/land.js                     ground, roads, spaces, crops, trees, sky
cast.js                          the family, relatives and guests; one data entry each in LOOKS
props.js critters.js rides.js    buildings and signs, animals, vehicles
toon.js                          shared 3D kit: materials, shapes, light, quality levels
family.js minigames.js avatar.js default players, mini-game names, photo cropping
dev/                             test pages and tools; dev/PLAN.md is the art direction and contracts
```

## Checking it
- `node --test dev/rules.test.mjs` plays 300 random games on the rules.
- `node dev/play.mjs --fast` plays a whole game in Chrome and fails on any error. Add `--size 844x390 --phone` for a phone, `--rounds 2` to stop early, `--url <address>` for the live site.
- `node dev/guest.mjs` checks the guest character picker: picking, saving, reloading, starting a game. Same `--size` and `--url` options.
- `node dev/shot.mjs "?q=high" out.png --click "#btnStart" --wait 8000` takes a picture. `?q=low|mid|high` forces a quality level.
- Bump every `?v=` number in `index.html` and `app.js` together when publishing. The import map in `index.html` passes the number on to every other script; add new script files to it.

## Good to know
- Guests: tap a guest's picture (the one with a pencil) to pick one of eight characters and a color. The eight are `GUESTS` in `cast.js`; their names in the picker are `GUESTS` in `app.js`. A photo sets a guest's skin and hair.
- Players and photos are saved only on each device. Photos never leave it, and change only the round picture.
- Con Con, Rooster, Hehe, Uncle Flip and Kale are dressed like photos the family sent (Dec 27 2026): `LOOKS` in `cast.js`. The photos are not in this repo and must not be added.
- Ryder is a dog, a black and white border collie: `ryder` in `critters.js`. Every cow and calf is all black; the ear tag colors tell Shadow (yellow), Sprout (green) and Stormy (blue) apart.
