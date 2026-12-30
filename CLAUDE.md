# Threadquarters

Read `docs/ARCHITECTURE.md` before changing the structure, and `docs/FLOWS.md` to find where something happens.

- `npm run check` (types and tests) has to pass. `tests/architecture.test.ts` guards which folder may import which; when it fails, move the code instead of widening the rule.
- Try things on the pretend teams (`npm run demo`, with `-- empty` for the first day without any team, `-- alone` for one team and a locked second door, `OFFICE_PORT` for another port). The real office sends messages to, starts and archives the user's actual agents, and that costs money or loses work.
- Only `packages/server/src/sources/t3` may know anything about T3 Code.
- A new copy of the office opens without a single team, and you connect the first one inside. So everything has to work with none, one and two.
- The page gets pictures by number from `gateway/pictures.ts`. Never let it name a path, and never read a file that didn't come up in a conversation (`sources/t3/album.ts`).
- Every action the user can take goes through `OfficeActions`, so it ends up in the log. The one exception is what they do to the room itself: furniture, walls and the shop.
- Kicking, shooting, fires, thrown computers and fights are jokes about the person in the room. They must never reach the agent, its thread or the log. Only broken walls and windows are saved. No blood: whoever is hit is a robot, and back on their chair in seconds.
- A meeting reads reports for free. Only “Ask them” sends something to an agent, in a side chat, and that costs the user usage. Never send it by itself.
- The sound of the user's voice goes to the T3 Code on this PC and nowhere else. Never send it to an online service, and don't save it.
- What can move is in `simulation/pieces.ts`, what can't is in `simulation/floorPlan.ts`. The ids of pieces and of what the shop sells are saved in the user's `office.db`, so don't rename them.
- Work places, breaks, coins and pets are for show. They follow from what the threads do and never the other way round: nothing in the shop may change how an agent works or cost real money.
- The talk screen shows you and the lead. What helpers write stays on their own page.
- A new key goes in `keysFor` in `main.tsx` and in the list in `ui/help/helpScreen.tsx`, and needs a button for touch.
- `gateway/trust.ts` is the only lock on a door through which agents get orders. Don't loosen it, don't listen on anything but 127.0.0.1, and never use Tailscale Funnel. A change there needs a test for who must stay out.
- Look at changes to a screen at phone size too (393 × 760, touch).
- `.local/` holds the user's keys (`t3-token`, `computers.json`) and log. Never print a key, and never delete `office.db`: the log is meant to be kept.
- TypeScript runs directly in Node, so no enums, no parameter properties, and imports end in `.ts`.
- The drawings in `docs/diagrams` come from `tools/docs`. After renaming or moving something they mention, change it there and run `npm run docs`; never edit an SVG.
- Clip names and lengths live in `tools/assets/people/clips.py` and in `simulation/pose.ts`, and have to agree. When a blow lands and how far it reaches is in `simulation/fightMoves.ts`, measured on the clip: cut the clip differently and measure again. On Windows Blender is at `C:/Program Files/Blender Foundation/Blender 5.3` and Python is `py`.
- There are two sets of people. The simple ones in `packages/web/public/people` are made from nothing but `tools/assets/people` and come with the project. If `threadquarters-people/` exists, the office takes those instead: they are from Mixamo and stay out of git (Adobe's terms), like anything else that may not be passed on as loose files. After a change to a clip, build both sets. See `docs/ASSETS.md`.
- The repository is meant for everybody. `npm start` in a fresh copy has to be enough: it opens an empty office with both doors locked, and what is missing, `tools/ready` fetches or names. No path on somebody's own disk in the code or the scripts.
- Never export something called `then`: `await import()` takes such a module for a promise and hangs.
