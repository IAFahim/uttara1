#!/usr/bin/env python3
"""Package the static viewer as a single, network-independent HTML file."""
import base64
import gzip
import json
import pathlib
import sys

root=pathlib.Path(__file__).resolve().parent.parent/"site"
def read(p):return (root/p).read_text()
def url(path,mime,compress=False):
    a=(root/path).read_bytes()
    if compress:a=gzip.compress(a,compresslevel=6,mtime=0)
    return "data:"+mime+";base64,"+base64.b64encode(a).decode()
def js(s):return json.dumps(s,ensure_ascii=False).replace("</","<\\/")
def module(content,replaces=()):
    code=js(content)
    for path,blob in replaces:
        code+=".replaceAll("+js(path)+","+blob+")"
    return "blob("+code+");"

license=read("vendor/three.LICENSE").replace("-->","-- >")
script=[
    "const blob=s=>URL.createObjectURL(new Blob([s],{type:'text/javascript'}));",
    "const core="+module(read("vendor/three.core.min.js")),
    "const three="+module(read("vendor/three.module.min.js"),[("./three.core.min.js","core")]),
    "const reflector="+module(read("vendor/Reflector.js"),[("./three.module.min.js","three")]),
    "const world="+module(read("world.js"),[("./vendor/three.module.min.js","three"),("./vendor/Reflector.js","reflector")]),
    "window.uttaraAssets="+js({
        "uttara.json":url("data/uttara.json","application/gzip",True),
        "street-evidence.json":url("data/street-evidence.json","application/gzip",True),
        "roads.json":url("data/roads.json","application/gzip",True),
        "metro.json":url("data/metro.json","application/json"),
        "sky.jpg":url("data/sky.jpg","image/jpeg")})+";",
    "const app="+module(read("main.js"),[("./vendor/three.module.min.js","three"),("./world.js","world")]),
    "await import(app);"
]
output=read("index.html").replace('<link rel="stylesheet" href="./style.css">',"<style>"+read("style.css")+"</style>")
output=output.replace('<script type="module" src="./main.js"></script>',
    "<!-- Three.js and Reflector license:\n"+license+"-->\n<script type=\"module\">\n"+"\n".join(script)+"\n</script>")
pathlib.Path(sys.argv[1]).write_text(output)
