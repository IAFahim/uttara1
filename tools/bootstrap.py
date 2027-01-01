#!/usr/bin/env python3
"""Download and verify the inputs required to build the static site."""
import hashlib
import pathlib
import subprocess
import sys
import urllib.request

root=pathlib.Path(__file__).resolve().parent.parent
site=root/"site"
three="https://cdn.jsdelivr.net/npm/three@0.180.0/"
perth="https://raw.githubusercontent.com/elcronos/perth-synthetic-reality/6ce2c86cae85772dccbfe506d787943fdc86a80c/"
world="https://raw.githubusercontent.com/IAFahim/uttara/fe38e591413acc59f203ba474d3c16248a12a406/site/data/world.json"

def fetch(url, sha, edit=None):
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"Uttara-Northern-Light/1.0"}),timeout=45) as r:
        data=r.read(21_000_000)
    if edit:
        data=data.replace(*edit)
    if hashlib.sha256(data).hexdigest()!=sha:
        raise ValueError(f"SHA-256 mismatch for {url}")
    return data
def install(path,url,sha,edit=None):
    p=site/path
    if p.exists() and hashlib.sha256(p.read_bytes()).hexdigest()==sha:
        return
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_bytes(fetch(url,sha,edit))
for name,where,digest in [
    ('three.module.min.js','build/three.module.min.js','e2b5ee6bccd38fd6d8a2428546b83c5f2426d84b152ef82be8055556e3b40eb6'),
    ('three.core.min.js','build/three.core.min.js','61ba0df005b05991361d040d8ff670e1aadfd0ce7aeebd1fdb0725957a8957de'),
    ('three.LICENSE','LICENSE','bfe119ea4fd413f5f7ca3fcd63adb0c4a073ed39daa2fe7d3e6b769e21272601'),
    ('Reflector.js','examples/jsm/objects/Reflector.js','2b6ee347f999ff0bf5a1e2a3711ed729a5a4c171c2dd42dffc366509653810ae')]:
    install('vendor/'+name,three+where,digest,(b"from 'three'",b"from './three.module.min.js'") if name=='Reflector.js' else None)
install('data/sky.jpg',perth+'portable/sky.jpg','e84cb90773dcacdd9fc96a61eebaf1ad0047cb21b1d0f54c549fa4138c82c79f')
install('data/street-evidence.json',world.replace('world.json','street-evidence.json'),'8ab5690aefe6dbc8e12bf18cc7e9dda2b930b19c89f5e53507aae232b328ca2c')
digest='4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc'
src=root/'.cache/world.json'
if not src.exists() or hashlib.sha256(src.read_bytes()).hexdigest()!=digest:
    src.parent.mkdir(exist_ok=True)
    src.write_bytes(fetch(world,digest))
subprocess.run([sys.executable,root/'tools/pack.py',src,site/'data/uttara.json'],check=True)
subprocess.run([sys.executable,root/'tools/roads.py',site/'data/uttara.json',site/'data/roads.json'],check=True)
