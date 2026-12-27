# Architecture

![The parts of the office and what goes between them](diagrams/overview.svg)

What happens comes down from T3 Code to your screen. What you do goes up the other way, always through Actions, so it's in the log before anything happens. Moving furniture, kicking walls and shopping take the same road but aren't logged: the log is about the work. Your voice only fills a text box, so nothing is logged until you send that. The other jokes never leave the page.

- [FLOWS.md](FLOWS.md): the same parts at work, step by step
- [SCRIPTS.md](SCRIPTS.md): what each command and script does
- [ASSETS.md](ASSETS.md): people, movements, furniture and sounds

Three packages. `core` holds the words and rules both sides share: agents, talk and the pictures in it, board, work orders, cabinet, log, meetings, your absence, room, kinds of work, the shop, timer, radio stations and the messages on the socket. `server` and `web` depend on `core` and never on each other. `tests/architecture.test.ts` lists what each folder may import and fails when a file crosses a line.

## Server

It is one process with one SQLite file. Each service has a folder, its own table if it saves something, and announces changes through a `Topic`.

| Folder | Job |
|---|---|
| `agents/` | `Roster`: every agent known and who is in the room. `Switchboard`: which tool to call for a team or an agent. Also the ports a tool implements: `AgentSource` (watching), `AgentCommands` (acting) and `Connector` (letting a team in) |
| `log/` | `OfficeLog`: the audit log. The database refuses to change or delete a line |
| `board/` | `BoardService`: lays out cards and carries out moves. Saves only your notes and what you set aside |
| `cabinet/` | `CabinetService`: reads final replies and files the recommendations in them |
| `talk/` | `DeskListener`: weaves the lead's and helpers' threads into one conversation, only while somebody listens. Also the port for whoever writes down what you say, `Stenographer` |
| `work/` | `WorkWatch`: who is looking something up, who is building and who is testing, read from the last steps in their threads. Only while a page is open, because it reads along with everybody at once |
| `meeting/` | `MeetingService`: how far everybody is, read from their work, and their own words if you ask for those. Keeps answers only while the agent is here |
| `presence/` | `PresenceService`: when you were last here, so it knows when you come back after more than half an hour. The page picks what happened in between |
| `radio/` | `StationFinder`: looks up stations in the Radio Browser. The music itself goes straight to the page |
| `room/` | `RoomService`: what you moved, which walls are broken and which side each team has. Knows nothing about what a piece is or whether it fits; the page decides that |
| `timer/` | `TimerService`: your one timer, and how long you focused. Rings by itself, also after a restart |
| `shop/` | `ShopService`: the purse, what you bought and which look is up. `Payroll`: coins for finished work, for work you signed off and for your focus time. `WageBook`: what has been paid, so nothing pays twice |
| `actions/` | `OfficeActions`: the one door for everything you do. Logs it, does it, logs a failure |
| `gateway/` | Socket, page files, pictures, and the door: only you get in, and only from the office's own page. Decides nothing else |
| `sources/t3/` | The only code that knows T3 Code |
| `sources/demo/` | The pretend teams |

`office.ts` puts the services together. `main.ts` and `demo.ts` choose the tools.

### One team for each computer

A team is one source of agents: one tool on one computer. All teams share the room, the board, the cabinet and the log. Every agent, project, model, note, paper and log line carries the `source` it belongs to, and `shared/teamLook.ts` gives each source its colour.

The services never ask which computer something is on. They ask the `Switchboard` for the commands that belong to an agent or a team.

Each team has a half of the room with its own door: the one where you stood when you connected it, if that was free (`halfFor` in `room/roomService.ts`). It is saved, so nobody moves house after a restart. A half only counts as taken while its team is still connected to the office. A third team shares the left. Each half has its own colour. While a computer can't be reached, its people sleep on their desks and their half is dark.

A new office has no team at all. The door of a side without a team is locked, and that is where you connect one, or at a free desk on that side (`isFree` in `simulation/officeSimulation.ts`). What the screen for it says about T3 Code comes from the server, in the `ConnectGuide`, so the page itself knows no tool by name.

