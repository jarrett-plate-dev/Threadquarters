# What each script does

![The scripts, what each runs and what comes out](diagrams/scripts.svg)

## Settings

You need none of these. They are environment variables, read when the office starts.

| Variable | Default | For |
|---|---|---|
| `OFFICE_PORT` | 4180 | Another port, for a second office next to the first |
| `OFFICE_DATA` | `.local` | Where the keys and `office.db` are |
| `T3CODE_HOME` | `.t3` in your home folder | Where T3 Code on this PC keeps its things, if you moved them |

The asset scripts look for their downloads in `asset-sources/`, or where `.local/asset-folders.json` says: see [ASSETS.md](ASSETS.md#what-to-download-first).

## Scripts and the page keep each other honest

The Python scripts and the page share names: clips, sounds, pieces of furniture. Nothing in either language checks the other, so tests do.

| Shared | Made by | Used by | Checked by |
|---|---|---|---|
| Clip names and seconds | `tools/assets/people/clips.py` | `simulation/pose.ts` | `tests/assets.test.ts`, and the page when it loads a person |
| Sound names and versions | `tools/assets/build_sounds.py` | `sound/sounds.ts` | `tests/assets.test.ts` |
| What the simple people do instead of a recording | `tools/assets/people/stand_ins.py` | `tools/assets/people/clips.py` | `tests/assets.test.ts` |
| The folder for people of your own | `tools/ready/people.mjs` | `packages/server/src/config.ts` | `tests/ready.test.ts` |
| Folders, files and functions in the drawings | the code | `tools/docs` | `tests/diagrams.test.ts` |

How to run the asset scripts: [ASSETS.md](ASSETS.md).
