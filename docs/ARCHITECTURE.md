# Architecture

![The parts of the office and what goes between them](diagrams/overview.svg)

Whatever your agents do comes in from T3 Code and ends up on your screen. Whatever you do goes back the other way, and it always goes through `OfficeActions`, so it gets logged before anything actually happens.

A few things skip the log because it's supposed to be about the work. Moving furniture, kicking walls and buying stuff still go through the server so it can save them, they just don't get logged. The rest of the jokes never leave the page. Talking only fills in a text box, so there's nothing to log until you hit send.

The other docs:

- [FLOWS.md](FLOWS.md) follows one thing at a time through the code
- [SCRIPTS.md](SCRIPTS.md) has the commands and settings
- [ASSETS.md](ASSETS.md) has the people, animations, furniture and sounds

There are three packages. `core` has the types and rules that both sides need, so agents, the board, the log, the shop, and the messages that go over the socket. `server` and `web` both use `core` and never import each other. `tests/architecture.test.ts` has a list of what each folder is allowed to import, and it fails if something breaks that.

## Server

It's one process and one SQLite file. Each service gets its own folder, has its own table if it needs to save anything, and tells everybody else about changes through a `Topic`.

| Folder | What it does |
|---|---|
| `agents/` | `Roster` keeps track of every agent and who's in the room. `Switchboard` knows which tool to call for a team or an agent. The interfaces a tool has to implement are here too: `AgentSource` (watching), `AgentCommands` (doing things) and `Connector` (connecting a team) |
| `log/` | `OfficeLog`, the audit log. The database won't let you change or delete a line |
| `board/` | `BoardService` lays out the cards and handles moving them. It only saves your own notes and what you put in the backlog |
| `cabinet/` | `CabinetService` reads the final replies and files any recommendations it finds |
| `talk/` | `DeskListener` puts the lead's thread and the helpers' threads together into one conversation, and only while somebody's listening. `Stenographer`, the interface for speech to text, is here too |
| `work/` | `WorkWatch` figures out who's looking something up, who's building and who's testing from the last few steps in their threads. It has to read everybody's thread to do that, so it only runs while a page is open |
| `meeting/` | `MeetingService` works out how far along everybody is from their threads, and gets their own words if you ask for them. It forgets the answers once the agent leaves |
| `presence/` | `PresenceService` remembers when you were last here so it can tell when you've been gone more than half an hour. The page works out what you missed |
| `radio/` | `StationFinder` searches the Radio Browser for stations. The music goes straight to the page |
| `room/` | `RoomService` saves what you moved, which walls are broken and which side each team is on. It has no idea what a piece of furniture is or if it fits, the page handles that |
| `timer/` | `TimerService` is your focus timer and how long you've focused. It still goes off if the server restarts |
| `shop/` | `ShopService` has your coins, what you bought and which looks are on. `Payroll` pays for finished work, work you signed off on, and focus time. `WageBook` remembers what's been paid so nothing gets paid twice |
| `actions/` | `OfficeActions`. Everything you do goes through here. It logs it, does it, and logs it if it failed |
| `gateway/` | The socket, the page's files, pictures, and the check that it's really you coming from the office's own page |
| `sources/t3/` | The only code that knows anything about T3 Code |
| `sources/demo/` | The fake teams |

`office.ts` hooks the services together. `main.ts` and `demo.ts` pick which tools to use.

### Teams

A team is one tool on one computer. All the teams share the same room, board, cabinet and log. Every agent, project, model, note, recommendation and log line has a `source` that says which team it belongs to, and `shared/teamLook.ts` gives each one its color.

The services don't know or care which computer something is on. They ask the `Switchboard` for the right commands and use those.

Each team gets half of the room with its own door. It's whichever half you were standing in when you connected, if that one was free (`halfFor` in `room/roomService.ts`). That gets saved so everybody's still on the same side after a restart. A half only counts as taken while its team is connected to the office. If you add a third team, it shares the left side. When the office can't reach a computer, that half goes dark and its people fall asleep at their desks.

A new office doesn't have any teams. The door on an empty side is locked, and you connect a computer there or at any empty desk on that side (`isFree` in `simulation/officeSimulation.ts`). Everything the connect screen says about T3 Code comes from the server in the `ConnectGuide`, so the page doesn't have any tool names in it.

