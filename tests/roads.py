import json
from collections import defaultdict
from pathlib import Path

from shapely import Point, Polygon, STRtree, box, union_all
from shapely.geometry import LineString

site = Path(__file__).resolve().parent.parent / "site/data"
world = json.loads((site / "uttara.json").read_text())
record = json.loads((site / "roads.json").read_text())
def ring(flat):
    return list(zip(flat[::2], flat[1::2]))
def polygon(rings):
    return Polygon(ring(rings[0]), [ring(r) for r in rings[1:]])

assert record["overlaps"][0] > 100_000
assert record["overlaps"][1] < .35
assert record["version"] == 1
assert 400 < len(record["tiles"]) < 600
bins = defaultdict(list)
for grade,x,z,parts in record["tiles"]:
    masks = [(kind, polygon(rings)) for kind, *rings in parts]
    assert all(shape.area > 0 and shape.is_valid for _,shape in masks)
    tile = box(x*384,z*384,(x+1)*384,(z+1)*384).buffer(.002)
    assert all(tile.covers(shape) for _,shape in masks)
    per_kind = defaultdict(list)
    for kind, shape in masks:
        per_kind[kind].append(shape)
    fused = [union_all(shapes) for shapes in per_kind.values()]
    exact_overlap = sum(g.area for g in fused) - union_all(fused).area
    assert exact_overlap < .35, (grade,x,z,exact_overlap)
    bins[grade,x,z] = masks

dry=union_all([polygon(p) for p in record["land"]])
wet=union_all([polygon(p) for p in record["water"]])
bounds=box(*world["bounds"])
assert bounds.difference(union_all([dry,wet])).area<.5
assert dry.intersection(wet).area<.5
assert wet.covers(polygon(next(r[2:] for r in world["water"] if r[0]=="w24522093")).representative_point())
for x,z in ((1418.8,718.55),(1398.7,718.1),(1448.2,719.2)):
    masks = bins[0,int(x//384),int(z//384)]
    road = union_all([p for kind,p in masks if kind in (2,3,6)])
    assert road.covers(Point(x,z).buffer(2.3))

for x,z,dx,dz,side in record["lamps"]:
    masks = bins[0,int(x//384),int(z//384)]
    assert any(kind==4 and area.covers(Point(x,z).buffer(.10)) for kind,area in masks)
    assert abs(dx*dx+dz*dz-1)<.001 and side in (-1,1)
assert len(record["lamps"]) >= 90

lines = STRtree([LineString(ring(r[-1])).buffer(r[1]/2+2) for r in world["roads"]])
for x,z,w,l in ((1362,696,10,8),(-1080,647,15,12),(-1282,671,14,11)):
    footprint = box(x-w/2,z-l/2,x+w/2,z+l/2)
    assert not len(lines.query(footprint,predicate="intersects"))
    for b in world["buildings"]:
        if any(abs(a-x)<50 and abs(c-z)<50 for a,c in ring(b[4])):
            assert not polygon(b[4:]).intersects(footprint),b[0]
    assert not any(polygon(p).intersects(footprint) for _,_,*p in world["water"])

shop = json.loads((site / "street-evidence.json").read_text())
assert shop["regionalInputSha256"] == "2364513b2d9f5ed33619e19666d1b5d0c11191a649ad945b8d420009ccc31df0"
assert sum(x["attachment"] in ("unique-cover","same-source-footprint") for x in shop["shops"]) > 350
print("Verified: tiled road coverage and overlap, both bridge joints, lamps on paving, clear worksite plots and map-backed shop associations")
