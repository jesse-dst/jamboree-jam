# Rooms for Jamboree Jam

A Cloudflare Worker with one Durable Object per room, so everybody can play on their own phone. It knows nothing about the rules: it hands out a seed, numbers the answers and passes them on, and every phone plays the whole game itself. What it says and hears is written down in `../dev/PLAN.md`, "server/: the rooms".

- `worker.js`: everything. `wrangler.jsonc`: the settings.
- `npm test` starts a real local Worker and plays with real sockets, about half a minute. With a wrangler from another folder: `WRANGLER=/path/to/wrangler node --test test/room.test.mjs`. Nothing in the test talks to Cloudflare.
- `npm run dev`: the rooms on http://localhost:8811.
- `npm run deploy`: puts it live. Phones that are playing connect again by themselves and miss nothing.

It shares Cloudflare's free plan with other apps: 100,000 rows written and 100,000 requests a day for the whole account. A room costs a few rows, a start three, an answer one, and every hour of play one more. Coming back, looking and pings cost none. Starting a game drops the table of answers, because deleting them would count every row again.

A room and all names in it are deleted 24 to 25 hours after the last use. Nothing is logged.

After an update of the game: phones with another version are kept out while somebody is in the room. The first phone with a newer version that comes into an empty room takes it along, back to the lobby.
