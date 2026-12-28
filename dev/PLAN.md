# Jamboree Jam, 3D rebuild: plan and contract

A family party board game: a phone or computer is cast to a 55 inch TV, 5 to 8 players (dad, mom, four girls aged 6 to 14, sometimes friends) roll and move round a 3D version of the family's real farm, collect stars and coins, and play a mini-game on their Switch after each round. The owner looked at the last version (flat picture cut-outs on a plain green board) and said: "redo this one and make it 3D and make it cartoon but more realistic. Don't go as realistic as our family app, but have it like the party board games, farm style."

## Art direction
- **Modern animated-movie cartoon.** Chunky, rounded, appealing shapes with believable light, soft shadows, gentle material detail (wood grain, knit, denim, straw, tin). Saturated sunny colors. Think big-budget party-game board or a CG kids' movie. NOT flat, NOT low-poly, NOT bare primitives stuck together, NOT photoreal.
- Everything must read from a couch on a TV and also on a phone screen held sideways. Big silhouettes first, then a few charming details.
- Everything is original and made in code. Do not copy or hint at Nintendo or any other game's characters, blocks, mushrooms, pipes, stars with eyes, music, logos or board art. Farm versions of things instead: the star is a gold five-point **barn star** (faceted metal star like on a real barn), coins are gold with a wheat or corn stamp, dice are wooden feed-crate dice.
- No brand logos (no Nike, no John Deere). The only logo allowed is the family's own DST on Dad's cap and shirt.
- Kids are always fully dressed, natural kid proportions apart from the big cartoon head.
- No metric units and no emoji anywhere on screen. Words on screen are short and plain.

## Tech rules
- Plain JavaScript modules, no build step, no new packages, nothing downloaded. three.js r180 core only at `vendor/three.module.min.js` (no addons). Import `T` and helpers from `toon.js`; **read toon.js fully first** (materials with a cartoon light edge, soft boxes, `sculpt()` for smooth melted clay shapes, `bake()`, `lights()`, `skyDome()`, `contact()`).
- Units: "board units". A space on the board is about 2 across; a grown-up is 2.6 tall. +Y up, things face +Z. The camera always looks toward -Z, usually from 35 to 45 degrees above, sometimes low and close.
- Runs on phones. Share materials through `mat()`, `bake()` still parts, use InstancedMesh for repeats, never create geometry or materials per frame. Respect `quality()`: 'high' (computers), 'mid' (good phones), 'low' (no shadows, about half the triangles).
- `prefers-reduced-motion` is handled by the stages, not by the parts.
- Code style: match the repo (compact, short comments that say why). No dead code, no unused exports, no options nobody uses.
- **Look at your work.** `node dev/shot.mjs "dev/yourpage.html?a=0.5&d=9" out.png --size 1200x800` renders real Chrome with the GPU in a couple of seconds. `dev/view.js` is a ready stage with grass, sky and the real lights. Save pictures to the scratchpad folder, open them with the Read tool, and judge them hard: front, three-quarter, side, back, close, and from the real game camera (e about 0.65, d about 24). Iterate many times. A piece is finished when it looks charming, not when it exists.
- Only touch files you own. Others work in the same folder at the same time. No git commands, no pushing, never start or stop anyone else's servers.
- Do not put the family picture or any copy of it in the project folder (the repo is public). The drawn 3D characters and first names are fine.

## Files and contracts
**toon.js** the kit (owner: lead). If you find a real bug, say so in your report; do not edit it.
**farm/map.js** (owner: lead) `world(mx,my)`, `height(x,z)`, `PLACES`, `zones(board)`, `inside()`. The board: `buildBoard()` in `farm/core.js` gives nodes `{id,x,y,type:'blue'|'red'|'event'|'bad'|'loc',loc,gate,nb:[{to,road}]}` and roads `{road:'walk'|'pen'|'drive'|'field'|'truck',pts}` in map pixels.

**cast.js** people
```
LOOKS = { dad, mom, ky, kinleigh, haizley, charley, concon, rooster, hehe, flip, kale }   // plain data
guestLook(i, {skin, hair})   // i = 0..7: eight clearly different friendly farm guests for extra players (boys, girls, grown-ups); optional skin and hair colors sampled from a photo
makePerson(look, {q}) -> {
  group,             // feet at y=0, faces +Z
  height, headY,     // top of hair or hat; middle of the head
  hip,               // height of the hips when standing, so a rider can be dropped onto a seat
  play(name, {once=false, speed=1}),  // idle, walk, run, hop, jump, cheer, sad, sit (on a vehicle seat, hands forward), wave, bonk (crouch then jump with one fist up, to hit the die), dizzy. Cross-fades. returns seconds
  face(name),        // happy, joy, sad, wow, dizzy, neutral. Blinks by itself.
  update(dt), dispose() }
portrait(look, px=256, bg='#hex') -> data URL   // head and shoulders for round player icons; uses one small hidden renderer, made on first use
```
At most 10 draw calls and 22k triangles per person on high, half the triangles on low, built in under 120 ms each on a fast computer.

