# People, movements, furniture and sounds

You need this page to change how people look or move, or to add a sound. To use the office you need none of it.

| What | Where | In the repository |
|---|---|---|
| Six simple people with all their movements | `packages/web/public/people` | Yes |
| Six more lifelike ones, from Mixamo | `agent-office-people/` | No, their terms keep them out of it. When this folder is there, the office takes them instead of the simple ones |
| Furniture | `packages/web/public/models/furniture.glb` | Yes |
| Sounds | `packages/web/public/sounds` | Yes |

## Making them again

People and furniture need [Blender](https://www.blender.org) 5.3, sounds need Python and [ffmpeg](https://ffmpeg.org). On Windows Python is called `py`.

```
blender -b --factory-startup --python tools/assets/build_people.py -- simple packages/web/public/people docs/moves daniel
blender -b --factory-startup --python tools/assets/build_people.py -- simple packages/web/public/people
blender -b --factory-startup --python tools/assets/build_people.py -- mixamo agent-office-people
blender -b --factory-startup --python tools/assets/build_furniture.py -- packages/web/public/models
python3 -I tools/assets/build_sounds.py packages/web/public/sounds
```

The first line builds one person and draws the strips below, to look a change over. The second builds all six, from nothing but the scripts. The third builds the ones from Mixamo, and needs the downloads below.

After a change to a movement, build both sets, or people from the older one don't fit any more. To take the ones from Mixamo to another computer of yours, make a zip in PowerShell or in a Mac's Terminal, and put it next to the README there:

```
cd agent-office-people
tar -a -cf ../agent-office-people.zip *
```

### What to download first

Nothing, for the simple people. For the rest, each kind has its own folder in `asset-sources/`, which git leaves alone:

| Folder in `asset-sources/` | What goes in | From |
|---|---|---|
| `mixamo/` | See below | [Mixamo](https://www.mixamo.com), with an Adobe account |
| `kenney/` | `kenney_impact-sounds.zip`, `kenney_interface-sounds.zip` and `kenney_rpg-audio.zip`, still zipped | [Kenney](https://kenney.nl/assets) |
| `quaternius-house/` | The FBX files of the Ultimate House Interior Pack | [Quaternius](https://quaternius.com) |
| `quaternius-guns/` | `Revolver_2.fbx` from the Ultimate Gun Pack | [Quaternius](https://quaternius.com) |

If you keep them somewhere else, name the folders in `.local/asset-folders.json`. What isn't in there comes from `asset-sources/`:

```json
{ "mixamo": ["E:/Downloads/Mixamo", "E:/Downloads/More"], "kenney": ["E:/Sounds"] }
```

From Mixamo take FBX, characters in their T-pose and movements at 30 frames a second. The names have to be exactly these.

| Folder | Files |
|---|---|
| `mixamo/Characters/` | `Remy`, `Ch12_nonPBR`, `Ch22_nonPBR`, `Ch23_nonPBR`, `Ch31_nonPBR`, `Ch41_nonPBR` |
| `mixamo/` | `Idle`, `Pointing`, `Looking Through Files Low`, `Yelling Out`, `Boxing`, `Punch Combo`, `Hook`, `Punch To Elbow Combo`, `Side Kick`, `Mma Kick`, `Roundhouse Kick`, `Flip Kick`, `Kicking 2`, `Surprise Uppercut`, `Surprise Uppercut (1)`, `Head Hit`, `Receiving An Uppercut`, `Right Block`, `Dodging`, `Knocked Out`, `Getting Hit Backwards` |

## Movements

Each strip is one clip, from left to right, done by Daniel, one of the simple people. All of theirs are made by hand. Those from Mixamo do some of them as a recording, and then the table names it.

| Movement | When you see it | Where it comes from |
|---|---|---|
| **run**<br><img src="moves/daniel/run.png" width="330" alt=""> | You, walking around | Made by hand |
| **walk**<br><img src="moves/daniel/walk.png" width="330" alt=""> | Everybody else | Made by hand |
| **carry**<br><img src="moves/daniel/carry.png" width="330" alt=""> | Taking a note to the board or a paper to the cabinet | Made by hand |
| **post**<br><img src="moves/daniel/post.png" width="330" alt=""> | Putting the note up | Made by hand, or Mixamo: Pointing |
| **file**<br><img src="moves/daniel/file.png" width="330" alt=""> | Filing advice in the bottom drawer | Made by hand, or Mixamo: Looking Through Files Low, with the long middle cut out |
| **talk**<br><img src="moves/daniel/talk.png" width="330" alt=""> | A helper telling its lead how it went | Made by hand |
| **yell**<br><img src="moves/daniel/yell.png" width="330" alt=""> | Somebody whose work just failed | Made by hand, or Mixamo: Yelling Out, on a chair |
| **drink**<br><img src="moves/daniel/drink.png" width="330" alt=""> | Coffee, now and then | Made by hand |
| **stretch**, **stretch-seated**<br><img src="moves/daniel/stretch.png" width="165" alt=""><img src="moves/daniel/stretch-seated.png" width="165" alt=""> | Now and then, you as well when you stand still | Made by hand |
| **stand**<br><img src="moves/daniel/stand.png" width="230" alt=""> | Nothing to do | Made by hand |
| **sit**<br><img src="moves/daniel/sit.png" width="330" alt=""> | Idle | Made by hand |
| **type**<br><img src="moves/daniel/type.png" width="330" alt=""> | Working | Made by hand, finger by finger, for the height and place of the keyboard |
| **raise-hand**<br><img src="moves/daniel/raise-hand.png" width="330" alt=""> | Has a question or failed, back at the desk | Made by hand |
| **lean-back**<br><img src="moves/daniel/lean-back.png" width="330" alt=""> | Finished, waiting for you to look | Made by hand |
| **dropkick**<br><img src="moves/daniel/dropkick.png" width="330" alt=""> | You, kicking somebody out | Made by hand |
| **kick**<br><img src="moves/daniel/kick.png" width="330" alt=""> | You, kicking the wall | Made by hand |
| **tumble**<br><img src="moves/daniel/tumble.png" width="330" alt=""> | Whoever is in the air | Made by hand |
| **splat**<br><img src="moves/daniel/splat.png" width="330" alt=""> | Flat against the whiteboard, sliding down | Made by hand |
| **dizzy**<br><img src="moves/daniel/dizzy.png" width="330" alt=""> | Back on the chair | Made by hand |
| **hammer**<br><img src="moves/daniel/hammer.png" width="330" alt=""> | You, repairing the wall | Made by hand |
| **hold**<br><img src="moves/daniel/hold.png" width="330" alt=""> | You, with furniture in your arms | Made by hand |
| **haul**<br><img src="moves/daniel/haul.png" width="330" alt=""> | You, walking with it | Made by hand |
| **report**<br><img src="moves/daniel/report.png" width="330" alt=""> | Somebody telling you in a meeting how it's going | Made by hand: **talk**, on a chair |
| **sleep**<br><img src="moves/daniel/sleep.png" width="330" alt=""> | Somebody whose computer can't be reached | Made by hand |
| **aim**<br><img src="moves/daniel/aim.png" width="330" alt=""> | You, with the pistol out | Made by hand |
| **prowl**<br><img src="moves/daniel/prowl.png" width="330" alt=""> | You, walking with it | Made by hand |
| **shoot**<br><img src="moves/daniel/shoot.png" width="330" alt=""> | You, pulling the trigger | Made by hand |
| **glitch**, **glitch-seated**<br><img src="moves/daniel/glitch.png" width="165" alt=""><img src="moves/daniel/glitch-seated.png" width="165" alt=""> | Whoever you hit, just before they fall apart | Made by hand |
| **reboot**<br><img src="moves/daniel/reboot.png" width="330" alt=""> | Starting up again on the chair | Made by hand |
| **guard**<br><img src="moves/daniel/guard.png" width="330" alt=""> | In the ring, between two blows | Made by hand, or Mixamo: Boxing |
| **one-two**<br><img src="moves/daniel/one-two.png" width="330" alt=""> | In the ring | Made by hand, or Mixamo: Punch Combo |
| **body-hook**<br><img src="moves/daniel/body-hook.png" width="330" alt=""> | In the ring | Made by hand, or Mixamo: Hook |
| **uppercut**<br><img src="moves/daniel/uppercut.png" width="330" alt=""> | In the ring | Made by hand, or Mixamo: the first half of Punch To Elbow Combo |
| **elbow**<br><img src="moves/daniel/elbow.png" width="330" alt=""> | In the ring | Made by hand, or Mixamo: the second half of it |
| **side-kick**<br><img src="moves/daniel/side-kick.png" width="330" alt=""> | In the ring | Made by hand, or Mixamo: Side Kick |
| **high-kick**<br><img src="moves/daniel/high-kick.png" width="330" alt=""> | In the ring | Made by hand, or Mixamo: Mma Kick |
| **slip**<br><img src="moves/daniel/slip.png" width="330" alt=""> | A fist that misses | Made by hand, or Mixamo: Right Block |
| **duck**<br><img src="moves/daniel/duck.png" width="330" alt=""> | A high kick that misses | Made by hand, or Mixamo: Dodging |
| **struck**<br><img src="moves/daniel/struck.png" width="330" alt=""> | A fist, an elbow or a foot in the face | Made by hand, or Mixamo: Head Hit |
| **winded**<br><img src="moves/daniel/winded.png" width="330" alt=""> | A hook in the stomach | Made by hand |
| **reeling**<br><img src="moves/daniel/reeling.png" width="330" alt=""> | An uppercut or a side kick | Made by hand, or Mixamo: Receiving An Uppercut |
| **roundhouse**<br><img src="moves/daniel/roundhouse.png" width="330" alt=""> | The end of a fight | Made by hand, or Mixamo: Roundhouse Kick |
| **flip-kick**<br><img src="moves/daniel/flip-kick.png" width="330" alt=""> | The end of a fight | Made by hand, or Mixamo: Flip Kick |
| **spin-kick**<br><img src="moves/daniel/spin-kick.png" width="330" alt=""> | The end of a fight | Made by hand, or Mixamo: Kicking 2 |
| **rising-uppercut**<br><img src="moves/daniel/rising-uppercut.png" width="330" alt=""> | The end of a fight | Made by hand, or Mixamo: Surprise Uppercut |
| **knocked-out**<br><img src="moves/daniel/knocked-out.png" width="330" alt=""> | Going down after a roundhouse or a flip kick | Made by hand, or Mixamo: Knocked Out |
| **flung**<br><img src="moves/daniel/flung.png" width="330" alt=""> | Going down after a spin kick | Made by hand, or Mixamo: Getting Hit Backwards |
| **launched**<br><img src="moves/daniel/launched.png" width="330" alt=""> | Going down after a rising uppercut | Made by hand, or Mixamo: the other half of Surprise Uppercut |
| **victory**<br><img src="moves/daniel/victory.png" width="330" alt=""> | Being right | Made by hand |
| **cheer**<br><img src="moves/daniel/cheer.png" width="330" alt=""> | Everybody around the ring | Made by hand |
| **panic**<br><img src="moves/daniel/panic.png" width="330" alt=""> | Whose desk is on fire | Made by hand: **run**, with both arms in the air |
| **heave**<br><img src="moves/daniel/heave.png" width="330" alt=""> | You, throwing a computer | Made by hand |
| **extinguish**<br><img src="moves/daniel/extinguish.png" width="330" alt=""> | You, putting out a fire | Made by hand |
| **browse**<br><img src="moves/daniel/browse.png" width="330" alt=""> | At a bookshelf: pulls a book out, looks into it, puts it back | Made by hand |
| **study**<br><img src="moves/daniel/study.png" width="330" alt=""> | Reading at a table | Made by hand |
| **forge**<br><img src="moves/daniel/forge.png" width="330" alt=""> | At a workbench, with a hammer | Made by hand |
| **saw**<br><img src="moves/daniel/saw.png" width="330" alt=""> | At a workbench, with a saw | Made by hand |
| **weld**<br><img src="moves/daniel/weld.png" width="330" alt=""> | At a workbench or the rocket, an arm before the face against the sparks | Made by hand |
| **operate**<br><img src="moves/daniel/operate.png" width="330" alt=""> | At anything with buttons | Made by hand |
| **mix**<br><img src="moves/daniel/mix.png" width="330" alt=""> | At a lab bench, with a flask and a glass | Made by hand |
| **peer**<br><img src="moves/daniel/peer.png" width="330" alt=""> | At a lab bench, over the microscope | Made by hand |
| **sip**<br><img src="moves/daniel/sip.png" width="330" alt=""> | At the water cooler | Made by hand |
| **lie**<br><img src="moves/daniel/lie.png" width="330" alt=""> | On a bed | Made by hand |
| **dance**<br><img src="moves/daniel/dance.png" width="330" alt=""> | On the dance floor | Made by hand |
| **shuffle**<br><img src="moves/daniel/shuffle.png" width="330" alt=""> | On the dance floor, as a robot | Made by hand |
| **push-ups**<br><img src="moves/daniel/push-ups.png" width="330" alt=""> | On the gym mat | Made by hand |
| **salute**<br><img src="moves/daniel/salute.png" width="330" alt=""> | Before the statue | Made by hand |
| **stroke**<br><img src="moves/daniel/stroke.png" width="330" alt=""> | Down on one knee, with a pet | Made by hand |

### How they are made

| File in `tools/assets/people` | Holds |
|---|---|
| `clips.py` | The list: each clip's name, seconds and how it's made. For a recording, which part of it and how fast. Turns all of them into the same sort of clip |
| `moves.py` | Movements made by hand, moment by moment: where the hips, hands and feet are |
| `reach.py` | What that is written in: bends arms and legs so hands and feet end up there, and turns palms and curls fingers if a pose asks for it |
| `poses.py` | Walking, sitting, typing and the like, worked out by formula |
| `stand_ins.py` | What the simple people do where the others have a recording: the fights, and a few things at work |
| `figures.py` | The six simple people: their bones, bodies, hair and clothes, point by point |
| `bodies.py` | The six from Mixamo, made small enough for a browser, with a shirt that takes a colour |

To add one: a line in `clips.py`, the same name and seconds in `packages/web/src/simulation/pose.ts`, and build all six. If it is a recording, `stand_ins.py` needs one made by hand as well. `npm run check` says when something is missing or differs.

A blow also has to arrive. `packages/web/src/simulation/fightMoves.ts` holds when each one lands, how far it reaches, and what it does to the other. `footwork.ts` puts the two at that distance at that moment. The numbers were measured on the recordings, and those in `stand_ins.py` are made to arrive at the same place and time.

## Sounds

`build_sounds.py` lists every sound and what it's made of. Most are layers of Kenney's recordings: a crash is planks and stone, one after the other. What Kenney doesn't have is worked out in `cartoon.py`: the slide whistle, the spring, the pop and the twinkle of a cartoon, the bell of the timer, the bang and the ricochet, the short circuit and the start-up tune, flames, sprinklers, both alarms, the crowd, coins, the saw, bubbles, snoring and the rocket. What the pets say comes from `animals.py`.

The radio's music isn't in the repository. It comes straight from the stations in `packages/web/src/shared/stations.ts`, and from whatever you find in the [Radio Browser](https://www.radio-browser.info), a free list that listeners keep.

## Terms

The project is under the [MIT license](../LICENSE), and so is everything here that is part of it. The rest keeps its own terms:

| What | From | Terms |
|---|---|---|
| The simple people and all they do | `figures.py`, `moves.py`, `poses.py` and `stand_ins.py` | Part of this project |
| The other people, and the recordings named above | Mixamo (Adobe) | Free to use in a project. Not to be passed on as loose files, so they stay out of the repository |
| Recorded sounds | Kenney: Impact Sounds, Interface Sounds, RPG Audio | CC0, free for anything |
| Whistle, spring, bang, flames, crowd and the like, and the pets' voices | `cartoon.py` and `animals.py` | Part of this project |
| Furniture | Quaternius, Ultimate House Interior Pack | CC0, free for anything |
| The revolver | Quaternius, Ultimate Gun Pack | CC0, free for anything |
| Letters | Barlow Condensed, Cinzel | Open Font License, next to the fonts in `packages/web/public/fonts` |

A web page serves its files as loose files. So nothing goes into this repository that may be used but not passed on.

Desks, chairs, computers, doors, whiteboard, cabinet, logbook, notes, mugs, the meeting table, the radio, the boxing ring, the fight poster, flames, foam and confetti are made in code, in `packages/web/src/view`. So is most of what is newer:

- The library, the workshop with its rocket, the lab, and everything to buy except the beds and the golden toilet: `view/room/props`.
- The pets: `view/pets`.
- Floors, walls and carpets, and the garden: `view/room/looks`.
