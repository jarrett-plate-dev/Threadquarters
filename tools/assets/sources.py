"""Where the downloads are that people, furniture and sounds are made from.

Each kind has a folder in asset-sources/, at the root of this project. Whoever keeps them somewhere else says so in
.local/asset-folders.json, for some kinds or for all: {"mixamo": ["E:/Downloads/Mixamo"], "kenney": ["E:/Sounds"]}
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ELSEWHERE = os.path.join(ROOT, ".local", "asset-folders.json")
KINDS = ("mixamo", "kenney", "quaternius-house", "quaternius-guns")


def source(kind, file):
    """The path of a download. Stops with what is missing and where it was looked for."""
    places = [os.path.join(folder, file) for folder in _folders(kind)]
    found = next((place for place in places if os.path.exists(place)), None)
    if found is None:
        raise SystemExit(f"{file} is missing. It should be at {' or '.join(places)}. docs/ASSETS.md says where to get it.")
    return found


def _folders(kind):
    assert kind in KINDS, kind
    elsewhere = {}
    if os.path.exists(ELSEWHERE):
        with open(ELSEWHERE, encoding="utf-8") as file:
            elsewhere = json.load(file)
    return elsewhere.get(kind, [os.path.join(ROOT, "asset-sources", kind)])
