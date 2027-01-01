# Rotunda Rush

Walk a pixel version of the BITS Pilani campus with your own avatar, race on its roads, and chat with a private group.

- `world.js` and `data.json` are made from Campus Compass by `python3 tools/play.py`. Don't edit them by hand.
- `people.js` avatars and karts, `tracks.js` the two races, `game.js` everything else.
- `hd.js` the HD look (HDR sky, displaced grass, puddle reflections, clearcoat, ambient occlusion, fog, motion blur, colour grading), loaded only when chosen. `fx.js` particles. `sky/` two HDR skies made for this game.
- `api/live.js` groups, chat, live location and the leaderboard. It needs a Redis database connected to the Vercel project (`KV_REST_API_URL` and `KV_REST_API_TOKEN`). Without one, walking and racing still work.

Map data © OpenStreetMap contributors.
