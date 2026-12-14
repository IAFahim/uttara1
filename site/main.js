import * as T from './vendor/three.module.min.js'
import {build} from './world.js'
const q=id=>document.getElementById(id)
const [canvas,play,explore,slider,light,clock,status]=['view','play','explore','timeline','light','clock','status'].map(q)
const shots=[0,10,21,32], end=40
const places=[
  ['Lake Drive','The water between the sectors'],
  ['Gausul Azam Avenue','A bridge joins two banks'],
  ['Sonargaon Janapath','The avenue rises above the lake'],
  ['Diabari · MRT 6','An elevated arrival at Uttara North']]
const closeups=[
  ['Lakefront buildings',[1417,14,507],[1376,7,547]],
  ['Construction site',[1382,15,706],[1362,4,696]],
  ['Metro entrances',[-1184,4.2,596],[-1177,4.4,631]],
  ['Neighborhood shops',[1328,4.2,807],[1336,3.2,819],10]
]
const keys=[
  [0,1343,110,-58,1422,11,324],
  [5,1388,68,215,1402,8,484],
  [10,1400,40,455,1412,9,687],
  [15,1359,43,609,1424,3,723],
  [20,1422,50,804,1472,17,1060],
  [25,1280,131,1290,1080,20,1270],
  [30,394,253,1365,-190,26,913],
  [35,-581,169,970,-1166,17,665],
  [40,-1047,63,394,-1191,12,638]]