`sources/t3/t3Computers.ts` keeps track of the computers. For the one the office runs on, T3's own command line makes the key (`officeKey.ts`). It's saved in `.local/t3-token` and lasts 90 days. Other computers connect with a pairing link, and their addresses and keys go in `.local/computers.json`. Those last 30 days. I can't renew either kind, so when one runs out the office asks you to connect again. It also saves T3's own ID for each computer (`environmentId`), so a different computer with the same name can't take its place and you can't add the same one twice.

### Why I did it this way

**The timer runs on the server.** That way it keeps going when you close the page, and it goes off on your phone too.

**The roster gets rebuilt from the log.** Every roster line has a copy of the agent after the change. When the office restarts it compares that to what T3 Code says now, so anything that changed while it was off still gets a line, with both times.

**An agent's card isn't saved anywhere.** Which column it's in comes from the agent's state (`core/board.ts`), so the board can't be out of date. The browser uses the same rules, so it can turn down a bad move before sending it.

**Recommendations are found with plain rules, no AI.** It's free and you get the same result every time. It will miss one if the agent words it in a weird way.

**Meetings are free unless you hit "Ask them".** The report comes from the thread itself: the to-do list, what failed, how long it sat waiting on you. How much is left is worked out from the to-do list or from how long earlier turns took (`core/meeting.ts`). If there's nothing to go on, it says so.

**"Ask them" opens a side chat.** T3 starts a second conversation that already knows what's in the first one. The agent doesn't get interrupted and your question doesn't end up in its thread. The side chat gets archived when it's done.

**T3 Code does the speech to text.** Browsers can do it too, but not all of them, and most send your voice off to some company. T3 can already run a voice model on your computer, so I use that. It's always the T3 on the computer the office runs on, even if you're talking to an agent on another one.

**Messages go into the running turn.** If you message an agent that's busy, it gets sent the same way T3's own page does it. The agent sees it at its next step instead of after it's done (`sources/t3/dispatch.ts`).

**The conversation only shows you and the lead.** That's how T3 Code does it. The in-between stuff the lead says is folded up, and each helper has its own page (`ui/talk/helpers.tsx`).

**What kind of work somebody's doing comes from their thread.** Nobody gets asked. Every step counts as one of three kinds of work, or none. For commands that means looking at the command line (`agents/workOfCommand.ts`). It goes by what most of the last six steps were, so somebody who's building doesn't run off to the library because they opened one file.

**Coins are for finishing things.** A finished turn pays by the minute up to a limit, you signing off pays the most, and a failure pays nothing (`shop/payroll.ts`). Nothing in the shop changes how an agent works.

**The page asks for pictures by number.** It never gets a file path and it can't ask for one. Each team has an `Album` that gives a number to every picture that came up in a conversation. The server reads the file, makes sure it really is a picture, and tells the browser not to run anything inside it. For other computers you'll only see pictures you sent yourself, because the office's key can't read files over there.

**T3's live feed isn't documented anywhere public.** So everything that comes in gets checked in `sources/t3/wire.ts`. If a T3 update changes something, the office tells you on screen and that's the file to fix. Asking, starting and signing off use the same connection, because T3's command line only works with the T3 on its own computer.

## Web

| Folder | What it does |
|---|---|
| `link/` | The socket, and a store with the last thing the server said |
| `simulation/` | Who sits where, who's walking where, what you bump into, and who goes flying through which wall. There's no 3D or page code in here so tests can run it |
| `view/` | Draws the simulation with three.js. It never moves anybody |
| `sound/` | Plays the steps, doors, paper, crashes and so on. Dings when somebody needs you and when your timer's up. Plays the radio, quieter the further away you are |
| `ui/` | The screens, in Preact. They read the store and send actions |
| `input/` | Keyboard, touch and microphone |
| `shared/` | Colors and names that `view/` and `ui/` both use |
| `wiring/` | Connects everything else, one file per thing: people, teams, meetings, fights, hands, the radio, the browser tab |

`main.tsx` starts it all and runs the frame loop. That and `wiring/` are the only places that know about every part.

### Inside the simulation

Everything outside talks to `OfficeSimulation`. Behind that it's split up like this:

