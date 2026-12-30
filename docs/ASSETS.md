# People, animations, furniture and sounds

You only need this if you want to change how people look or move, or add your own sounds. You don't need any of it to use the office.

| What | Where | In the repo? |
|---|---|---|
| Six simple people with all their animations | `packages/web/public/people` | Yes |
| Six better looking ones from Mixamo | `threadquarters-people/` | No, Adobe's terms don't let me share them. If you have this folder, the office uses these instead of the simple ones |
| Furniture | `packages/web/public/models/furniture.glb` | Yes |
| Sounds | `packages/web/public/sounds` | Yes |

## Building them

For the people and furniture you need [Blender](https://www.blender.org) 5.3. For the sounds you need Python and [ffmpeg](https://ffmpeg.org). If you're on Windows, type `py` instead of `python3`.

```
blender -b --factory-startup --python tools/assets/build_people.py -- simple packages/web/public/people docs/moves daniel
blender -b --factory-startup --python tools/assets/build_people.py -- simple packages/web/public/people
blender -b --factory-startup --python tools/assets/build_people.py -- mixamo threadquarters-people
blender -b --factory-startup --python tools/assets/build_furniture.py -- packages/web/public/models
python3 -I tools/assets/build_sounds.py packages/web/public/sounds
```

The first one only builds Daniel and makes the pictures you see below, which is handy for checking a change. The second one builds all six simple people, and you don't have to download anything for it. The third one builds the Mixamo people, and you need the downloads below for that.

If you change an animation, build both sets again. Otherwise the older ones won't work anymore. To use your Mixamo people on another computer, zip them up with this in PowerShell or the Mac Terminal and put the zip next to the README over there:

```
cd threadquarters-people
tar -a -cf ../threadquarters-people.zip *
```

### What to download first

You don't need any downloads for the simple people. Everything else goes in its own folder in `asset-sources/`, which git ignores:

| Folder in `asset-sources/` | What to put in it | Where to get it |
|---|---|---|
| `mixamo/` | See below | [Mixamo](https://www.mixamo.com), you need an Adobe account |
| `kenney/` | `kenney_impact-sounds.zip`, `kenney_interface-sounds.zip` and `kenney_rpg-audio.zip`. Don't unzip them | [Kenney](https://kenney.nl/assets) |
| `quaternius-house/` | The FBX files from the Ultimate House Interior Pack | [Quaternius](https://quaternius.com) |
| `quaternius-guns/` | `Revolver_2.fbx` from the Ultimate Gun Pack | [Quaternius](https://quaternius.com) |

If you already have them somewhere else, put those folders in `.local/asset-folders.json`. Anything you leave out still comes from `asset-sources/`:

```json
{ "mixamo": ["E:/Downloads/Mixamo", "E:/Downloads/More"], "kenney": ["E:/Sounds"] }
```

On Mixamo, download everything as FBX. Get the characters in T-pose and the animations at 30 frames per second. The file names have to be exactly these:

| Folder | Files |
|---|---|
| `mixamo/Characters/` | `Remy`, `Ch12_nonPBR`, `Ch22_nonPBR`, `Ch23_nonPBR`, `Ch31_nonPBR`, `Ch41_nonPBR` |
| `mixamo/` | `Idle`, `Pointing`, `Looking Through Files Low`, `Yelling Out`, `Boxing`, `Punch Combo`, `Hook`, `Punch To Elbow Combo`, `Side Kick`, `Mma Kick`, `Roundhouse Kick`, `Flip Kick`, `Kicking 2`, `Surprise Uppercut`, `Surprise Uppercut (1)`, `Head Hit`, `Receiving An Uppercut`, `Right Block`, `Dodging`, `Knocked Out`, `Getting Hit Backwards` |

## Animations

Each picture is one animation from start to finish. That's Daniel, one of the simple people. All of the simple people's animations come from code. The Mixamo people use a real recording for some of them, and where they do, I put which one.

| Animation | When you see it | Where it's from |
|---|---|---|
| **run**<br><img src="moves/daniel/run.png" width="330" alt=""> | You, walking around | Code |
| **walk**<br><img src="moves/daniel/walk.png" width="330" alt=""> | Everybody else walking | Code |
| **carry**<br><img src="moves/daniel/carry.png" width="330" alt=""> | Bringing a note to the board or a paper to the cabinet | Code |
| **post**<br><img src="moves/daniel/post.png" width="330" alt=""> | Putting the note up | Code, or Pointing from Mixamo |
| **file**<br><img src="moves/daniel/file.png" width="330" alt=""> | Filing a recommendation in the bottom drawer | Code, or Looking Through Files Low from Mixamo with the long middle part cut out |
| **talk**<br><img src="moves/daniel/talk.png" width="330" alt=""> | A helper telling its lead how it went | Code |
| **yell**<br><img src="moves/daniel/yell.png" width="330" alt=""> | Their work just failed | Code, or Yelling Out from Mixamo, moved to a chair |
| **drink**<br><img src="moves/daniel/drink.png" width="330" alt=""> | Coffee, every now and then | Code |
| **stretch**, **stretch-seated**<br><img src="moves/daniel/stretch.png" width="165" alt=""><img src="moves/daniel/stretch-seated.png" width="165" alt=""> | Every now and then. You do it too if you stand still | Code |
| **stand**<br><img src="moves/daniel/stand.png" width="230" alt=""> | Nothing going on | Code |
| **sit**<br><img src="moves/daniel/sit.png" width="330" alt=""> | Idle | Code |
| **type**<br><img src="moves/daniel/type.png" width="330" alt=""> | Working | Code, finger by finger, so the hands line up with the keyboard |
| **raise-hand**<br><img src="moves/daniel/raise-hand.png" width="330" alt=""> | Back at their desk with a question or a failure | Code |
| **lean-back**<br><img src="moves/daniel/lean-back.png" width="330" alt=""> | Done, waiting for you to check it | Code |
| **dropkick**<br><img src="moves/daniel/dropkick.png" width="330" alt=""> | You kicking somebody out | Code |
| **kick**<br><img src="moves/daniel/kick.png" width="330" alt=""> | You kicking the wall | Code |
| **tumble**<br><img src="moves/daniel/tumble.png" width="330" alt=""> | Flying through the air | Code |
| **splat**<br><img src="moves/daniel/splat.png" width="330" alt=""> | Flat against the whiteboard, sliding down | Code |
| **dizzy**<br><img src="moves/daniel/dizzy.png" width="330" alt=""> | Back in their chair | Code |
| **hammer**<br><img src="moves/daniel/hammer.png" width="330" alt=""> | You fixing the wall | Code |
| **hold**<br><img src="moves/daniel/hold.png" width="330" alt=""> | You holding furniture | Code |
| **haul**<br><img src="moves/daniel/haul.png" width="330" alt=""> | You walking with it | Code |
| **report**<br><img src="moves/daniel/report.png" width="330" alt=""> | Telling you how it's going in a meeting | Code. It's **talk**, but sitting down |
| **sleep**<br><img src="moves/daniel/sleep.png" width="330" alt=""> | The office can't reach their computer | Code |
| **aim**<br><img src="moves/daniel/aim.png" width="330" alt=""> | You with the pistol out | Code |
| **prowl**<br><img src="moves/daniel/prowl.png" width="330" alt=""> | You walking with it | Code |
| **shoot**<br><img src="moves/daniel/shoot.png" width="330" alt=""> | You pulling the trigger | Code |
| **glitch**, **glitch-seated**<br><img src="moves/daniel/glitch.png" width="165" alt=""><img src="moves/daniel/glitch-seated.png" width="165" alt=""> | Whoever you shot, right before they fall apart | Code |
| **reboot**<br><img src="moves/daniel/reboot.png" width="330" alt=""> | Starting back up in their chair | Code |
| **guard**<br><img src="moves/daniel/guard.png" width="330" alt=""> | In the ring, between hits | Code, or Boxing from Mixamo |
| **one-two**<br><img src="moves/daniel/one-two.png" width="330" alt=""> | In the ring | Code, or Punch Combo from Mixamo |
| **body-hook**<br><img src="moves/daniel/body-hook.png" width="330" alt=""> | In the ring | Code, or Hook from Mixamo |
| **uppercut**<br><img src="moves/daniel/uppercut.png" width="330" alt=""> | In the ring | Code, or the first half of Punch To Elbow Combo from Mixamo |
| **elbow**<br><img src="moves/daniel/elbow.png" width="330" alt=""> | In the ring | Code, or the second half of that same one |
| **side-kick**<br><img src="moves/daniel/side-kick.png" width="330" alt=""> | In the ring | Code, or Side Kick from Mixamo |
| **high-kick**<br><img src="moves/daniel/high-kick.png" width="330" alt=""> | In the ring | Code, or Mma Kick from Mixamo |
| **slip**<br><img src="moves/daniel/slip.png" width="330" alt=""> | Dodging a punch | Code, or Right Block from Mixamo |
| **duck**<br><img src="moves/daniel/duck.png" width="330" alt=""> | Dodging a high kick | Code, or Dodging from Mixamo |
| **struck**<br><img src="moves/daniel/struck.png" width="330" alt=""> | Taking a fist, an elbow or a foot to the face | Code, or Head Hit from Mixamo |
| **winded**<br><img src="moves/daniel/winded.png" width="330" alt=""> | Taking a hook to the stomach | Code |
| **reeling**<br><img src="moves/daniel/reeling.png" width="330" alt=""> | Taking an uppercut or a side kick | Code, or Receiving An Uppercut from Mixamo |
| **roundhouse**<br><img src="moves/daniel/roundhouse.png" width="330" alt=""> | Ends the fight | Code, or Roundhouse Kick from Mixamo |
| **flip-kick**<br><img src="moves/daniel/flip-kick.png" width="330" alt=""> | Ends the fight | Code, or Flip Kick from Mixamo |
| **spin-kick**<br><img src="moves/daniel/spin-kick.png" width="330" alt=""> | Ends the fight | Code, or Kicking 2 from Mixamo |
| **rising-uppercut**<br><img src="moves/daniel/rising-uppercut.png" width="330" alt=""> | Ends the fight | Code, or Surprise Uppercut from Mixamo |
| **knocked-out**<br><img src="moves/daniel/knocked-out.png" width="330" alt=""> | Going down from a roundhouse or a flip kick | Code, or Knocked Out from Mixamo |
| **flung**<br><img src="moves/daniel/flung.png" width="330" alt=""> | Going down from a spin kick | Code, or Getting Hit Backwards from Mixamo |
| **launched**<br><img src="moves/daniel/launched.png" width="330" alt=""> | Going down from a rising uppercut | Code, or the other person's half of Surprise Uppercut from Mixamo |
| **victory**<br><img src="moves/daniel/victory.png" width="330" alt=""> | Winning the fight | Code |
| **cheer**<br><img src="moves/daniel/cheer.png" width="330" alt=""> | Everybody around the ring | Code |
| **panic**<br><img src="moves/daniel/panic.png" width="330" alt=""> | Their desk is on fire | Code. It's **run** with both arms in the air |
| **heave**<br><img src="moves/daniel/heave.png" width="330" alt=""> | You throwing a computer | Code |
| **extinguish**<br><img src="moves/daniel/extinguish.png" width="330" alt=""> | You putting out a fire | Code |
| **browse**<br><img src="moves/daniel/browse.png" width="330" alt=""> | Pulling a book off the shelf, looking through it and putting it back | Code |
| **study**<br><img src="moves/daniel/study.png" width="330" alt=""> | Reading at a table | Code |
| **forge**<br><img src="moves/daniel/forge.png" width="330" alt=""> | Hammering at a workbench | Code |
| **saw**<br><img src="moves/daniel/saw.png" width="330" alt=""> | Sawing at a workbench | Code |
| **weld**<br><img src="moves/daniel/weld.png" width="330" alt=""> | Welding at a workbench or the rocket, with an arm up against the sparks | Code |
| **operate**<br><img src="moves/daniel/operate.png" width="330" alt=""> | Anything with buttons | Code |
| **mix**<br><img src="moves/daniel/mix.png" width="330" alt=""> | At a lab bench with a flask and a glass | Code |
| **peer**<br><img src="moves/daniel/peer.png" width="330" alt=""> | Looking through the microscope | Code |
| **sip**<br><img src="moves/daniel/sip.png" width="330" alt=""> | At the water cooler | Code |
| **lie**<br><img src="moves/daniel/lie.png" width="330" alt=""> | In bed | Code |
| **dance**<br><img src="moves/daniel/dance.png" width="330" alt=""> | On the dance floor | Code |
| **shuffle**<br><img src="moves/daniel/shuffle.png" width="330" alt=""> | On the dance floor, doing the robot | Code |
| **push-ups**<br><img src="moves/daniel/push-ups.png" width="330" alt=""> | On the gym mat | Code |
| **salute**<br><img src="moves/daniel/salute.png" width="330" alt=""> | In front of the statue | Code |
| **stroke**<br><img src="moves/daniel/stroke.png" width="330" alt=""> | Down on one knee, petting a pet | Code |

### How they're made

These are all in `tools/assets/people`:

| File | What's in it |
|---|---|
| `clips.py` | The list of animations, with the name, length and how each one is made. For recordings it also has which part to use and how fast |
| `moves.py` | Animations written out pose by pose, so where the hips, hands and feet are at each point |
| `reach.py` | What `moves.py` is built on. It bends the arms and legs so the hands and feet end up in the right place, and turns the palms and curls the fingers if a pose needs it |
| `poses.py` | Walking, sitting, typing and other things that come from formulas |
| `stand_ins.py` | What the simple people do where the Mixamo ones have a recording. That's mostly the fights |
| `figures.py` | The six simple people: their bones, bodies, hair and clothes |
| `bodies.py` | Takes the six Mixamo people, makes them small enough for a browser and gives them a shirt that can change color |

To add an animation, add a line to `clips.py`, put the same name and length in `packages/web/src/simulation/pose.ts`, and build all six people. If it's a recording, you also have to add a version to `stand_ins.py` for the simple people. `npm run check` tells you if something's missing or doesn't match.

Hits also have to land. `packages/web/src/simulation/fightMoves.ts` has when each one lands, how far it reaches and what it does to the other person. `footwork.ts` makes sure they're standing that far apart when it happens. Those numbers were measured from the Mixamo recordings, and the versions in `stand_ins.py` are made to land in the same spot at the same time.

## Sounds

`build_sounds.py` has the list of every sound and what goes into it. Most of them are Kenney's sounds layered on top of each other, so a crash is some wood and then some stone.

Whatever Kenney doesn't have comes from code. `cartoon.py` makes the slide whistle, the gunshot, the fire, the sprinklers, the alarms, the crowd, the coins, the snoring, the rocket and a bunch more. The pets are in `animals.py`.

The radio's music isn't in the repo. It streams straight from the stations in `packages/web/src/shared/stations.ts`, and from anything you find in the [Radio Browser](https://www.radio-browser.info), which is a free list of stations.

## Terms

Everything I made for this is under the [MIT license](../LICENSE). The rest has its own terms:

| What | Where it's from | Terms |
|---|---|---|
| The simple people and their animations | `figures.py`, `moves.py`, `poses.py` and `stand_ins.py` | MIT, part of this project |
| The Mixamo people and recordings | Mixamo (Adobe) | You can use them in a project but you can't hand out the files, so they're not in the repo |
| Recorded sounds | Kenney: Impact Sounds, Interface Sounds, RPG Audio | CC0 |
| Sounds made in code, and the pets | `cartoon.py` and `animals.py` | MIT, part of this project |
| Furniture | Quaternius, Ultimate House Interior Pack | CC0 |
| The revolver | Quaternius, Ultimate Gun Pack | CC0 |
| Fonts | Barlow Condensed, Cinzel | Open Font License, which is next to the fonts in `packages/web/public/fonts` |

If you add something, make sure you're allowed to share the actual file and not just use it. Anybody can download every file that's in here.

A lot of the office doesn't come from a model at all. The desks, chairs, computers, doors, whiteboard, cabinet, radio, boxing ring, fire and confetti are all built in code in `packages/web/src/view`. So is most of the newer stuff:

- `view/room/props` has the library, the workshop and rocket, the lab, and everything in the shop except the beds and the golden toilet
- `view/pets` has the pets
- `view/room/looks` has the floors, walls, carpets and the garden