const v=(x,y,z)=>new T.Vector3(x,y,-z)
const flight=new T.CatmullRomCurve3(keys.map(k=>v(...k.slice(1,4))))
const look=new T.CatmullRomCurve3(keys.map(k=>v(...k.slice(4,7))))
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
const fmt=n=>`00:${String(Math.floor(n)).padStart(2,'0')}`
const commands=[...document.querySelectorAll('[data-shot]')]
const preset=new URLSearchParams(location.search).get('quality')
const isMobile=preset==='fast'||(preset!=='film'&&(innerWidth<730||navigator.hardwareConcurrency<=4))
let world,renderer,dirty=true,last=0,t=0,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,detached=false,detail=-1
const cam=new T.PerspectiveCamera(53,1,5,17000), focus=new T.Vector3(), orb=new T.Spherical(), offset=new T.Vector3()
let lightValue=Number(light.value)
function resize(){
  const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false)
  cam.aspect=w/h;cam.fov=cam.aspect<.85?64:52;cam.updateProjectionMatrix();dirty=true
}
function ui(){
  let chapter=0
  for(let i=0;i<shots.length;i++)if(t>=shots[i])chapter=i
  commands.forEach((b,i)=>b.setAttribute('aria-current',String(i===chapter)))
  q('chapter-no').textContent=String(chapter+1).padStart(2,'0')
  q('chapter').textContent=detail>=0?closeups[detail][0]:detached?'Free camera':places[chapter][0]
  q('subtitle').textContent=detached?'World paused · drag or use arrow keys':places[chapter][1]
  slider.value=t;clock.value=fmt(t);light.value=lightValue
  play.textContent=playing?'Ⅱ':'▶';play.setAttribute('aria-label',playing?'Pause flight':'Play flight')
  play.title=playing?'Pause flight (Space)':'Play flight (Space)'
  explore.setAttribute('aria-pressed',String(detached));explore.textContent=detached?'Rejoin':'Explore'
  document.body.classList.toggle('exploring',detached)
  document.body.classList.toggle('detail-view',detail>=0)
}
function position(){
  const near=detail>=0?1:5
  if(cam.near!==near){cam.near=near;cam.updateProjectionMatrix()}
  if(!detached){flight.getPoint(t/end,cam.position);look.getPoint(t/end,focus)}
  else cam.position.copy(offset.setFromSpherical(orb).add(focus))
  cam.lookAt(focus)
}
function render(){
  position();world.render(cam,t,lightValue,focus);dirty=false;ui()
}
function animate(now){
  const dt=last&&!document.hidden?Math.max(0,(now-last)/1000):0
  last=now
  if(playing&&!detached){t=Math.min(end,t+dt);if(t===end)playing=false;dirty=true}
  if(dirty)render()
  requestAnimationFrame(animate)
}
function seek(value){t=clamp(Number(value),0,end);detached=false;detail=-1;dirty=true}
function openDetail(i){
  const [,eye,target]=closeups[i]
  focus.copy(v(...target));orb.setFromVector3(v(...eye).sub(focus))
  detail=i;detached=true;playing=false;dirty=true
}
function togglePlay(){
  if(detached){detached=false;detail=-1;playing=true}
  else{if(t>=end)t=0;playing=!playing}
  dirty=true
}
function toggleExplore(){
  if(detached){detached=false;detail=-1}
  else{position();orb.setFromVector3(cam.position.clone().sub(focus));detached=true;playing=false}
  dirty=true
}
function rotate(x,y){orb.theta-=x;orb.phi=clamp(orb.phi-y,.13,1.535);dirty=true}
function zoom(scale){orb.radius=clamp(orb.radius*scale,closeups[detail]?.[3]??24,3300);dirty=true}
const pointers=new Map()
let pinch=0
function pointerDown(e){
  if(!detached)toggleExplore()
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,[e.clientX,e.clientY]);pinch=0
}
function pointerMove(e){
  if(!pointers.has(e.pointerId))return
  const [a,b]=pointers.get(e.pointerId)
  pointers.set(e.pointerId,[e.clientX,e.clientY])
  if(pointers.size===2){
    const [[x,y],[u,v]]=pointers.values(),d=Math.hypot(x-u,y-v)
    if(d>8&&pinch>8)zoom(pinch/d)
    pinch=d
  }else if(pointers.size===1)rotate((e.clientX-a)*.005,(e.clientY-b)*.005)
}
function pointerUp(e){pointers.delete(e.pointerId);pinch=0}
async function start(){
  const asset=name=>window.uttaraAssets?.[name]??'./data/'+name
  async function readMap(name){
    const res=await fetch(asset(name))
    if(!res.ok)throw Error('Map data could not load: '+name)
    return window.uttaraAssets?new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).json():res.json()
  }
  const [data,roads,shops,metro,sky]=await Promise.all([readMap('uttara.json'),readMap('roads.json'),readMap('street-evidence.json'),
    fetch(asset('metro.json')).then(r=>{if(!r.ok)throw Error('Metro data unavailable');return r.json()}),
    new T.TextureLoader().loadAsync(asset('sky.jpg'))])
  sky.colorSpace=T.SRGBColorSpace
  renderer=new T.WebGLRenderer({canvas,antialias:!isMobile,alpha:false,preserveDrawingBuffer:new URLSearchParams(location.search).has('capture'),powerPreference:'high-performance'})
  renderer.setPixelRatio(Math.min(devicePixelRatio,isMobile?1.3:1.65));renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.04
  resize()
  world=build(data,renderer,isMobile,sky,metro,roads,shops)
  play.addEventListener('click',togglePlay)
  explore.addEventListener('click',toggleExplore)
  slider.addEventListener('input',()=>{playing=false;seek(slider.value)})
  light.addEventListener('input',()=>{lightValue=Number(light.value);dirty=true})
  commands.forEach(btn=>btn.addEventListener('click',()=>seek(btn.dataset.shot)))
  q('about').addEventListener('click',()=>q('credits').showModal())
  q('street').addEventListener('click',()=>q('street-views').showModal())
  for(const button of document.querySelectorAll('[data-detail]'))button.addEventListener('click',()=>{
    q('street-views').close();openDetail(Number(button.dataset.detail));canvas.focus({preventScroll:true})
  })
  canvas.addEventListener('pointerdown',pointerDown)
  canvas.addEventListener('pointermove',pointerMove)
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,pointerUp)
  canvas.addEventListener('wheel',e=>{e.preventDefault();if(!detached)toggleExplore();zoom(Math.exp(clamp(e.deltaY,-200,200)*.003))},{passive:false})
  addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||q('credits').open||q('street-views').open||['INPUT','BUTTON','A'].includes(document.activeElement?.tagName))return
    if(e.code==='Space'){e.preventDefault();togglePlay()}
    else if(e.code==='KeyE')toggleExplore()
    else if(detached){
      const dirs={ArrowLeft:[.12,0],ArrowRight:[-.12,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]}
      if(dirs[e.code]){e.preventDefault();rotate(...dirs[e.code])}
      if(e.code==='Equal')zoom(.86)
      if(e.code==='Minus')zoom(1.16)
    }
  })
  addEventListener('resize',resize)
  document.addEventListener('visibilitychange',()=>{last=0})
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();status.hidden=false;status.textContent='The graphics session stopped. Reload to reopen Uttara.';playing=false})
  const capture=new URLSearchParams(location.search).has('capture')
  if(capture)playing=false
  render();status.hidden=true
  window.uttara={
    get state(){return {time:t,light:lightValue,detached,detail,playing,camera:cam.position.toArray(),stats:world.stats}},
    ...(capture?{closeup(i){openDetail(i);render()},frame(time,lighting=.5,orbit=0){
      playing=false;seek(time);lightValue=clamp(lighting,0,1)
      if(orbit){toggleExplore();rotate(orbit,0)}
      render()
    }}:{})
  }
  requestAnimationFrame(animate)
}
start().catch(error=>{status.textContent='Uttara could not start. A browser with WebGL 2 and hardware acceleration is required.';console.error(error)})
