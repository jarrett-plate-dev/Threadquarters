# What happens when

These show what the code does when something happens in the office. Read them top to bottom. The colored lines are the different parts of the app, and under each step is the file and function that does it. If you want to know what the parts are, that's in [ARCHITECTURE.md](ARCHITECTURE.md).

1. [An agent has a question for you](#an-agent-has-a-question-for-you)
2. [You start an agent from the whiteboard](#you-start-an-agent-from-the-whiteboard)
3. [An agent starts helpers](#an-agent-starts-helpers)
4. [An agent finishes and recommends something](#an-agent-finishes-and-recommends-something)
5. [You walk up to a desk to listen in](#you-walk-up-to-a-desk-to-listen-in)
6. [An agent goes to the library, the workshop or the lab](#an-agent-goes-to-the-library-the-workshop-or-the-lab)
7. [A picture shows up in a conversation](#a-picture-shows-up-in-a-conversation)
8. [You talk instead of typing](#you-talk-instead-of-typing)
9. [The office starts or reconnects](#the-office-starts-or-reconnects)
10. [You come back after being gone](#you-come-back-after-being-gone)
11. [You call a meeting](#you-call-a-meeting)
12. [You connect your agents](#you-connect-your-agents)
13. [You start a focus timer](#you-start-a-focus-timer)
14. [An agent takes a break](#an-agent-takes-a-break)
15. [You earn coins and spend them](#you-earn-coins-and-spend-them)
16. [You kick somebody through a wall](#you-kick-somebody-through-a-wall)
17. [Two agents get in the ring](#two-agents-get-in-the-ring)

## An agent has a question for you

Finished work and failures go the same way, just with a different color note. If it failed, they yell at the screen first.

![An agent has a question for you](diagrams/flow-needs-you.svg)

## You start an agent from the whiteboard

Everything you do goes the same way up to step 5. After that, a message goes straight to T3 Code, and anything you decide about a recommendation goes to the filing cabinet.

![You start an agent from the whiteboard](diagrams/flow-start-agent.svg)

## An agent starts helpers

![An agent starts helpers](diagrams/flow-helpers.svg)

## An agent finishes and recommends something

![An agent finishes and recommends something](diagrams/flow-recommendations.svg)

## You walk up to a desk to listen in

![You walk up to a desk to listen in](diagrams/flow-listen.svg)

## An agent goes to the library, the workshop or the lab

This doesn't cost anything. It reads the same feed the conversation screen uses and never asks the agent.

![An agent goes to the library, the workshop or the lab](diagrams/flow-work.svg)

## A picture shows up in a conversation

The browser never sees a file path from your computer and can't ask for one. All it gets is a number for each picture.

![A picture shows up in a conversation](diagrams/flow-pictures.svg)

## You talk instead of typing

![You talk instead of typing](diagrams/flow-voice.svg)

## The office starts or reconnects

It does the same thing when T3 Code restarts or the connection drops, so you don't end up with holes in the log.

![The office starts or reconnects](diagrams/flow-opening.svg)

## You come back after being gone

![You come back after being gone](diagrams/flow-away.svg)

## You call a meeting

Nothing gets sent to an agent until step 8. Everything before that is read from what they already did.

![You call a meeting](diagrams/flow-meeting.svg)

## You connect your agents

Steps 1 to 6 happen once per computer, and again when its key runs out.

![You connect your agents](diagrams/flow-connect.svg)

## You start a focus timer

![You start a focus timer](diagrams/flow-timer.svg)

## An agent takes a break

Only leads take breaks. If somebody needs you or failed, they stay at their desk with a hand up.

![An agent takes a break](diagrams/flow-break.svg)

## You earn coins and spend them

![You earn coins and spend them](diagrams/flow-shop.svg)

## You kick somebody through a wall

Moving furniture works the same way from step 5 on. The pistol, throwing a computer and setting a fire work the same way up to step 4 (`simulation/shooting.ts`, `computers.ts` and `blaze.ts`). The only thing that gets saved from those is a broken window.

![You kick somebody through a wall](diagrams/flow-kick.svg)

## Two agents get in the ring

![Two agents get in the ring](diagrams/flow-fight.svg)
