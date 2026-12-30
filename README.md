# Agent Office

A top-down office where your coding agents are people. You walk around, see who is working and on what, answer whoever needs you, and put new agents to work from a whiteboard. T3 Code is the first tool it knows.

![The office at night: the Windows team on the left, the Mac team on the right, a library, a workshop and a lab in front](docs/office.png)

It runs on your own computer, in your browser, and needs no account of its own.

## Start

You need three things on your computer:

- [Node](https://nodejs.org) 24 or newer
- [Git](https://git-scm.com)
- [T3 Code](https://t3.codes), opened at least once

**1. Get the project.** In a terminal:

```
git clone https://github.com/jarrett-plate-dev/agent-office.git
cd agent-office
```

**2. Open the office.**

```
npm start
```

The first time this takes a little longer, because it fetches what it needs. When it says `Agent Office: http://127.0.0.1:4180`, open that address in your browser. The office stays open as long as the terminal does; Ctrl + C closes it.

**3. Look around.** You stand in an empty office. Nobody works here yet, and both doors are locked.

![The first day: an empty office, with a locked door at each end of the back wall](docs/first-day.png)

Walk with W, A, S and D or the arrow keys. The mouse wheel takes you closer or further away.

**4. Let your agents in.** Keep T3 Code open. Click on a door or on any empty desk, or walk there and press E. This opens:

![Connecting: you at a desk, with a button for this computer and a box for the pairing link of another one](docs/connect.png)

| Your agents are | Do this |
|---|---|
| On this computer | Click the red button, **Connect T3 Code on** and the name of your system. That's all: no code and no link |
| On another computer | Run the command it shows over there, and paste the pairing link that comes out. Both computers need Tailscale: [all steps](#the-agents-of-another-computer) |

Your agents come in through the door and sit down on that side of the room. The other side stays free for a second computer, if you have one.

T3 Code makes a key for the office, which can read and steer your threads and nothing else. It lasts 90 days. After that the office says so, and one click makes a new one.

From now on `npm start` is all you need: the office stays connected. For a newer version, run `git pull` first.

### Just looking

`npm run demo` opens the office with two pretend teams, without T3 Code. Nothing in them is real, so you can try everything out. `npm run demo -- empty` starts it on the first day, to try connecting too.

### What stays on your computer

The office only listens on your own computer. The one way in from outside is for [your own phone](#on-your-phone), and only if you set it up. Everything of yours is in the folder `.local/`: your keys, the log, your notes and the filing cabinet. Git leaves that folder alone, so it never ends up on GitHub, also when you share your copy.

### If it doesn't work

| You see | Do this |
|---|---|
| `npm` isn't recognized, or not found | Install [Node](https://nodejs.org), then open a new terminal |
| “Running scripts is disabled on this system” | Windows PowerShell does that. Type `npm.cmd start` instead |
| “Agent Office needs Node 24 or newer” | Get the newest from [nodejs.org](https://nodejs.org), then open a new terminal |
| “Port 4180 is taken” | The office is already open in another terminal. If something else uses that port, take another one: `$env:OFFICE_PORT=4181; npm start` in PowerShell, `OFFICE_PORT=4181 npm start` on a Mac |
| “Can't find T3 Code on this computer” | Open T3 Code's own app once, then try again |
| “The people in agent-office-people don't fit” | You use [people of your own](#other-people), and they are too old for this version. Take that folder and its zip away, and start again |

It was built and is used on Windows, with T3 Code 0.1.16. It should run on a Mac and on Linux too, but nobody has tried that yet.

## In the office

| Where | What you do there |
|---|---|
| A desk | Walk up to it to overhear people. Press E, or click on somebody, for the conversation live, and to ask or answer. It reads like the thread in T3 Code: only you and the lead, with what it mentioned on the way folded away. A button shows its helpers, each on a page of their own. Your own words are on the left, the agent's on the right. A message to somebody who is busy goes straight in, as in T3 Code, and they pick it up at their next step. |
| The big table | Call everybody or one team to a [meeting](#meetings). |
| Whiteboard | You see it with your own eyes. Drag notes between columns, archive them, write new ones, start an agent on one. |
| Filing cabinet | Recommendations and open decisions from agents' final replies: go ahead, put on the board, or dismiss. |
| Logbook, on its stand | Every change and everything you did, kept for good. |
| The clock | Your focus timer: how long, what for, and who needed you in the meantime. The office doesn't ring for you while you focus. |
| The radio, by the couch | A button for each mood, and a search for any other station. It gets quieter as you walk away, and turns itself down when somebody needs you. |
| The poster, by the couch | [Fight night](#jokes). |
| The sign, in front | [The shop](#coins-and-the-shop). |
| Beds, bookcases, benches, the punching bag and so on | Press X to use one yourself. |
| The doors | One for each team. The sign above says how it's going there. Click on a locked one, or press E there, to connect a computer. Then its team comes in. |
| An empty desk | While a side of the room has no team yet, you can connect one at any free computer there, the same way as at its door. |

What people do tells you how it's going:

| You see | It means |
|---|---|
| At a bookcase, or reading at a study desk | Looking something up |
| Sawing, welding or hammering in the workshop | Building: changing files, running a build |
| With a flask or a microscope in the lab, or at the test chamber | Testing |
| Typing at their own desk | Working on something else, or thinking |
| Walking to the board with a note | Needs you: orange for a question, green for finished work, red for a failure |
| A raised hand | The question or the failure is still open |
| Yelling at the screen | It just failed |
| Leaning back | Finished, waiting for you to look |
| At the punching bag, the drawers or the water cooler | A short break. Their work goes on |
| In bed | Finished or idle for more than twenty minutes |
| Crouching at the filing cabinet | Filing its recommendations |
| Somebody asleep, on a dark side of the room | Their computer can't be reached |
| Somebody coming in through a door | A new agent, or a helper on the way to its lead's desk |
| Standing at the lead's desk, talking | A helper is done and reports before leaving |

How many are looking something up, building and testing is on the floor of each area, and in the corner of the screen.

You hear steps, doors and drawers from where you stand, and a chime when somebody starts to need you, also from another tab. M turns the sound off.

The office remembers how close you were, and next time you start from there.

These work from anywhere; H shows all keys:

| Key | Does |
|---|---|
| N | Goes to the agent who has needed you longest, and then to the next |
| Q | A quick note for the board |
| T | The focus timer. It runs on when you close the page, and your phone shows the same time |
| L | The radio |
| O | The shop |
| X | Uses whatever you stand at, or strokes a pet |

![At a desk: what you asked, the answer with a picture in it, and a box to write back](docs/desk.png)

### Pictures

A picture you sent along in T3 Code, or one an agent shows you, stands in the conversation. Click on it to see it large. When an agent on another computer only names a file over there, you see its name.

### Talking instead of typing

Press **Talk** under the message box or on a new note, or Ctrl + Shift + D, and say it. The words appear while you talk. Press Stop to read them over, or Enter to send them right away.

T3 Code on this PC writes it down, with a voice model that runs right here, so your voice doesn't go to the internet. It needs that model once: in T3 Code, open Settings, then Voice, and download a local one. The usual one, Parakeet Unified English, only knows English. The first time, your browser asks whether the office may use the microphone.

### Notes on the board

What moving an agent's note does in T3 Code:

| To | Effect |
|---|---|
| Completed today | Settles the thread: you approve the work |
| Needs you, from a completed column | Opens it again |
| Backlog | Nothing in T3 Code. The office sets it aside until the agent does something new |
| In progress | Opens the conversation, so you can say what to do next |
| Archive | Archives the thread |

On a new note you pick the project, which also says which team it is for, and, if you like, how the agent should work:

| Choice | When you leave it alone |
|---|---|
| Model and effort | T3 Code's own choice for that project |
| Project folder, or a worktree of its own from a branch you pick | The project folder |
| Name of the new branch | It gets a name by itself |

Start an agent on it right away, or keep it for later. The choice stays with the note, so moving it to In progress starts the thread the way you wanted.

### Meetings

![A meeting: everybody at the table, and their reports beside it](docs/meeting.png)

Press E at the big table and call everybody, or only one team. One after another they tell you where they are at, what they are working on, how much is left and what slowed them down. It is read from their work, so it's free and interrupts nobody.

How much is left is an estimate, from an agent's own to-do list or from how long it took before. When there is nothing to go by, it says so.

**Ask them** lets an agent answer in its own words. That happens in a side chat, so its work goes on, but it does cost a short turn for each agent you ask.

### While you were away

Come back after more than half an hour, on any device, and a short list tells you who has a question, who got stuck, who finished and what is new. A click takes you there.

## Make yourself at home

- **Move the furniture.** Walk up to a desk, the couch, a plant or anything else that stands loose and press G. It comes along with you; R turns it. Green means it can stay there, so press E. Red means something is in the way, or somebody couldn't get to a chair any more.
- **Kick somebody out.** Stand next to an agent and press F. They leave through the wall or a window, or hit the whiteboard, and are back on their chair in a moment. Their work goes on as if nothing happened: T3 Code never hears of it.
- **Kick the wall**, with nobody around.
- **Repair it.** Walk to the hole and press R. H has a button for all of them at once, and one that puts all furniture back.

The office keeps your furniture and the holes until you change them.

### Coins and the shop

![The shop, and the office with some of it bought](docs/shop.png)

Your agents earn coins, and you spend them. It's play money, for nothing but fun.

| What brings in coins | How many |
|---|---|
| An agent finishes a turn | 10, and one for each minute it worked, up to 60 |
| You approve finished work | 40 |
| A helper is done | 5 |
| You focus | One a minute |

Walk up to the sign or press O. There is a break room and a garden to build on, furniture they really use, from a treadmill to a golden toilet, five pets, and floors, walls, carpets and desks in other looks. What you bought stays yours, and a look can always be changed back.

In the middle of the workshop they build a rocket. A thousand coins earned, and it takes off.

### Jokes

![Two agents in the ring about tabs or spaces, and everybody around it](docs/fight.png)

| Key | Does |
|---|---|
| P | Takes out your pistol, F fires. Whoever you hit turns out to be a robot, falls to pieces and starts up again on their chair |
| C | Grabs somebody's computer, and F throws it. Best at a window |
| B | Sets a desk on fire. It spreads, people panic, and R puts it out. Otherwise the sprinklers do |
| V | Fight night: pick two agents and what they can't agree on. They really go at it, and the winner is drawn by lot |

![A burning desk, and you next to it](docs/fire.png)

The real agents never notice any of this, and none of it is in the logbook.

## The agents of another computer

The agents of T3 Code on your Mac, or any other computer of yours, work in the same room, on their own side and with their own door. They share the board, the cabinet and the logbook. Once for each computer:

1. Both computers have to be in your Tailscale network. If your policy limits what devices may reach, allow `tcp:443` from this PC to the other computer.
2. On the other computer, with T3 Code open, run

   ```
   t3 pair --tailscale --scope orchestration:read --scope orchestration:operate --label Agent-Office
   ```

3. In the office, click on the locked door or on an empty desk beside it, or walk there and press E. You also get there with H and “Connect another computer”. Paste the pairing link that the command printed, and give that computer a name for the sign over its door. The link works once, for five minutes.

If `t3 pair` says that port 443 already serves something else, another app on that computer uses it. Leave that app alone, add `--tailscale-serve-port 4443` to the command, and allow `tcp:4443` in step 1 instead.

T3 Code gives such a key for 30 days. After that the office says so, and you do steps 2 and 3 again. When the other computer is asleep, its side of the room goes dark, and the office keeps trying until it wakes.

## Other people

Six people come with the project. If you have others, the office takes those instead: put `agent-office-people.zip` next to this README, without unzipping it, and run `npm start` again.

```
agent-office/
├── agent-office-people.zip    <- here
├── docs/
├── packages/
├── package.json
└── README.md
```

To go back, take the zip and the folder `agent-office-people` away. How to make people of your own: [Assets](docs/ASSETS.md).

## On your phone

Through [Tailscale](https://tailscale.com), so nothing is open to the internet. Once, on this PC:

```
tailscale serve --bg --https=4180 http://127.0.0.1:4180
```

If your Tailscale policy limits what devices may reach, allow `tcp:4180` from your phone to this PC. Then start the office; it prints the address for your other devices. It lets you in when you are signed in to Tailscale as the owner of this PC, and nobody else.

Push with your thumb to walk, pinch to zoom, and tap on anything to use it. What has a key gets a button. On the board you swipe between columns and move a note with its Move menu.

If the office doesn't open there: Tailscale has to be on when the office starts, so start the office again. `tailscale serve --https=4180 off` closes this way in.

## Working on it

After the first `npm start`:

```
npm run dev:demo  # server with the pretend teams, restarts on changes (npm run dev for the real one)
npm run dev:web   # the page on http://localhost:5180, updates as you type
npm run check     # types and tests
npm run docs      # draws the pictures in docs/diagrams again
```

| Page | About |
|---|---|
| [Architecture](docs/ARCHITECTURE.md) | The parts, drawn, and what each may use |
| [Flows](docs/FLOWS.md) | Seventeen things that happen in the office, step by step through the code |
| [Scripts](docs/SCRIPTS.md) | What each command and script does, and the settings |
| [Assets](docs/ASSETS.md) | Every movement, where it comes from, and the terms |

## License

[MIT](LICENSE): use it, change it and pass it on as you like, as long as the license text stays with it. The sounds and furniture are CC0 and the fonts are under the Open Font License, so they may go along: [who made what](docs/ASSETS.md#terms).
