import json
import pathlib
from math import dist
site=pathlib.Path(__file__).resolve().parent.parent/'site/data'
w=json.loads((site/'uttara.json').read_text())
m=json.loads((site/'metro.json').read_text())
assert w['origin']['lat']==23.863 and abs(w['origin']['lon']-90.379)<1e-9
assert [len(w[k]) for k in ('buildings','roads','water','sectors')]==[67067,7866,292,18]
bridge=next(r for r in w['roads'] if r[0].startswith('w500030026:'))
assert bridge[4] and dist(bridge[-1][:2],[1398.7,718.1])<.25 and dist(bridge[-1][-2:],[1448.2,719.2])<.25
east=next(s for s in w['sectors'] if s[0]=='Sector 3')
west=next(s for s in w['sectors'] if s[0]=='Sector 15')
assert east[1]>west[1]
lake=next(r for r in w['water'] if r[0]=='w24522093')
assert lake[1]=='Uttara Lake' and min(lake[2][1::2])>600
assert set(m['routes'])=={'15060935','15060936'}
assert [s['id'] for s in m['stations']]==['1014126002','1014196019','1014195292']
for track in m['routes'].values():
    assert all(0 < dist(a,b) < 700 for a,b in zip(track['pts'],track['pts'][1:]))
north=m['stations'][1]
assert all(-1210<x<-1130 and 580<z<770 for x,z in north['pts'])
assert len({f[2] for f in w['buildings']})>1
print("Passed: map counts, bridge coordinates, east/west witnesses, lake identity, track continuity and three station footprints")
