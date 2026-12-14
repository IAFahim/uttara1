#!/usr/bin/env python3
"""Pack the pinned, OpenStreetMap-derived Uttara world into a browser scene."""
import json
import pathlib
import sys

d = json.loads(pathlib.Path(sys.argv[1]).read_text())
if d["formatVersion"] != 1 or d["metadata"]["regionalInputSha256"] != "2364513b2d9f5ed33619e19666d1b5d0c11191a649ad945b8d420009ccc31df0":
    raise SystemExit("unexpected source snapshot")
def points(seq):
    return [v for p in seq for v in p]
def polygon(f):
    return [points(f["pts"]), *map(points, f.get("holes", []))]
types = {"motorway": 3, "trunk": 3, "primary": 3, "secondary": 2, "tertiary": 2,
         "footway": 0, "path": 0, "steps": 0, "cycleway": 0, "pedestrian": 0}
w = dict(version=1, origin=d["origin"], bounds=d["bounds"], source=d["metadata"]["source"],
         date=d["metadata"]["sourceTimestamp"],
         buildings=[[f["osmId"], f["height"], f["heightSource"], f["type"], *polygon(f)] for f in d["buildings"]],
         roads=[[f["id"], f["width"], types.get(f["highway"].removesuffix("_link"),1),
                 f["layer"], int(f["bridge"]), points(f["pts"])] for f in d["roads"]],
         water=[[f["id"], f["name"], *polygon(f)] for f in d["water"]],
         green=[[f["id"], *polygon(f)] for f in d["green"]],
         waterways=[[f["id"],f["kind"],points(f["pts"])] for f in d["waterways"]],
         sectors=[[f["name"], *f["center"]] for f in d["sectors"]])
pathlib.Path(sys.argv[2]).write_text(json.dumps(w, separators=(",", ":"))+"\n")
