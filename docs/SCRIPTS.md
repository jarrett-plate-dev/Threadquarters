# Commands and settings

![The scripts, what each runs and what comes out](diagrams/scripts.svg)

## Settings

You don't need any of these. If you do want to change something, set it as an environment variable before you start the office.

| Variable | Default | What it's for |
|---|---|---|
| `OFFICE_PORT` | 4180 | Use a different port, or run a second office next to the first one |
| `OFFICE_DATA` | `.local` | Where your keys and `office.db` get saved |
| `T3CODE_HOME` | `.t3` in your home folder | Where T3 Code keeps its files, if you moved them |

The scripts that build the people, furniture and sounds look for their downloads in `asset-sources/`, or wherever `.local/asset-folders.json` says. There's more about that in [ASSETS.md](ASSETS.md#what-to-download-first).

## Names that have to match

The Python scripts and the page use the same names for animations, sounds and furniture. Python can't check TypeScript and TypeScript can't check Python, so I have tests for it.

| What | Comes from | Used by | Checked by |
|---|---|---|---|
| Animation names and lengths | `tools/assets/people/clips.py` | `simulation/pose.ts` | `tests/assets.test.ts`, and the page when it loads somebody |
| Sound names and versions | `tools/assets/build_sounds.py` | `sound/sounds.ts` | `tests/assets.test.ts` |
| What the simple people do where the Mixamo ones have a recording | `tools/assets/people/stand_ins.py` | `tools/assets/people/clips.py` | `tests/assets.test.ts` |
| The folder for your own people | `tools/ready/people.mjs` | `packages/server/src/config.ts` | `tests/ready.test.ts` |
| Folders, files and functions in the diagrams | the code | `tools/docs` | `tests/diagrams.test.ts` |

How to run the asset scripts is in [ASSETS.md](ASSETS.md).