`sources/t3/t3Computers.ts` knows the computers. For this PC, T3's own command line makes the key (`officeKey.ts`), and it is kept in `.local/t3-token` for 90 days. The others come in through a pairing link; their addresses and keys are in `.local/computers.json`. T3's own name for that computer (`environmentId`) is kept with it, so another computer can't take its place by having the same name, and none comes in twice. Such a key lasts 30 days. Neither can be renewed, so after that the office asks you to connect again.

### Decisions worth knowing

- **The timer lives on the server.** So it goes on when you close the page, and rings on your phone too.
- **The roster starts from the log.** Each roster line carries the agent as it was afterwards. After a restart the office compares that with what the tool reports, so changes made while it was closed get a line too, with both times.
- **A lead's card is never stored.** Its column follows from the agent's state (`core/board.ts`), so the board can't disagree with the office. The browser uses the same rules to refuse a move before sending it.
- **Recommendations are found by rules, not by a model.** That is free and repeatable, and it can miss an unusual wording.
- **A meeting costs nothing until you ask.** The report is read from the thread's history: its to-do list, what failed, how long it waited for you. How much is left is worked out from that list or from how long earlier turns took (`core/meeting.ts`), and it says so when it can't tell.
- **“Ask them” uses a side chat.** T3 opens a second conversation that knows the first. So the agent isn't interrupted, and the question doesn't end up in its thread. It is archived afterwards.
- **T3 Code writes down what you say.** Browsers can do that too, but not all of them, and most send your voice to a company to do it. T3 has a voice model on this PC already, so the sound goes no further than that. It is always the T3 on this PC, also for a message to an agent on another computer.
- **What you say goes into the running turn.** A message to a busy agent is sent the way T3's own page sends it, to steer. The agent picks it up at its next step; it doesn't wait until the agent is done (`sources/t3/dispatch.ts`).
- **You read the thread, not the helpers.** The talk screen shows what you and the lead say to each other, the way T3 Code does. What the lead mentions on the way to an answer is folded away, and so is everything helpers write; there is a page for each of them (`ui/talk/helpers.tsx`).
- **What somebody is busy with is read, not asked.** Each step in a thread is one of three kinds of work, or none. For a command that takes some reading of the command line (`agents/workOfCommand.ts`). What most of the last six steps were decides, so one look in a file doesn't send a builder to the library.
- **Coins are for what gets done, not for how much is said.** A finished turn pays by its minutes up to a limit, your signature pays most, and a failure pays nothing (`shop/payroll.ts`). It buys looks, furniture, pets and rooms, never anything that changes how an agent works.
- **The page asks for a picture by number, never by path.** The `Album` of a team hands out the numbers, one for each picture that somebody showed. The server then reads the file, looks whether it really is a picture, and sends it along with an order to the browser not to run anything in it. On another computer only pictures you sent along can be shown: the office's key doesn't let it read files there.
- **T3's live feed has no public documentation.** Everything read from it is checked in `sources/t3/wire.ts`. If a T3 update changes the feed, the office says so on screen, and that file is where to fix it. Asking, starting and signing off go over the same line, because T3's command line can only reach the T3 on its own computer.

## Web

| Folder | Job |
|---|---|
| `link/` | The socket, and a store with what the server last said |
| `simulation/` | Who sits where, who walks where, what you bump into, and who flies through which wall. No 3D and no page, so tests can run it |
| `view/` | Draws the simulation with three.js. Never moves anybody |
| `sound/` | Listens to the simulation: steps, doors, paper, a drawer, a crash. Rings when somebody starts to need you and when your timer is over. Plays the radio, quieter the further away you are |
| `ui/` | The screens, in Preact. They read the store and send actions |
| `input/` | The keyboard, your thumb on a touch screen, and your microphone |
| `shared/` | Colours and words used by both `view/` and `ui/` |
| `wiring/` | Ties the others together, one file for each thing: people, teams, meetings, fights, hands, the radio, the browser tab |

`main.tsx` starts them and runs the frames. Only it and `wiring/` know every part.

### Inside the simulation

`OfficeSimulation` is what the others talk to. Behind it are these parts:

