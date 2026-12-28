# Jamboree Jam

A 3D farm party board game and scoreboard for 2 to 8 players, on one screen (a phone or computer cast to the TV) or with everybody on their own phone. Static web app: `index.html`, plain JavaScript modules, three.js r180 in `vendor/`, no build step. Rooms for playing on several phones go through a small Cloudflare Worker in `server/`.

Live: https://jesse-dst.github.io/jamboree-jam/ (GitHub Pages, `main` branch, root folder). Pushing to `main` publishes it. The version before the Dec 2026 3D rebuild is the git tag `before-3d-redo`.

## Two ways to play
- **Farm game:** roll around the family's farm for coins and barn stars; a mini-game ends every round. One winner per mini-game; a coin flip settles ties.
- **Scoreboard:** picks who plays each round and what, and keeps score.

Mini-games are either **Quick games** (built in: two players, head to head, picked so everybody plays equally often; 2 players or more) or **Mario Party** on the Switch and Flip 7 (4 players or more). The "6 players" button on the setup screen picks how many and who; in a room the leader picks how many to wait for. With Quick games, landing on somebody is settled by a short game too.

**One screen**, or **Everybody's phone**: one person starts a room, the others scan the QR code or type 4 letters. Every phone shows the whole farm and gets its own buttons. A TV can join just to show the game. Somebody without a phone plays on another's ("Add somebody here"). Whoever drops out gets back in with one tap or by using the same name; the leader can take people out and plays for anybody who is away.

## Files
```
index.html style.css app.js      the page, its look, players, scoreboard, sound
stage.js                         lobby and scoreboard in 3D
farm/core.js                     rules only, no screen code (coins, stars, spaces, events)
farm/ui.js                       the flow of a game: turns, cards, signs, mini-games, ending
farm/stage.js                    the 3D board: camera, players, dice, stars, weather
farm/map.js                      where every building, animal and ride stands
farm/flat.js                     the same board as a drawn 2D map, for devices without 3D (?flat)
farm/land.js                     ground, roads, spaces, crops, trees, sky
cast.js                          the family, relatives and guests; one data entry each in LOOKS
props.js critters.js rides.js    buildings and signs, animals, vehicles
toon.js                          shared 3D kit: materials, shapes, light, quality levels
family.js minigames.js avatar.js default players, mini-game names, photo cropping
quick/rules.js                   the eleven quick games, rules only
quick/play.js ui.js turn.js skill.js   one match on the screen: the frame, the turn games, the speed games
room.js lobby.js                 the line to the room server; starting, joining, inviting, getting back in
server/                          the room server (Cloudflare Worker `jamboree-jam`), with its own README and tests
dev/                             test pages and tools; dev/PLAN.md is the art direction and contracts
```

## Checking it
- `node --test dev/rules.test.mjs` plays 600 random games and 22,000 quick matches on the rules, and checks that the same answers always give the same game.
- `node dev/room.mjs` puts four browsers in one room (one on the 2D map) and plays a whole game while one loses its signal, one reloads, one is taken out and the leader goes away. All must end with the same game. `--only signal,reload` does part of it.
- `node dev/play.mjs --fast` plays a whole game in Chrome and fails on any error. `--game jamboree` plays it with Mario Party, `--flat` without 3D. Add `--size 844x390 --phone` for a phone, `--rounds 2` to stop early, `--url <address>` for the live site.
- `node dev/guest.mjs` checks the guest character picker: picking, saving, reloading, starting a game. Same `--size` and `--url` options.
- `node dev/shot.mjs "?q=high" out.png --click "#btnStart" --wait 8000` takes a picture. `?q=low|mid|high` forces a quality level.
- Bump every `?v=` number in `index.html` and `app.js`, and `VERSION` in `room.js`, together when publishing: phones in one room must all have the same version. The import map in `index.html` passes the number on to every other script; add new script files to it.

## Good to know
- How phones stay the same: the server only hands out a seed and numbers the answers. Every phone plays the whole game itself with the same luck and the same answers. So **nothing that changes the game may use `Math.random`, the clock or the screen size**: use `G.rng`. And every question to a player goes through `questions()` in `farm/ui.js`.
- What pulls people off the walking paths (Dec 28 2026, after the family found that the stars stayed there): only the first star is close to Home (`near` in `farm/core.js`), the three farthest places have double stars, blue spaces out there pay 6 coins instead of 3 (type `rich`, two coins on them), and rides are cheap. 28 of the spaces are surprises.
- Rides (`VEHICLES` in `farm/core.js`): 4-Wheeler 10 coins, Golf Cart 15, Pappy's Mule 20, Can-Am 30. The more it costs, the higher its extra dice go (6, 8, 10, two times 10), and only a better ride than your own is offered.
- Cow roundup: a surprise that can only come up while somebody has a calf. Everybody with one loses it and starts from the Cow Pen. While nobody has one, `shadow` (one player goes to the pen) can come up instead.
- There is no energy any more: the family found it confusing. A snack does one thing: eaten before you roll, it is one more six-sided die.
- Rooms keep first names and moves only, never photos, and are deleted a day after the last use.
- Guests: tap a guest's picture (the one with a pencil) to pick one of eight characters and a color. The eight are `GUESTS` in `cast.js`; their names in the picker are `GUESTS` in `app.js`. A photo sets a guest's skin and hair.
- Players and photos are saved only on each device. Photos never leave it, and change only the round picture.
- Con Con, Rooster, Hehe, Uncle Flip and Kale are dressed like photos the family sent (Dec 27 2026): `LOOKS` in `cast.js`. The photos are not in this repo and must not be added.
- Ryder is a dog, a black and white border collie: `ryder` in `critters.js`. Every cow and calf is all black; the ear tag colors tell Shadow (yellow), Sprout (green) and Stormy (blue) apart.
