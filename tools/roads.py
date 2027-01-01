import json
import sys
from collections import Counter, defaultdict
from math import ceil, floor
from pathlib import Path

from shapely import STRtree, box, difference, intersection, make_valid, normalize, union_all
from shapely.geometry import LineString, MultiPolygon, Point, Polygon

TILE = 384
GRID = .001
EMPTY = union_all([])


def grade(road):
    ident, _, _, layer, bridge, _ = road
    return 0 if ident.startswith("w500030026:") else layer * 48 if layer else 11 if bridge else 0


def regions(geometry):
    if geometry.geom_type == "Polygon" and geometry.area:
        yield geometry
    elif hasattr(geometry, "geoms"):
        for child in geometry.geoms:
            yield from regions(child)


def polygonal(geometry):
    if geometry.geom_type in ("Polygon", "MultiPolygon"):
        return geometry
    parts = list(regions(geometry))
    return MultiPolygon(parts) if parts else EMPTY


def subtract(a, b):
    return polygonal(difference(a, b, grid_size=GRID))


def overlap(a, b):
    return polygonal(intersection(a, b, grid_size=GRID))


def encode(poly):
    return [[round(v, 3) for p in list(r.coords)[:-1] for v in p] for r in [poly.exterior, *poly.interiors]]


def corridor(x, z):
    return (960 < x < 1750 and -120 < z < 1130) or (-1440 < x < -890 and 370 < z < 850)


def shores(world):
    wet = []
    for _, _, *rings in world["water"]:
        def xy(flat):
            return list(zip(flat[::2], flat[1::2]))
        p=Polygon(xy(rings[0]), [xy(r) for r in rings[1:]])
        wet.extend(regions(p if p.is_valid else make_valid(p)))
    for _, kind, flat in world["waterways"]:
        way=LineString(list(zip(flat[::2], flat[1::2])))
        wet.append(way.buffer(8.5 if kind=="river" else 1.5, quad_segs=3, cap_style="flat", join_style="round"))
    lake=polygonal(union_all(wet,grid_size=GRID))
    x0,z0,x1,z1 = world["bounds"]
    inside=box(x0,z0,x1,z1)
    lake=overlap(lake,inside)
    wet_index=STRtree(list(regions(lake)))
    land,water=[],[]
    for x in range(floor(x0/TILE),ceil(x1/TILE)):
        for z in range(floor(z0/TILE),ceil(z1/TILE)):
            patch=overlap(box(x*TILE,z*TILE,(x+1)*TILE,(z+1)*TILE),inside)
            cutting=wet_index.query(patch,predicate="intersects")
            wet=overlap(patch,union_all([wet_index.geometries[i] for i in cutting],grid_size=GRID))
            dry=polygonal(difference(patch,wet))
            land.extend(encode(p) for p in regions(normalize(dry)))
            water.extend(encode(p) for p in regions(normalize(wet)))
    return land,water