| File | What's in it |
|---|---|
| `staff.ts` | The agents as people. Who comes in, leaves, brings a note, reports to a lead, sits in a meeting or watches a fight |
| `you.ts` | You walking around, bumping into things, and what you're holding |
| `facilities.ts` | Everything somebody can use and who's using it: bookcases, workbenches, the lab, beds, the punching bag |
| `breaks.ts` | When somebody takes a break, and what they do |
| `menagerie.ts` | The pets. What they get up to is in `petHabits.ts` |
| `interior.ts` | Where the furniture is, how to walk around it, what you bought, and the piece you're carrying |
| `mischief.ts` | Kicks, people flying, broken walls and fixing them |
| `shooting.ts` | The pistol, and whoever you hit |
| `computers.ts` | Computers you're holding, throwing or have already broken |
| `blaze.ts` | Which desks are on fire, how it spreads, and the sprinklers |
| `fightNight.ts` | A whole fight, from the ring dropping in to the count. `blows.ts` decides who wins and how before it starts, `footwork.ts` works out where they stand, and `fightMoves.ts` has what each move does |

Anything you do to somebody is a `Mishap` (`mishap.ts`), so getting kicked, shot or put in the ring. While it's going on it decides where they are and what they look like. When it's over they go back to what they were doing.

Where somebody should be gets worked out again every time something changes. It checks in this order: where you called them, a break, the spot for the kind of work they're doing, then their own desk (`staff.ts`). Nobody takes a break while they need you or you're talking to them.

`floorPlan.ts` has what's built in, like walls, doors, windows, the board and the cabinets. How far the room goes toward the front depends on what you've bought, and that's in `walls.ts`. `pieces.ts` has everything that can move, with its size, where it starts and what people can do with it. The view draws from both. If a piece doesn't have a model in `furniture.glb`, it's built in `view/room/props`. When you move something you get a new `Layout` (`furniture.ts`) with new seats, and everybody walks to theirs.

Things that last are just state you can read, like who sits where. Things that are over right away, like a hit or a wall breaking, are a `Happening`. `main.tsx` picks those up once a frame and passes them to the view, the sound and the server.

When you change something in the room it shows up right away and gets sent after (`wiring/hands.ts`). If the server says no, the room goes back to what the server has.

When somebody walks somewhere, it's a list of errands: walk there, do the thing, walk back. Whatever happens at the end of one, like the note going up, is part of the errand. That way the view, the sound and the board all find out at the same time (`simulation/person.ts`).

The whiteboard exists twice. One is painted in the room, and the other is a real page that sits on top of it when you're standing in front (`view/boardSurface.ts`). They both get their sizes from `shared/boardLook.ts`. On a phone you couldn't read the whole board, so there the page version fills the screen and shows one column at a time (the end of `ui/styles/board.css`). You need your finger to scroll it, so you move notes from their menu instead of dragging them.

### Adding something to the shop

1. Put its name, price and kind in `GOODS` in `core/src/shop.ts`, and a little picture in `ui/shop/pictures.ts`.
2. For furniture, add a piece with that `good` in `simulation/pieces.ts`, including what people can do with it, and draw it in `view/room/props`. For a look, draw it in `view/room/looks`. For a pet, put its habits in `simulation/petHabits.ts` and its body in `view/pets`.
3. Add what people think to themselves while they use it in `view/people/mutterings.ts`.

You don't have to do anything for buying it, paying for it, it dropping in from the ceiling, or people walking over to it.

## Adding another tool

It only does T3 Code right now, but you could add something else:

1. Make a folder under `server/src/sources/` that implements `AgentSource` and `AgentCommands`. `sources/demo` is a small example.
2. Add it to `tools` in `main.ts`. It gets whichever half of the room is free, or shares the left one.

## The diagrams

They're generated from `tools/docs`, and every box and step in them is a real folder, file or function. `tests/diagrams.test.ts` fails if one of those is gone, if a new folder isn't in the overview, or if the pictures are out of date. To change one, edit `flows.ts`, `overview.ts` or `scripts.ts` in `tools/docs` and run `npm run docs`.

## Security

The server only listens on 127.0.0.1 and there's no password. `gateway/trust.ts` decides who gets in, and there are two ways:

- From the same computer, on the office's own page. Any website you visit could make your browser connect to 127.0.0.1, so it checks which page is asking.
- From another device through `tailscale serve`, if Tailscale says it's you. When the office starts it asks Tailscale for this computer's name and owner. Tailscale adds who's visiting to every request and strips out anything the visitor put there. Guests, tagged machines and Tailscale Funnel don't get in.

Tailscale passes along whatever address the visitor says it has. So a request that came through it never counts as coming from this computer, even if it says 127.0.0.1.

Other programs on your computer can pretend to be the office's page. They're already running as you though, so they could get to T3 Code anyway.
