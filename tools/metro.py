#!/usr/bin/env python3
"""Pack two OSM MRT-6 relation exports plus station footprints."""
import json
import math
import pathlib
import sys
import xml.etree.ElementTree as ET

roots=[ET.parse(p).getroot() for p in sys.argv[2:]]
nodes={}
ways={}
rels={}
for root in roots:
    for e in root:
        if e.tag=="node" and "lat" in e.attrib:
            nodes[e.get("id")]=(float(e.get("lon")),float(e.get("lat")))
        elif e.tag=="way":
            ways[e.get("id")]=e
        elif e.tag=="relation":
            rels[e.get("id")]=e
def xy(p):
    return [round((p[0]-90.379)*101859.2023590619,2),round((p[1]-23.863)*110756.24491389148,2)]
def geo(w):
    return [xy(nodes[n.get("ref")]) for n in w.findall("nd") if n.get("ref") in nodes]
def chain(segments):
    seq=[]
    for p in segments:
        p=list(p)
        if not seq:
            seq.extend(p);continue
        if p[-1]==seq[-1]:
            p.reverse()
        elif seq[0] in (p[0],p[-1]):
            if p[0]==seq[0]:p.reverse()
            seq[:0]=p[:-1];continue
        if p[0]!=seq[-1]:
            raise ValueError("non-contiguous route way")
        seq.extend(p[1:])
    return seq
out={}
for rid in ['15060935','15060936']:
    ids=[m.get('ref') for m in rels[rid].findall('member') if m.get('type')=='way']
    pts=chain([geo(ways[k]) for k in ids])
    xmin,zmin,xmax,zmax=[-4481.8,-3433.4,4481.8,3433.4]
    valid=[i for i,(x,z) in enumerate(pts) if xmin<=x<=xmax and zmin<=z<=zmax]
    out[rid]=dict(ways=ids,pts=pts[max(0,min(valid)-1):max(valid)+2])
stations=[]
for k,w in ways.items():
    tags={n.get('k'):n.get('v') for n in w.findall('tag')}
    if tags.get('name:en') in ('Uttara North Metro Station','Uttara Center Metro Station','Uttara Centre Metro Station','Uttara South Metro Station') and tags.get('building')=='train_station':
        pts=geo(w)
        assert len(pts)==len(w.findall('nd')) and pts[0]==pts[-1]
        stations.append(dict(id=k,name=tags['name:en'],pts=pts[:-1]))
assert len(stations)==3,stations
pathlib.Path(sys.argv[1]).write_text(json.dumps(dict(routes=out,stations=sorted(stations,key=lambda s:s['name'])),separators=(',',':'))+'\n')