| File | Holds |
|---|---|
| `staff.ts` | The agents as people: who comes, goes, brings a note, reports to a lead, sits in your meeting or watches a fight |
| `you.ts` | You: walking, bumping into things, what your hands are doing |
| `facilities.ts` | Everything you can do something at, and who is there: bookcases, workbenches, the lab, beds, the punching bag |
| `breaks.ts` | When somebody gets up from their desk for no good reason, and what for |
| `menagerie.ts` | The pets, and what they get up to (`petHabits.ts`) |
| `interior.ts` | Where the furniture stands, the way around it, what you bought, and the piece in your arms |
| `mischief.ts` | Kicks, flights, broken walls and repairs |
| `shooting.ts` | Your pistol, and whoever falls to pieces |
| `computers.ts` | Computers in your arms, in the air and in bits |
| `blaze.ts` | Which desks burn, how it spreads, and the sprinklers |
| `fightNight.ts` | One fight, from the ring that lands to the last count. `blows.ts` decides beforehand who wins and how, `footwork.ts` where the two stand for it, and `fightMoves.ts` says what each move does |

What you do to somebody is a `Mishap` (`mishap.ts`): a flight, a meltdown or a place in the ring. While it lasts it decides where they are and what they look like. Afterwards they pick up where they were.

Where somebody belongs is worked out anew each time something changes, in this order: where you called them, a break, the place for their kind of work, their own desk (`staff.ts`). A break never starts while they need you or you talk to them.

`floorPlan.ts` is what is built in: walls, doors, windows, board, cabinets. How far the room reaches to the front depends on what you bought, and `walls.ts` knows it. `pieces.ts` is what can move: every piece with its size, its first place and what somebody can do there. The view draws both from there; a piece without a model in `furniture.glb` is made in `view/room/props`. A change of furniture gives a new `Layout` (`furniture.ts`), with new seats, and everybody walks to theirs.

What lasts is state you can read, like who sits where. What is over in a moment, a hit or a breaking wall, is a `Happening`. `main.tsx` takes them once a frame and hands them to the view, the sound and the server.

Your own changes to the room show at once and are sent afterwards (`wiring/hands.ts`). When the server refuses one, the room goes back to how the server knows it.

A person's trips are a list of errands: walk there, do this, walk back. What happens at the end of one, such as the note being up, is part of the errand, so the view, the sound and the board all learn it at the same moment (`simulation/person.ts`).

On a small screen the whole board would be unreadable. There the page version comes off the wall and fills the screen, one column after the other (the end of `ui/styles/board.css`). A finger scrolls it, so notes move with their menu instead of by dragging.

The whiteboard exists twice, painted in the room and as a real page hung over it once you stand in front (`view/boardSurface.ts`). Both take their sizes from `shared/boardLook.ts`.

### Something new for the shop

1. Its name, price and kind in `GOODS` in `core/src/shop.ts`, and a little picture in `ui/shop/pictures.ts`.
2. Furniture: a piece with that `good` in `simulation/pieces.ts`, with what somebody can do there, and a drawing in `view/room/props`. A look: a drawing in `view/room/looks`. A pet: its habits in `simulation/petHabits.ts` and a body in `view/pets`.
3. What goes through somebody's head at it, in `view/people/mutterings.ts`.

The rest follows: buying, paying, falling from the ceiling, walking there.

## Adding another tool

1. A folder under `server/src/sources/` that implements `AgentSource` and `AgentCommands`. `sources/demo` is the small example.
2. Add it to the `tools` in `main.ts`. It gets the half of the room that is free, or shares the left.

## The drawings

They are made from `tools/docs`, and every box and step names a real folder, file or function. `tests/diagrams.test.ts` fails when one of those is gone, when a new folder is missing from the overview, or when the pictures are older than their source. After a change: edit `tools/docs/flows.ts`, `overview.ts` or `scripts.ts`, then `npm run docs`.

## Safety

The server listens on 127.0.0.1 only and has no password. `gateway/trust.ts` decides who gets in, and there are two ways:

- **On this PC**, from the office's own page. A website you visit can also make your browser connect to 127.0.0.1, so the page's address is checked.
- **On another device, through `tailscale serve`**, when Tailscale says it is you. At the start the office asks Tailscale for this PC's name and owner. Tailscale adds who is visiting to each request and removes what a visitor wrote there. Guests, tagged machines and Tailscale Funnel don't get in.

Tailscale passes on whatever address a visitor claims. A request that was passed on therefore never counts as coming from this PC, even when it says 127.0.0.1.

Other programs on this PC can pretend to be the office's page. They run as you and could reach T3 Code anyway.
