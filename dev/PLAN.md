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
LOOKS = { dad, mom, ky, kinleigh, haizley, charley, ryder, concon, rooster, hehe, flip, kale }   // plain data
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

**critters.js** `makeCritter(kind) -> {group, height, play('idle'|'walk'|'happy'), update(dt), dispose()}`. Kinds: shadow (black calf with yellow ear tag), sprout (red-brown calf, white face), stormy (soft grey calf), cowRed, cowCream, cowSpot (white with black patches), cowBlack, calf (tan yearling), hen, rooster, chick, dog (ranch dog), cat, pig, horse, butterfly, bird.
**rides.js** `makeRide(kind) -> {group, seat:{x,y,z}, wheels, update(dt, speed), dispose()}`. Kinds: tractor (green with yellow wheels), tractorRed, truck (white feed truck with a feed box), cart (golf cart), mule (green farm utility vehicle), canam (sporty red side-by-side). A rider's hips go at seat. Body about 3 to 4 long. Front is +Z.
**props.js** `makeProp(kind) -> {group, update(t)|null}`; origin at ground centre, front faces +Z, and the base goes 0.6 below y=0 so it never floats on a slope. Kinds and rough width x depth x height: home (ranch-style family farmhouse, porch, 8x5x5), nanny (sweet cottage, flower boxes, 6x4.4x4.6), concon (6x4.4x4.4), hehe (6.5x4.6x4.6), garage (open carport 4.2x3x2.8 with room for two rides), carport (3.4x3x2.7), pool (oval above-ground, 4.4x3.2, floats, ladder), swings (3.4x2x2.8), trough, mulberry (big berry tree, 5 tall), shop (tin farm workshop with big door, 7x5x4.6), barn (big red hay barn, open loft full of hay, 6.5x5x5.6), bales, windmill (metal prairie windmill that turns, 9 tall), silos (two tin grain bins, 7 tall), watertank, pivot (long center-pivot irrigation arm, 26 long, wheels), gate (red pipe-and-wood arch over a path, 3.6 wide, 3.6 tall), fence pieces (`fencePost`, `fenceRail` geometry exports for instancing), sign (wooden place sign: `makeSign(text)` with the words painted on, readable from the game camera), crate (podium box), barnStar (`makeStar()` gold barn star, 1 unit radius), coin (`makeCoin()`), haybale.
**farm/land.js** `makeLand({board, q}) -> {group, update(t, dt), pulse(nodeId), dispose()}`: ground, roads, all spaces, crops, trees, bushes, flowers, fences, gates, pond or ditch, distant hills, clouds, drifting birds. Everything follows `height(x,z)` and leaves `PLACES` clear.
**farm/stage.js** the board stage; **stage.js** the lobby and scoreboard stage; **farm/ui.js**, **app.js** the logic (owner: lead, second round).
**style.css, index.html** the look of the screens around the 3D.
