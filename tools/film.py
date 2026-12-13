#!/usr/bin/env python3
"""Render a deterministic flight and frozen-world reveal from the viewer.

Set CHROMIUM to a Chromium executable if needed. Set UTTARA_URL to a local
server rooted at site/. Render workers write disjoint frame ranges so runs
can be distributed or resumed before encoding them with ffmpeg.
"""
import argparse, base64, os, pathlib, time
from playwright.sync_api import sync_playwright

p=argparse.ArgumentParser()
p.add_argument('out',type=pathlib.Path)
p.add_argument('--fps',type=int,default=24)
p.add_argument('--width',type=int,default=1920)
p.add_argument('--height',type=int,default=1080)
p.add_argument('--start',type=int,default=0)
p.add_argument('--stop',type=int)
p.add_argument('--fast',action='store_true')
p.add_argument('--swiftshader',action='store_true')
a=p.parse_args()
a.out.mkdir(parents=True,exist_ok=True)
url=os.environ.get('UTTARA_URL','http://127.0.0.1:8783/').rstrip('/')+'/?capture=1&quality='+('fast' if a.fast else 'film')
args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] if a.swiftshader else []
stop=a.stop if a.stop is not None else 60*a.fps
with sync_playwright() as pw:
    chromium=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),headless=True,chromium_sandbox=True,args=args)
    page=chromium.new_page(viewport={'width':a.width,'height':a.height},device_scale_factor=1)
    page.on('pageerror',lambda e:print(e,flush=True))
    page.goto(url,timeout=160000)
    page.wait_for_function('window.uttara',timeout=160000)
    then=time.monotonic()
    for k in range(a.start,stop):
        target=a.out/f'{k:06}.jpg'
        if target.exists():
            continue
        t=k/a.fps
        if t<40:
            sim=t;light=.40+.14*t/40;orbit=0
        else:
            t=t-40;sim=18
            turn=min(1,t/13)
            orbit=.92*turn*turn*(3-2*turn)
            fade=min(1,max(0,(t-4)/14))
            light=.54+.43*fade*fade*(3-2*fade)
        jpg=page.evaluate('([t,l,a])=>{uttara.frame(t,l,a);return document.querySelector("canvas").toDataURL("image/jpeg",.94).split(",")[1]}',[sim,light,orbit])
        partial=target.with_suffix('.tmp')
        partial.write_bytes(base64.b64decode(jpg))
        partial.replace(target)
        if k==a.start or (k+1-a.start)%12==0:
            print(k+1,stop,round(time.monotonic()-then,2),flush=True)
    chromium.close()
