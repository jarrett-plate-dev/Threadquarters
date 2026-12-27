# How work goes through the office

Read from top to bottom. A step stands in the lane of the part that does it, and under it is the file and the function. The parts themselves are in [ARCHITECTURE.md](ARCHITECTURE.md).

1. [An agent has a question for you](#an-agent-has-a-question-for-you)
2. [You put an agent to work from the whiteboard](#you-put-an-agent-to-work-from-the-whiteboard)
3. [An agent brings in helpers](#an-agent-brings-in-helpers)
4. [An agent finishes and recommends something](#an-agent-finishes-and-recommends-something)
5. [You walk up to a desk to listen in](#you-walk-up-to-a-desk-to-listen-in)
6. [An agent goes to the library, the workshop or the lab](#an-agent-goes-to-the-library-the-workshop-or-the-lab)
7. [Somebody shows a picture](#somebody-shows-a-picture)
8. [You talk instead of typing](#you-talk-instead-of-typing)
9. [The office opens, or finds its way back](#the-office-opens-or-finds-its-way-back)
10. [You come back after a while](#you-come-back-after-a-while)
11. [You call a meeting](#you-call-a-meeting)
12. [You connect your agents](#you-connect-your-agents)
13. [You focus for a while](#you-focus-for-a-while)
14. [Somebody has had enough for a moment](#somebody-has-had-enough-for-a-moment)
15. [The office earns, and you spend it](#the-office-earns-and-you-spend-it)
16. [You kick somebody through a wall](#you-kick-somebody-through-a-wall)
17. [Two of them settle it in the ring](#two-of-them-settle-it-in-the-ring)

## An agent has a question for you

Finished work and a failure go the same way, with a note in another colour. Somebody who failed yells at the screen first.

![An agent has a question for you](diagrams/flow-needs-you.svg)

## You put an agent to work from the whiteboard

Every action takes this road up to step 5. An ask goes from there straight to T3 Code; a decision about advice goes to the filing cabinet.

![You put an agent to work from the whiteboard](diagrams/flow-start-agent.svg)

## An agent brings in helpers

![An agent brings in helpers](diagrams/flow-helpers.svg)

## An agent finishes and recommends something

![An agent finishes and recommends something](diagrams/flow-recommendations.svg)

## You walk up to a desk to listen in

![You walk up to a desk to listen in](diagrams/flow-listen.svg)

## An agent goes to the library, the workshop or the lab

Reading costs nothing: it is the same feed the talk screen uses, and no agent is asked anything.

![An agent goes to the library, the workshop or the lab](diagrams/flow-work.svg)

## Somebody shows a picture

The browser never sees a path on your disk and can't ask for one. It only gets a number for each picture.

![Somebody shows a picture](diagrams/flow-pictures.svg)

## You talk instead of typing

![You talk instead of typing](diagrams/flow-voice.svg)

## The office opens, or finds its way back

The same steps run when T3 Code restarts or the connection drops, so nothing is missing from the log.

![The office opens, or finds its way back](diagrams/flow-opening.svg)

## You come back after a while

![You come back after a while](diagrams/flow-away.svg)

## You call a meeting

Up to step 7 nothing is sent to an agent: it is all read from what they did.

![You call a meeting](diagrams/flow-meeting.svg)

## You connect your agents

Steps 1 to 6 happen once for each computer, and again when its key has run out.

![You connect your agents](diagrams/flow-connect.svg)

## You focus for a while

![You focus for a while](diagrams/flow-timer.svg)

## Somebody has had enough for a moment

Only leads take breaks. Whoever needs you or has failed stays at their desk with a hand up.

![Somebody has had enough for a moment](diagrams/flow-break.svg)

## The office earns, and you spend it

![The office earns, and you spend it](diagrams/flow-shop.svg)

## You kick somebody through a wall

Furniture goes the same way from step 5 on: you put it down, and the room remembers it. The pistol, a thrown computer and a fire take the same road up to step 4 (`simulation/shooting.ts`, `computers.ts` and `blaze.ts`). Of those only a broken window is kept.

![You kick somebody through a wall](diagrams/flow-kick.svg)

## Two of them settle it in the ring

![Two of them settle it in the ring](diagrams/flow-fight.svg)