**critters.js** `makeCritter(kind) -> {group, height, play('idle'|'walk'|'happy'), update(dt), dispose()}`. Kinds: shadow, sprout, stormy, calf (all black calves, told apart by ear tag), cow, cowBell (all black), hen, rooster, chick, ryder (the family's border collie), cat, pig, horse, butterfly, bird.
**rides.js** `makeRide(kind) -> {group, seat:{x,y,z}, wheels, update(dt, speed), dispose()}`. Kinds: tractor (green with yellow wheels), tractorRed, truck (white feed truck with a feed box), cart (golf cart), quad (4-wheeler), mule (green farm utility vehicle), canam (sporty red side-by-side). A rider's hips go at seat. Body about 3 to 4 long. Front is +Z.
**props.js** `makeProp(kind) -> {group, update(t)|null}`; origin at ground centre, front faces +Z, and the base goes 0.6 below y=0 so it never floats on a slope. Kinds and rough width x depth x height: home (ranch-style family farmhouse, porch, 8x5x5), nanny (sweet cottage, flower boxes, 6x4.4x4.6), concon (6x4.4x4.4), hehe (6.5x4.6x4.6), garage (open carport 4.2x3x2.8 with room for two rides), carport (3.4x3x2.7), pool (oval above-ground, 4.4x3.2, floats, ladder), swings (3.4x2x2.8), trough, mulberry (big berry tree, 5 tall), shop (tin farm workshop with big door, 7x5x4.6), barn (big red hay barn, open loft full of hay, 6.5x5x5.6), bales, windmill (metal prairie windmill that turns, 9 tall), silos (two tin grain bins, 7 tall), watertank, pivot (long center-pivot irrigation arm, 26 long, wheels), gate (red pipe-and-wood arch over a path, 3.6 wide, 3.6 tall), fence pieces (`fencePost`, `fenceRail` geometry exports for instancing), sign (wooden place sign: `makeSign(text)` with the words painted on, readable from the game camera), crate (podium box), barnStar (`makeStar()` gold barn star, 1 unit radius), coin (`makeCoin()`), haybale.
**farm/land.js** `makeLand({board, q}) -> {group, update(t, dt), pulse(nodeId), dispose()}`: ground, roads, all spaces, crops, trees, bushes, flowers, fences, gates, pond or ditch, distant hills, clouds, drifting birds. Everything follows `height(x,z)` and leaves `PLACES` clear.
**farm/stage.js** the board stage; **stage.js** the lobby and scoreboard stage; **farm/ui.js**, **app.js** the logic (owner: lead, second round).
**style.css, index.html** the look of the screens around the 3D.

---

# Quick games and own phones: contract (Dec 27 2026)

Joey: "make it where the game can be played without mario party. just random fun quick head to head match ups like the family communication game has. rock paper scissors, fences, highest card, and other fun quick games. also add the option where we can all play on 1 screen or all log into the app."

Players are grown-ups and kids, some too young to read fast. Devices: a phone or computer cast to a TV, tablets, Android phones, iPhones, and small music players with a 240 x 320 screen and no usable 3D. Everything above about art, words and code style still counts.

## How a game stays the same on every phone
The rules (`farm/core.js`, `quick/rules.js`) are exact: the same seed and the same answers give the same game in every browser (checked in Chrome's and Safari's engines). So the server never plays. It hands out a seed, numbers the answers and passes them on, and every phone plays the whole game itself. **Nothing that changes the game may use Math.random, the clock, or the size of the screen**; `G.rng` only. Pictures may use anything.

## quick/rules.js, quick/ui.js, quick/turn.js, quick/skill.js
`quick/rules.js` (owner: lead, done, tested; read it first, do not edit): `QUICK[key] = {name, how, kind, short, start, todo, move, auto, say}`. `matchup()` in `farm/core.js` runs one match and asks the screen for `intro`, `move`, `moved`, `matched`.

A match: `m = {key, ids:[id,id], prize, duel, s}`. `m.s` is the live state from the rules, changed in place. Seat 0 and seat 1.

**quick/ui.js** (owner: quick-turn agent) the frame around every quick game:
```
quickScreen(o) -> {
  el,                         // the card (a div.fcard.qk) to put on the screen
  intro(buttons) -> void      // before the match: both faces, "vs", the game's name and one line of how, the prize. buttons = ready-made button elements to show in the foot
  play()                      // the match starts: m.s exists now. Builds the view
  ask(seat, done) -> off      // this device answers for this seat: put its controls up, call done(mv) exactly once. off() takes them down again (somebody else answered, or the match was stopped): stop timers, remove listeners
  waiting(seats)              // seats played on other phones are thinking: say "Waiting for Kinleigh" near that face, no controls
  ready(seat)                 // that other phone has answered, the match waits for the last one: show a check mark by that face, never what they picked
  moved(seats, moves) -> Promise   // m.s has changed: show it. Long enough to understand on a TV, never longer than 2.2 s
  matched() -> Promise        // m.s.win is set: if m.s.flip, a coin decides first ("It's a tie. Coin flip!"); then the winner's face big, "Kinleigh wins!", the loser still smiling. About 2 s
}
o = { m, who:[{name,color,icon},{name,color,icon}],  // icon = picture address or null (then a colored dot with the first letter)
      local:[bool,bool],      // which seats this device answers for
      el, sfx, tone, reduced, fast, wait(ms) }       // el(tag,cls,text), sfx.{tick,pop,win,coin,land,undo}(), wait = a pause that belongs to this game (use it for every pause that holds the match up)
```
When both seats are local, `ask` is called for one seat after the other, so one phone or one TV works for everything. For `rps` with both seats local, the first pick must stay secret: a cover first ("Kinleigh picks. Dad, look away." and a button "I'm ready"), the choice leaves no mark, then the cover for the other one. The other games need no cover: turn games are open, and skill games give each seat its own seed.

**A view** (in `quick/turn.js`: rps, card, fences, ttt, pig, pairs; in `quick/skill.js`: draw, taps, stop, count, odd):
```
export const TURN = { key: view, ... }   /   export const SKILL = { key: view, ... }
view(o) -> { el, ask(seat, done) -> off, moved(seats, moves) -> Promise }   // built after m.s exists; draws the first state itself
```
- Every button that makes a move, and every Start button, has the class `qm`, so test robots can press any visible, enabled `.qm`. When `o.fast` is set, skill games start and finish by themselves within 150 ms after Start with a believable result, and pauses are 0.
- Skill games: `ask` shows "Kinleigh's go" and Start, then 3-2-1, then the game, then `done(result)` with the whole number the rules want. Both phones do this at the same moment when the seats are on two phones, and one after the other on one screen. `moved` shows both results side by side with `QUICK[key].say(v)`, and "Same! Go again" when nobody won. Time with `performance.now()` and `event.timeStamp`, and count from the moment the picture was really on the screen (`requestAnimationFrame`).
- Listen to `pointerdown` for speed (draw, taps, stop, odd), and make Space and Enter work too for a computer or a TV remote.
- All pictures are drawn in code (SVG or CSS): farm things, chunky and charming like the rest. No emoji, no outside files.
- Must fit without scrolling at 1280x720, 844x390 (phone sideways, about 330 px of height for the card), 390x844 and 240x320. Targets 44 px or more except on 240x320, where they fill what there is.
- Must be playable by a 6-year-old who cannot read fast: big pictures, few words, whose turn it is always obvious (their face lights up in their color).
- `quick/quick.css` (owner: quick-turn agent) and `quick/skill.css` (owner: quick-skill agent). Reuse the variables and the classes `btn`, `primary`, `dot`, `fcard` of `style.css`. Class names start with `qk-` (frame and turn games) or `qs-` (skill games).
- Dev page `dev/quick.html?game=fences&local=11&seed=5` (owner: quick-turn agent; local=10 is a phone that plays seat 0 while a robot plays seat 1, local=00 is watching two robots). It plays the match for real through `matchup()` from `farm/core.js`, and `&bot=1` presses `.qm` buttons by itself until the match ends and then sets `window.ready = true`. `&fast=1` too.

## server/ (owner: server agent): the rooms
A Cloudflare Worker `jamboree-jam` with one Durable Object per room. Address: `https://jamboree-jam.square-sound-f327.workers.dev`. It knows nothing about the rules. Code: 4 letters, no I or O. Everything in a room is deleted after 24 hours without use. No logging of names or addresses.

HTTP, JSON, open to pages from `https://jesse-dst.github.io` and from localhost, 127.0.0.1 (any port). Errors: `{error:"a sentence to show the person"}`.
```
POST /api/rooms            {name, seat?, watch?, v}         -> {code, key, id}          a new room, this person leads it
POST /api/rooms/CODE/join  {name, seat?, watch?, key?, v}   -> {code, key, id, back, watch}
GET  /api/rooms/CODE                                        -> {code, phase, players:n, online:n, at}   no names, because anybody can ask. at = last time anything happened
GET  /api/rooms/CODE/ws    websocket
```
- `name` 1 to 10 letters after trimming and squeezing spaces, control characters taken out. `seat` = `{who, guest, look}`: who = a family character's key (letters only, up to 12) or null, guest 0-7, look = color 0-7. No two players have the same look or the same `who`; the server moves a clash to a free one (`who` becomes null). `v` = the app's version number; a join with another version than the room's gets 409 "This phone has a different version of the game. Refresh the page on every phone, then start a new room."
- Joining with a `key` of the room: that person again (`back:true`). With the name of somebody in the room who is offline: they become that person again and the old key stops working (`back:true`). With the name of somebody online: 409 "Kinleigh is already playing. Use another name, or close the game on the other phone." During a game, a name that belongs to a player nobody owns any more gets that player back; any other new name may only watch (`watch:true`). With 8 players in the room, new people watch. At most 24 people.
- `watch:true` = a TV or computer that only shows the game: no player of its own.

Socket, client to server (JSON, up to 1,000 characters, at most 20 in a second, anything wrong is ignored):
```
{t:'hi', key, g, have}         first message, before anything else counts. g = the game number and have = the number up to which it holds every answer
"ping"                         every 5 s, answered with "pong" without waking the room. Quiet for 15 s = offline
{t:'look'}                     check again who is online (sent by a phone that has waited long for somebody)
{t:'seat', do:'add', name, seat?}                 one more player on this device (a kid without a phone), lobby only, 8 players at most
{t:'seat', do:'edit', id, name?, who?, guest?, look?}   own players, or any for the leader, lobby only
{t:'seat', do:'drop', id}                         the same people. Dropping your last player leaves you watching
{t:'set', rounds, game, count} leader, lobby only, any of them. count = how many players to wait for, 2 to 8, 0 until somebody picks; rounds 10, 15, 20 or 25; game = 'quick', 'superstars', 'jamboree' or 'smp'
{t:'start'}                    leader, 2 players or more. New seed, game number + 1, answers cleared
{t:'lobby'}                    leader: back to the lobby, everybody stays
{t:'in', g, n, v}              answer number n (1 to 100000) of game g; v = any JSON up to 200 characters. The first answer for a number counts. Only the first number that is missing and the one after it are taken, because at most two people are asked at once. Never from somebody who only watches, unless they lead
{t:'show', v}                  leader: passed on to everybody else, not kept (up to 600 characters)
{t:'kick', id}                 leader. {t:'leave'} yourself
```
Server to client:
```
{t:'room', code, v, phase:'lobby'|'play', g, seed, rounds, game, count, leader, members:[{id, name, online, watch}], players:[{id, by, name, who, guest, look}]}
      sent after hi and whenever something in it changes. id = whole numbers. by = the member who plays them, null when nobody does.
      leader = the one who made the room; while they are offline, the first of those online who has a player, and a watcher only when nobody else is there. During a game players is frozen except for by.
{t:'log', g, list:[[n, v], ...]}     after hi: every answer after `have` (all of them when g is another game). Always sent, also when empty
{t:'in', g, n, v}                    a new answer, to everybody, the sender too. If the number was taken, only the sender gets it, with the answer that counted
{t:'show', v}
{t:'gone', why:'kicked'|'closed'|'moved'}   then the socket closes with code 4001. moved = somebody took this place over from another device
```
A person may have several sockets open with the same key. Kicked during a game: their players stay in the game with `by:null`, and the leader plays for them.

## farm/flat.js (owner: flat agent): the farm without 3D
`createFlatStage(sameOptionsAsCreateFarmStage)` gives back every member the 3D stage in `farm/stage.js` gives back (`setPlayers, place, moveTo, setGear, setActive, setStars, setView, burst, resize, hero, react, showDice, hitDice, storm, view, focus, visitStar, signUp, rest, count, pulse, onFrame, nodeScreen, pawnScreen, tagScreen, warm, open, start, stop`), with the same meaning and about the same timing, drawn as a pretty 2D farm map on a canvas. `farm/ui.js` must work with it without knowing. For weak phones and players with a 240 x 320 screen: few pixels, no work while nothing moves.

## Coming from the family's own app
Another Worker of the family can make or join a room for somebody through a service binding, without a version number, and send them to this page with `#room=CODE&key=KEY&id=ID&from=farm` (`?flat` before the `#` when 3D is off on that device). `from` shows a "Back to our app" button, which just goes back in the browser. Nothing about that app belongs in this public project.

## room.js, app.js, index.html, farm/ui.js, farm/core.js, style.css (owner: lead)