def build(world):
    buffered = defaultdict(list)
    candidates = {}
    obstruction = []
    for record in world["buildings"]:
        flat = record[4]
        if not any(corridor(x,z) for x,z in zip(flat[::2],flat[1::2])):
            continue
        obstruction.append(Polygon(list(zip(flat[::2],flat[1::2]))))
    for _,_,flat,*_ in world["water"]:
        obstruction.append(Polygon(list(zip(flat[::2],flat[1::2]))))
    barriers = STRtree([p if p.is_valid else make_valid(p) for p in obstruction])
    node_count = Counter()
    for road in world["roads"]:
        if road[3] >= 0:
            node_count.update((grade(road), node) for node in road[0].split(":")[1:])

    for road in world["roads"]:
        ident, width, kind, layer, bridge, flat = road
        if layer < 0:
            continue
        level = grade(road)
        line = LineString(list(zip(flat[::2], flat[1::2])))
        if line.length < .08:
            continue
        def ribbon(offset):
            return line.buffer(width / 2 + offset, quad_segs=3, cap_style="round", join_style="round")

        paint = EMPTY
        if kind >= 2 and width >= 6 and corridor(*line.interpolate(.5, normalized=True).coords[0]):
            ends = ident.split(":")[1:]
            gap = max(3.5, width * .65)
            begin = gap if node_count[level, ends[0]] != 2 else 1.5
            end = line.length - (gap if node_count[level, ends[-1]] != 2 else 1.5)
            dashes = []
            for at in range(ceil(begin), floor(end - 2.0), 8):
                a, b = line.interpolate(at), line.interpolate(at + 2.9)
                if a.distance(b) > 2.6:
                    dashes.append(LineString([a, b]).buffer(.105, cap_style="flat"))
            paint = union_all(dashes, grid_size=GRID)

        main = ribbon(0)
        foot = .08 if kind == 0 else .60 if level or bridge else 1.30 if kind >= 2 else .83
        shoulder = ribbon(foot)
        edge = ribbon(min(.24, foot))
        buffered[level].append((main, edge, shoulder, paint, kind))
        if level == 0 and not bridge and kind >= 2 and corridor(*line.interpolate(.5, normalized=True).coords[0]):
            for at in range(13, floor(line.length)-10, 24):
                a,b = line.interpolate(at-.25),line.interpolate(at+.25)
                dx,dz = b.x-a.x,b.y-a.y
                length = (dx*dx+dz*dz)**.5
                if length < .05:
                    continue
                x,z = (a.x+b.x)/2,(a.y+b.y)/2
                for sign in (-1,1):
                    offset = sign*(width/2+.88)/length
                    u,v = x-dz*offset,z+dx*offset
                    candidates.setdefault((floor(u/TILE),floor(v/TILE)), []).append((u,v,dx/length,dz/length,sign))

    out = []
    lamps = []
    max_overlap = 0.0
    original_overlap = 0.0
    for level, items in sorted(buffered.items()):
        tree = STRtree([x[2] for x in items])
        x0, y0, x1, y1 = union_all([box(*g.bounds) for g in tree.geometries]).bounds
        for tx in range(floor(x0 / TILE), ceil(x1 / TILE)):
            for tz in range(floor(y0 / TILE), ceil(y1 / TILE)):
                tile = box(tx*TILE, tz*TILE, (tx+1)*TILE, (tz+1)*TILE)
                buckets = [[] for _ in range(4)]
                sidewalks, edges, stripes = [], [], []
                for i in sorted(tree.query(tile, predicate="intersects")):
                    m, e, s, p, c = items[i]
                    for g, dst in ((m,buckets[c]), (s,sidewalks), (e,edges), (p,stripes)):
                        g = overlap(g, tile)
                        if g.area:
                            dst.append(g)
                if not sidewalks:
                    continue
                occupied = EMPTY
                layers = []
                paint = union_all(stripes, grid_size=GRID)
                for kind in range(3, -1, -1):
                    group = union_all(buckets[kind], grid_size=GRID)
                    original_overlap += sum(g.area for g in buckets[kind]) - group.area
                    asphalt = subtract(group, occupied)
                    marking = overlap(asphalt, paint) if kind >= 2 else EMPTY
                    layers.extend([(kind, subtract(asphalt, marking)), (6, marking)])
                    occupied = union_all([occupied, group], grid_size=GRID)
                curb = subtract(union_all(edges, grid_size=GRID), occupied)
                paving = subtract(union_all(sidewalks, grid_size=GRID), union_all([occupied, curb], grid_size=GRID))
                if level == 0:
                    for x,z,dx,dz,side in candidates.get((tx,tz), []):
                        point = Point(x,z)
                        if len(lamps)<128 and paving.covers(point.buffer(.13)) and not len(barriers.query(point.buffer(.48),predicate="intersects")) and not any((u-x)**2+(v-z)**2 < 11**2 for u,v,*_ in lamps):
                            lamps.append([round(x,2),round(z,2),round(dx,4),round(dz,4),side])
                layers.extend([(4,paving),(5,curb)])
                check = union_all([g for _,g in layers], grid_size=GRID)
                max_overlap = max(max_overlap, abs(sum(g.area for _,g in layers) - check.area))
                polys = [[c, *encode(poly)] for c,g in layers for poly in regions(normalize(g))]
                if polys:
                    out.append([level, tx, tz, polys])
    land,water=shores(world)
    return dict(version=1, tiles=out, lamps=lamps, land=land, water=water, overlaps=[round(original_overlap, 3), round(max_overlap,5)])


if __name__ == "__main__":
    result = build(json.loads(Path(sys.argv[1]).read_text()))
    assert result["overlaps"][0] > 0 and result["overlaps"][1] < .35, result["overlaps"]
    Path(sys.argv[2]).write_text(json.dumps(result, separators=(",", ":"))+"\n")
    print("Road tiles:", len(result["tiles"]), "same-class input overlap and worst residual tile overlap (m²):", result["overlaps"])
