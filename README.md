# Threadquarters

I run my coding agents in [T3 Code](https://t3.codes) and I wanted to actually watch them work, so I built them an office. Every thread gets its own person at a desk. I can walk around, see what everybody's doing, answer whoever's stuck, and start new agents from a whiteboard. I can also drop kick them through a wall.

![The office with a Windows team on the left and a Mac team on the right](docs/office.png)

It runs on your own computer, in your browser. T3 Code is the only thing it works with right now.

## Getting started

You need:

- [Node](https://nodejs.org) 24 or newer
- [Git](https://git-scm.com)
- [T3 Code](https://t3.codes), and you have to have opened it at least once

Then run this in a terminal:

```
git clone https://github.com/jarrett-plate-dev/Threadquarters.git
cd Threadquarters
npm start
```

The first time takes a little longer because it has to install everything. When you see `Threadquarters: http://127.0.0.1:4180`, open that in your browser. Leave the terminal open while you use it. Ctrl + C shuts it down.

You start out in an empty office with both doors locked.

![What you see the first time you open it](docs/first-day.png)

Walk around with WASD or the arrow keys, and zoom with the mouse wheel. To get your agents in, make sure T3 Code is open, then click on one of the doors or walk up to it and press E. The empty desks work too. You'll get this:

![The connect screen](docs/connect.png)

If T3 Code is on the same computer, just hit the red button. There's no code to copy. If it's on a different computer you need a pairing link, and I explain that [further down](#connecting-another-computer).

Your agents walk in and sit down on the side you picked. The other side is for a second computer. I've got my Windows PC on one side and my Mac on the other.

After that it's just `npm start`, it stays connected. T3 Code makes you connect again after 90 days, and the office will tell you when that happens. To get a newer version, run `git pull` and start it again.

If you want to mess around with it before connecting anything, run `npm run demo`. That fills the office with fake agents. `npm run demo -- empty` starts you in the empty office instead, so you can try connecting too.

### What it has access to

When you connect, T3 Code gives the office a key that can read and control your threads. That's all the key can do. The office only listens on your own computer, so nobody else can get to it. The only way in from another device is if you set it up [for your phone](#on-your-phone), and even then it only lets you in.

Your keys, notes and history are saved in the `.local` folder. Git ignores that folder, so you won't push it by accident.

### If something's not working

| What you see | What to do |
|---|---|
| `npm` isn't recognized or can't be found | Install [Node](https://nodejs.org) and open a new terminal |
| "Running scripts is disabled on this system" | That's PowerShell. Use `npm.cmd start` instead |
| "Threadquarters needs Node 24 or newer" | Update [Node](https://nodejs.org) and open a new terminal |
| "Port 4180 is taken" | You probably already have the office open in another terminal. If something else is using the port, pick a different one: `$env:OFFICE_PORT=4181; npm start` in PowerShell, or `OFFICE_PORT=4181 npm start` on a Mac |
| "Can't find T3 Code on this computer" | Open the T3 Code app once and try again |
| "The people in threadquarters-people don't fit" | Your [custom people](#using-different-people) are too old for this version. Delete that folder and the zip, then start it again |

I built this on Windows and that's where I use it, with T3 Code 0.1.16. It should work on Mac and Linux too, but I haven't tried running it there.

## What you can do in there

Press H in the office to see all the keys.

Walk up to somebody to hear what they're saying, and press E or click on them to open the thread. You can read it and reply right there. If they're in the middle of something your message still goes straight in, same as in T3 Code. Their helpers get separate pages so they don't clutter up the conversation.

![Talking to an agent at their desk](docs/desk.png)

The rest of the room:

- The whiteboard has a sticky note for every thread. You can move them around, archive them, or write a new one and start an agent on it.
- When an agent finishes and recommends something, it ends up in the filing cabinet so you can go through it later.
- The big table is for meetings.
- The logbook has everything that happened and everything you did.
- The clock is a focus timer. The office won't ding at you while it's running.
- There's a radio by the couch. It gets quieter when you walk away or when somebody needs you.

These keys work from anywhere:

| Key | What it does |
|---|---|
| N | Go to whoever's been waiting on you the longest |
| Q | Write a quick note for the board |
| T | Focus timer |
| L | Radio |
| O | Shop |
| X | Use whatever's next to you, or pet the dog |
| M | Mute |

You can usually tell how things are going by looking around:

| If they're | It means |
|---|---|
| In the library | They're looking something up |
| In the workshop | They're changing files or running a build |
| In the lab | They're testing |
| Typing at their desk | They're working on something else, or thinking |
| Walking a note to the board | They need you. Orange is a question, green is finished, red is a failure |
| Holding a hand up | They're still waiting on an answer, or stuck on an error |
| Yelling at their screen | Something just failed |
| Leaning back | They're done and waiting for you to check it |
| In bed | They haven't had anything to do for 20 minutes |
| Asleep at their desk with the lights off | The office can't reach that computer |

New agents come in through the door. So do helpers, and they go to the desk of whoever called them. If you see somebody at the punching bag or the water cooler, that's just for looks. They're still working.

If you're gone for more than half an hour, you get a short list of what you missed when you come back.

### The whiteboard

Moving an agent's note does this in T3 Code:

| Move it to | What happens |
|---|---|
| Completed today | Settles the thread, so you're signing off on the work |
| Needs you | Opens it back up |
| Backlog | Nothing in T3 Code. It just sits there until the agent does something new |
| In progress | Opens the conversation so you can tell them what's next |
| Archive | Archives the thread |

When you write a new note you pick the project. You can also pick the model, the effort, and whether it gets its own worktree. If you don't, it uses whatever T3 Code would. Start it right away or leave it on the board for later.

### Meetings

![Everybody at the table](docs/meeting.png)

Press E at the big table and call everybody, or just one team. They go around and tell you what they're working on, how much is left and what slowed them down. That comes from what's already in their threads, so it doesn't cost anything or interrupt them. How much is left is a guess.

If you want to hear it from the agent, hit "Ask them". That opens a side chat so they can keep working, but it does use a short turn for each agent.

### Talking instead of typing

Hit Talk or press Ctrl + Shift + D and just say it. Press Enter to send it, or Stop if you want to read it first.

This uses the voice model in T3 Code on your own computer, so your voice doesn't get sent anywhere online. You have to download one first, in T3 Code under Settings > Voice. The default one is Parakeet, and it only does English.

## The dumb stuff

None of this touches your real agents. They have no idea it's happening.

![Two agents fighting about tabs or spaces](docs/fight.png)

| Key | What it does |
|---|---|
| F | Kick somebody through the wall. They're back in their chair a second later. If nobody's around you kick the wall |
| P | Pull out a pistol, and F shoots it. Turns out they're all robots |
| C | Grab somebody's computer, and F throws it. Try it next to a window |
| B | Set a desk on fire. R puts it out |
| V | Fight night. Pick two agents and something for them to argue about |
| G | Pick up furniture and move it. R turns it, E puts it down |
| R | Fix the wall you just broke |

![A desk on fire](docs/fire.png)

Agents also earn coins when they finish something, and you get some for signing off on work and for focus time. You can spend them in the shop on a break room, a garden, pets, a golden toilet, stuff like that. It's all play money.

![The shop](docs/shop.png)

There's a rocket in the workshop too. It takes off every time you've earned another 1,000 coins.

## Connecting another computer

I use this for my Mac. Its agents show up in the same room, on their own side.

1. Put both computers on [Tailscale](https://tailscale.com). If you have access rules set up there, let the computer with the office on it reach the other one on `tcp:443`.
2. Open T3 Code on the other computer and run this in a terminal there:

   ```
   t3 pair --tailscale --scope orchestration:read --scope orchestration:operate --label Threadquarters
   ```

3. Click on the locked door in the office and paste in the link you got. Give the computer a name and connect it. The link only works once and it expires after five minutes.

If it says port 443 is already being used, add `--tailscale-serve-port 4443` to the command and allow `tcp:4443` instead. I had to do that on my Mac.

T3 Code only lets this one last 30 days, then you do steps 2 and 3 again. If the other computer goes to sleep, its side of the room goes dark until it's back.

## On your phone

This goes through [Tailscale](https://tailscale.com) too, so you're not opening anything up to the internet. Run this once on the computer the office is on:

```
tailscale serve --bg --https=4180 http://127.0.0.1:4180
```

If you have access rules, let your phone reach this computer on `tcp:4180`. Then restart the office and it'll print the address to open on your phone. It only lets you in if you're signed in to Tailscale with the same account that owns the computer.

Drag with your thumb to walk, pinch to zoom, and tap on things to use them.

If it won't load, make sure Tailscale was already running when you started the office. To turn it off again, run `tailscale serve --https=4180 off`.

## Using different people

If you have a `threadquarters-people.zip`, put it in this folder next to the README and run `npm start` again. You don't have to unzip it. To go back to the normal ones, delete the zip and the `threadquarters-people` folder.

If you want to make your own, look at [docs/ASSETS.md](docs/ASSETS.md).

## Working on the code

Run `npm start` once first so everything's installed.

```
npm run dev:demo  # the server with fake agents, restarts when you change something
npm run dev:web   # the page, on http://localhost:5180
npm run check     # types and tests
npm run docs      # redraws the diagrams
```

Use `npm run dev` instead of `dev:demo` if you want your real agents.

- [Architecture](docs/ARCHITECTURE.md) is how it's put together
- [Flows](docs/FLOWS.md) is what the code does when something happens in the office
- [Scripts](docs/SCRIPTS.md) has the commands and settings
- [Assets](docs/ASSETS.md) has the people, animations, furniture and sounds

## License

[MIT](LICENSE), so do what you want with it. Just keep the license file in there. The sounds and furniture are CC0 and the fonts are Open Font License. The full list is [here](docs/ASSETS.md#terms).
