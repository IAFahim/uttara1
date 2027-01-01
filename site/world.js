import * as T from './vendor/three.module.min.js'
import {Reflector} from './vendor/Reflector.js'

const v=(x,y,z)=>new T.Vector3(x,y,-z)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const mix=(a,b,t)=>a+(b-a)*t
const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const ring=a=>Array.from({length:a.length/2},(_,i)=>new T.Vector2(a[i*2],a[i*2+1]))
const cross=(a,b)=>(a.x*b.y-a.y*b.x)
const rgb=h=>new T.Color(h)
const wallColors=[0xcbbba1,0xb7b2a4,0xdad9cb,0xb69b83,0xaab1a2,0xc2aa86,0xa77868,0xccc5b4,0xb0b7b2,0xa4afb9,0xcaad9c,0xbbb9ac]
const ground=new T.MeshStandardMaterial({color:0xd1bc97,roughness:1,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:4})
const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.85})
const details=new T.MeshStandardMaterial({vertexColors:true,roughness:.8})
const paving=new T.MeshStandardMaterial({vertexColors:true,roughness:.97})
paving.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 surface;').replace('#include <begin_vertex>','#include <begin_vertex>\nsurface=(modelMatrix*vec4(position,1.)).xz;')
  fb(s,'#include <common>','varying vec2 surface;')
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 a=surface*vec2(.37,.53);
    float mottling=sin(a.x+sin(a.y*.68))*cos(a.y*.71)+.42*sin(a.x*.29+a.y*.53);
    float fine=sin(surface.x*7.2)*sin(surface.y*6.7);
    fine*=1.-smoothstep(.26,1.0,max(fwidth(surface.x),fwidth(surface.y)));
    diffuseColor.rgb*=.98+.054*mottling+.027*fine;`)
}

const night={value:0}
function fb(shader,key,defines){
  shader.fragmentShader=shader.fragmentShader.replace(key,defines+'\n'+key)
}
ground.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 field;').replace('#include <begin_vertex>','#include <begin_vertex>\nfield=(modelMatrix*vec4(position,1.)).xz;')
  fb(s,'#include <common>','varying vec2 field;')
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat n=sin(field.x*.024+sin(field.y*.013))*sin(field.y*.026)+.22*sin(field.x*.242)*cos(field.y*.239); diffuseColor.rgb*=mix(vec3(.60,.75,.54),vec3(1.04,1.01,.90),smoothstep(-.9,.9,n));')
}
fabric.onBeforeCompile=s=>{
  s.uniforms.night=night
  fb(s,'#include <common>','uniform float night; varying vec2 wallUv; varying vec4 style;')
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 motif; varying vec2 wallUv; varying vec4 style;').replace('#include <begin_vertex>','#include <begin_vertex>\nwallUv=uv; style=motif;')
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 windowLight=vec3(0.);
    if(style.x>0.5){
      float id=style.y;
      float stepW=style.z;
      float storey=style.w;
      vec2 f=vec2(fract(wallUv.x/stepW),fract(wallUv.y/storey));
      vec2 cell=floor(vec2(wallUv.x/stepW,wallUv.y/storey));
      float luck=fract(sin(dot(cell,vec2(13.252,71.753))+id*.93)*37814.13);
      float aa=clamp(fwidth(f.x)*.55,.008,.18);
      float ab=clamp(fwidth(f.y)*.55,.008,.18);
      float first=1.-step(1.,cell.y);
      float commercial=first*step(.70,id);
      float left=mix(.19,.09,commercial), right=1.-left;
      float opening=smoothstep(left-aa,left+aa,f.x)*(1.-smoothstep(right-aa,right+aa,f.x))*
          smoothstep(.28-ab,.28+ab,f.y)*(1.-smoothstep(.83-ab,.83+ab,f.y));
      float frame=max(1.-smoothstep(.017,.035,abs(f.x-.5)),1.-smoothstep(.008,.024,abs(f.y-.69)));
      float rim=smoothstep(left-.065-aa,left-.065+aa,f.x)*(1.-smoothstep(right+.065-aa,right+.065+aa,f.x))*
          smoothstep(.22-ab,.22+ab,f.y)*(1.-smoothstep(.88-ab,.88+ab,f.y));
      float lit=step(.69,luck)*night;
      vec3 glass=mix(vec3(.032,.058,.064),vec3(.15,.24,.25),smoothstep(.15,.85,f.y));
      glass*=mix(.72,1.28,luck);
      diffuseColor.rgb*=1.+.24*rim-.20*exp(-f.y*16.);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(glass,vec3(.31,.30,.23),frame*.74),opening);
      float edge=min(f.y,1.-f.y);
      float course=1.-smoothstep(.012,.043,edge);
      diffuseColor.rgb*=1.-.30*course;
      float side=step(.15,f.x)*(1.-step(.85,f.x));
      float freq=fwidth(wallUv.y/storey)*18.;
      float shutter=mix(.26,1.-smoothstep(.10-min(.086,freq*.20),.22+min(.34,freq*.40),abs(fract(f.y*18.)-.5)),1.-smoothstep(.13,.50,freq));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.13,.13)+vec3(.045)*shutter,commercial*side*opening*.72);
      windowLight=opening*(1.-frame*.72)*(lit+night*commercial*.12)*vec3(.68,.32,.097);
      float grain=(sin(wallUv.x*5.7)*sin(wallUv.y*8.31)+sin(wallUv.x*12.73+wallUv.y*8.1))*.012;
      diffuseColor.rgb*=1.+grain;
    }
    float entryCenter=style.x>1.5?(style.x-1.)*.5:style.x<-.5?-style.x*.5:-100.;
    if(entryCenter>=0.){
      float dx=abs(wallUv.x-entryCenter),dy=wallUv.y;
      float seam=max(.012,min(.20,fwidth(wallUv.x)));
      float trim=(1.-smoothstep(.62-seam,.62+seam,dx))*(1.-smoothstep(2.22-seam,2.22+seam,dy));
      float door=(1.-smoothstep(.48-seam,.48+seam,dx))*(1.-smoothstep(2.04-seam,2.04+seam,dy));
      vec3 doorColor=mix(vec3(.068,.080,.076),vec3(.14,.12,.084),smoothstep(.15,1.95,dy));
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.62,trim);
      diffuseColor.rgb=mix(diffuseColor.rgb,doorColor,door);
    }`).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance += windowLight;')
}
class Batch{
  constructor(){this.p=[];this.c=[];this.u=[];this.a=[]}
  tri(a,b,c,color,uv=[[0,0],[0,0],[0,0]],motif=[0,0,1,1]){
    for(const [i,p] of [a,b,c].entries()){this.p.push(p.x,p.y,-p.z);this.c.push(color.r,color.g,color.b);this.u.push(...uv[i]);this.a.push(...motif)}
  }
  q(a,b,c,d,col,u=0,h=0,style){
    this.tri(a,b,c,col,[[0,0],[u,0],[u,h]],style);this.tri(a,c,d,col,[[0,0],[u,h],[0,h]],style)
  }
  geom(){
    const g=new T.BufferGeometry()
    for(const [k,a,s] of [['position',this.p,3],['color',this.c,3],['uv',this.u,2],['motif',this.a,4]])g.setAttribute(k,new T.Float32BufferAttribute(a,s))
    g.computeVertexNormals();g.computeBoundingSphere();return g
  }
  mesh(g,mat,shadow=false){
    if(!this.p.length)return
    const m=new T.Mesh(this.geom(),mat);m.castShadow=m.receiveShadow=shadow;g.add(m);return m
  }
}
const point=(x,y,z)=>({x,y,z})
function fill(batch,rings,y,c){
  const [outer,...holes]=rings
  const pts=outer.concat(...holes)
  for(const ids of T.ShapeUtils.triangulateShape(outer,holes)){
    let [a,b,d]=ids.map(i=>pts[i])
    if((b.x-a.x)*(d.y-a.y)-(b.y-a.y)*(d.x-a.x)<0)[b,d]=[d,b]
    batch.tri(point(a.x,y,a.y),point(b.x,y,b.y),point(d.x,y,d.y),c)
  }
}
function stroke(batch,pts,w,y,c){
  if(pts.length<2)return
  const pairs=pts.map((p,i)=>{
    const a=pts[Math.max(i-1,0)],b=pts[Math.min(i+1,pts.length-1)]
    const q=p.clone().sub(a).normalize(),r=b.clone().sub(p).normalize()
    const d=q.clone().add(r).normalize();if(d.lengthSq()<.1)d.copy(r)
    d.set(-d.y,d.x)
    const normal=i?new T.Vector2(-q.y,q.x):new T.Vector2(-r.y,r.x)
    const n=clamp(1/Math.max(.5,d.dot(normal)),1,2)*w/2
    return [point(p.x+d.x*n,y,p.y+d.y*n),point(p.x-d.x*n,y,p.y-d.y*n)]
  })
  for(let i=1;i<pairs.length;i++){const [a,b]=pairs[i-1],[c1,d]=pairs[i];batch.q(a,b,d,c1,c)}
}
function box(batch,c,x,y,z,w,h,l,angle=0){
  const a=Math.cos(angle),b=Math.sin(angle)
  const p=(u,t,k)=>point(x+a*u-b*k,y+t,z+b*u+a*k)
  const lo=[p(-w/2,0,-l/2),p(w/2,0,-l/2),p(w/2,0,l/2),p(-w/2,0,l/2)]
  const hi=[p(-w/2,h,-l/2),p(w/2,h,-l/2),p(w/2,h,l/2),p(-w/2,h,l/2)]
  for(let i=0;i<4;i++){const j=(i+1)%4;batch.q(lo[i],lo[j],hi[j],hi[i],c)}
  batch.q(hi[0],hi[1],hi[2],hi[3],c)
}
function inside(x,y,poly){
  let odd=false
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j]
    if((a.y>y)!=(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)odd=!odd
  }
  return odd
}
export function roadY(id,klass,layer,bridge){
  if(id.startsWith('w500030026:'))return .112
  return layer>0?layer*4.8:bridge?1.1:.112
}
const routeNear=(x,z)=>x>900&&x<2000&&z>-300&&z<1670
const detailed=(x,z)=>routeNear(x,z)||x>-1440&&x<-890&&z>370&&z<860
function roadSpace(roads){
  const index=new Map(), key=(x,z)=>Math.floor(x/32)+':'+Math.floor(z/32)
  for(const [id,w,c,layer,bridge,a] of roads){
    if(layer!==0&&!id.startsWith('w500030026:'))continue
    for(let i=2;i<a.length;i+=2){
      const [x,z,u,v]=a.slice(i-2,i+2), dx=u-x,dz=v-z,len=dx*dx+dz*dz
      if(len<.04)continue
      const r=w/2+6
      for(let ix=Math.floor((Math.min(x,u)-r)/32);ix<=Math.floor((Math.max(x,u)+r)/32);ix++)
        for(let iz=Math.floor((Math.min(z,v)-r)/32);iz<=Math.floor((Math.max(z,v)+r)/32);iz++){
          const k=ix+':'+iz
          if(!index.has(k))index.set(k,[])
          index.get(k).push([x,z,dx,dz,len,w/2])
        }
    }
  }
  return (x,z)=>{
    let clearance=Infinity
    for(const [a,b,dx,dz,len,half] of index.get(key(x,z))||[]){
      const t=clamp(((x-a)*dx+(z-b)*dz)/len,0,1)
      clearance=Math.min(clearance,Math.hypot(x-a-t*dx,z-b-t*dz)-half)
    }
    return clearance
  }
}
function entrance(p,clearance){
  let best=-Infinity, edge=-1
  const ccw=p.reduce((a,q,i)=>a+cross(q,p[(i+1)%p.length]),0)>0
  for(let i=0;i<p.length;i++){
    const a=p[i], b=p[(i+1)%p.length], len=a.distanceTo(b)
    if(len<1.3)continue
    const sign=ccw?1:-1, nx=(b.y-a.y)/len*sign, nz=(a.x-b.x)/len*sign
    const x=(a.x+b.x)/2,z=(a.y+b.y)/2
    const gap=clearance(x+nx*.8,z+nz*.8), ahead=clearance(x+nx*3,z+nz*3)
    const street=gap>.3&&gap<5.5&&ahead<gap?8-gap:0
    const score=Math.min(len,9)*.55+street-(gap<-.25?4:0)
    if(score>best){best=score;edge=i}
  }
  return edge
}
function structure(batch,ornament,b,clearance,shop){
  const [id,base,src,type,...coords]=b, rings=coords.map(ring), p=rings[0], seed=hash(id), rand=rng(seed)
  const x=p[0].x,z=p[0].y
  const area=Math.abs(p.reduce((a,q,i)=>a+cross(q,p[(i+1)%p.length]),0)/2)
  const light=style=>rgb(wallColors[seed%wallColors.length]).multiplyScalar(style)
  const mainEntry=base>1.72&&type!=='roof'?entrance(p,clearance):-1
  const floors=clamp(Math.round(base/3.1),1,24)
  const h=src==='type-estimate'&&base>5&&area>63&&routeNear(x,z)?base+([0,0,3.1,6.2,9.3][Math.floor(rand()*5)]):base
  fill(batch,rings,h,light(.83+rand()*.33))
  for(const [ri,r] of rings.entries()){
    const winding=r.reduce((a,q,i)=>a+cross(q,r[(i+1)%r.length]),0)>0
    for(let i=0;i<r.length;i++){
      let a=r[i],d=r[(i+1)%r.length]
      if(winding!==(ri===0))[a,d]=[d,a]
      const len=a.distanceTo(d)
      if(len<.1)continue
      const bays=clamp(Math.round(len/(2.9+rand()*.65)),1,130), storey=clamp(h/(floors+Math.round((h-base)/3.1)),2.7,3.6)
      const ux=(d.x-a.x)/len,uz=(d.y-a.y)/len,nx=uz,nz=-ux, ang=Math.atan2(uz,ux)
      const midX=(a.x+d.x)/2,midZ=(a.y+d.y)/2
      const col=light(.86+rand()*.22), motif=[h>4.9&&len>2.1?1:0,seed%997/997,len/bays,storey]
      if(ri===0&&i===mainEntry&&detailed(x,z)){
        const doorW=Math.min(len*.72,1.24), doorH=Math.min(h-.17,2.32), lo=(len-doorW)/2, hi=lo+doorW
        const at=(u,y,normal=0)=>point(a.x+ux*u+nx*normal,y,a.y+uz*u+nz*normal)
        function panel(p,q,u,y){
          const uv=[[p,u],[q,u],[q,y],[p,y]]
          const A=at(p,u),B=at(q,u),C=at(q,y),D=at(p,y)
          batch.tri(A,B,C,col,uv.slice(0,3),motif)
          batch.tri(A,C,D,col,[uv[0],uv[2],uv[3]],motif)
        }
        panel(0,lo,0,h);panel(hi,len,0,h);panel(lo,hi,doorH,h)
        batch.q(at(lo,0,-.14),at(hi,0,-.14),at(hi,doorH,-.14),at(lo,doorH,-.14),rgb([0x465251,0x63564a,0x575845,0x495a59][seed%4]))
        batch.q(at(lo,0),at(lo,0,-.14),at(lo,doorH,-.14),at(lo,doorH),light(.77))
        batch.q(at(hi,0,-.14),at(hi,0),at(hi,doorH),at(hi,doorH,-.14),light(.77))
        batch.q(at(lo,doorH),at(lo,doorH,-.14),at(hi,doorH,-.14),at(hi,doorH),light(.79))
        if(detailed(x,z)&&clearance(midX+nx*.33,midZ+nz*.33)>.4){
          box(ornament,light(1.10),midX+nx*.26,0,midZ+nz*.26,doorW+.32,.16,.52,ang)
          box(ornament,light(.91),midX+nx*.28,doorH+.035,midZ+nz*.28,doorW+.44,.13,.62,ang)
          box(ornament,rgb(0xb2a28b),midX-ux*.39-nx*.095,doorH*.45,midZ-uz*.39-nz*.095,.075,.17,.032,ang)
        }
      }else{
        if(ri===0&&i===mainEntry)motif[0]=motif[0]?1+len:-len
        batch.q(point(a.x,0,a.y),point(d.x,0,d.y),point(d.x,h,d.y),point(a.x,h,a.y),col,len,h,motif)
      }
      if(!detailed(x,z)||len<3.4||area<34||h<5)continue
      const cap=light(.92)
      box(ornament,cap,midX,h,midZ,len,.52,.21,ang)
      const gap=clearance(midX+nx*.62,midZ+nz*.62)
      if(shop&&i===mainEntry&&ri===0&&len>4.4&&gap>.70){
        const color=rgb(shop==='restaurant'||shop==='cafe'?0x994e44:0x48706d), w=Math.min(3.3,len-1.4)
        box(ornament,color,midX+nx*.11,2.69,midZ+nz*.11,w,.34,.19,ang)
        box(ornament,color,midX+nx*.42,2.68,midZ+nz*.42,w+.12,.10,.68,ang)
      }
      if(i!==mainEntry&&ri===0&&len>4.4&&len<31&&gap>1.60&&gap<6){
        const storefront=!!shop||((seed+i*17)%11===0&&type==='commercial'), count=storefront?clamp(Math.floor(len/2.7),1,5):1
        const span=Math.min(len-.46,count*2.45), fascia=rgb([0x4d5c56,0x9b7147,0x637166,0x774c40][(seed+i)%4])
        for(let k=0;k<count;k++){
          const at=(k+.5)*span/count-span/2, bx=midX+at*ux,bz=midZ+at*uz
          const bay=Math.min(span/count-.12,storefront?2.22:1.37)
          box(ornament,light(1.10),bx+nx*.11,.14,bz+nz*.11,bay+.24,2.54,.18,ang)
          box(ornament,rgb(storefront?0x35474b:0x584938),bx+nx*.215,.18,bz+nz*.215,bay,2.25,.065,ang)
          box(ornament,cap,bx+nx*.25,.14,bz+nz*.25,.065,2.31,.065,ang)
          if(storefront){
            box(ornament,fascia,bx+nx*.24,2.46,bz+nz*.24,bay+.18,.34,.22,ang)
            box(ornament,fascia,bx+nx*.64,2.44,bz+nz*.64,bay+.30,.11,.80,ang)
            box(ornament,rgb(0xb9b29f),bx+nx*.62,.02,bz+nz*.62,bay+.12,.16,.62,ang)
          }else{
            box(ornament,cap,bx+nx*.40,2.59,bz+nz*.40,bay+.40,.14,.65,ang)
          }
        }
      }
      if((seed+i)%5<2 && ri===0 && len<29 && gap>1.42){
        const w=Math.min(5.6,len*.63)
        const shift=((seed+i)%4-1.5)*Math.min(.65,(len-w)/4)
        const bx=midX+nx*.39+ux*shift,bz=midZ+nz*.39+uz*shift
        for(let y=storey;y<h-.9;y+=storey){
          box(ornament,light(1.06),bx,y,bz,w,.15,.91,ang)
          box(ornament,light(.65),bx+nx*.4,y+.12,bz+nz*.4,w,.58,.13,ang)
          box(ornament,cap,bx+nx*.43,y+.72,bz+nz*.43,w,.10,.15,ang)
          if((seed+i+Math.round(y/storey))%7===0){
            const cloth=rgb([0x9b584b,0xc4a864,0x4f726d,0xa591a0,0xd4c8b1][(seed+i)%5])
            box(ornament,cloth,bx+w*.23*ux+nx*.52,y+.37,bz+w*.23*uz+nz*.52,.49,.45,.048,ang)
            box(ornament,rgb(0x736752),bx-w*.29*ux+nx*.28,y+.15,bz-w*.29*uz+nz*.28,.46,.26,.33,ang)
          }
        }
      }
    }
  }
  if(h>6&&detailed(x,z)&&area>58&&seed%3!==0){
    const cx=p.reduce((a,q)=>a+q.x,0)/p.length,cz=p.reduce((a,q)=>a+q.y,0)/p.length
    if([[-1.8,-1.5],[1.8,-1.5],[-1.8,1.5],[1.8,1.5]].every(([a,b])=>inside(cx+a,cz+b,p))&&!rings.slice(1).some(r=>inside(cx,cz,r))){
      box(ornament,light(1.1),cx,h,cz,3.3,1.9,2.75)
      if(seed%4===0)box(ornament,rgb(0x333b37),cx,h+1.9,cz,1.4,.85,1.4)
    }
  }
  return mainEntry>=0
}
const skyTop=new T.Color(),skyBottom=new T.Color(),sunDir=new T.Vector3()
const skyUniforms={top:{value:skyTop},bottom:{value:skyBottom},sun:{value:sunDir},dusk:{value:0},skyTex:{value:null}}
const vertexSky=`varying vec3 p; void main(){p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const hashG=`float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise2(vec2 x){vec2 i=floor(x),f=fract(x);vec2 u=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+1.),u.x),u.y);}`
const fragmentSky=`uniform vec3 top,bottom,sun; uniform float dusk; uniform sampler2D skyTex; varying vec3 p;
${hashG}
void main(){vec3 d=normalize(p);float ey=max(0.,d.y);
vec3 c=mix(bottom,top,smoothstep(-.055,.44,d.y)); float ds=max(0.,dot(d,sun));
float az=atan(dot(d.xz,vec2(sun.z,-sun.x)),dot(d.xz,sun.xz));
float lat=asin(clamp(d.y,0.,1.));
float u=fract(.5+az/6.2831853);
float elev=clamp(.002+lat*.6356,.002,.998);
vec3 photo=texture2D(skyTex,vec2(u,elev)).rgb;
float solar=smoothstep(.039,.14,length(vec2(az,lat-.145)));
vec3 neighbouring=(texture2D(skyTex,vec2(fract(u-.024),elev)).rgb+texture2D(skyTex,vec2(fract(u+.024),elev)).rgb)*.5;
photo=mix(neighbouring,photo,solar);
float graphic=smoothstep(.012,.098,ey)*(1.-dusk);
c=mix(c,photo*vec3(.86,.91,1.05),graphic*.82);
c+=vec3(.71,.35,.13)*(pow(ds,30.)*.35+pow(ds,130.)*.44)*(1.-dusk)*smoothstep(-.02,.11,d.y);
c+=vec3(1.,.62,.24)*smoothstep(.99983,.99996,ds)*(1.-dusk)*2.1;
float st=step(.9987,h(floor(d.xz/max(.16,d.y)*480.)))*smoothstep(.10,.49,d.y);
c+=st*vec3(.20,.27,.34)*dusk*dusk;
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`
const waterShader={uniforms:{color:{value:new T.Color()},tDiffuse:{value:null},textureMatrix:{value:null},elapsed:{value:0},dusk:{value:0}},
vertexShader:`uniform mat4 textureMatrix; varying vec4 uvp; varying vec3 wp;
void main(){uvp=textureMatrix*vec4(position,1.);wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
fragmentShader:`uniform vec3 color; uniform sampler2D tDiffuse; uniform float elapsed,dusk; varying vec4 uvp; varying vec3 wp;
void main(){
vec2 p=wp.xz; vec2 uv=uvp.xy/uvp.w;
float a=sin(p.x*.81+p.y*.43+elapsed*1.7),b=sin(p.x*.27-p.y*.76-elapsed*1.04),c=sin(p.x*.11+p.y*.16+elapsed*.83);
vec2 ripple=vec2(a*.6+c*.3,b-a)*mix(.004,.001,clamp(distance(cameraPosition,wp)/850.,0.,1.));
vec3 ref=texture2D(tDiffuse,clamp(uv+ripple,.001,.999)).rgb;
float fres=pow(1.-abs(normalize(cameraPosition-wp).y),3.);
float glitter=pow(max(0.,.5+.16*(a+b+c)),9.);
vec3 tint=mix(vec3(.052,.094,.072),vec3(.011,.022,.032),dusk);
gl_FragColor=vec4(mix(tint,ref,.18+fres*.62)+glitter*vec3(.12,.084,.027)*(1.-dusk),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}
function layWater(world,scene,small,wet){
  const b=new Batch(), col=rgb(0x18534e)
  for(const a of wet)fill(b,a.map(ring),0,col)
  const geo=b.geom()
  geo.rotateX(Math.PI/2)
  const mirror=new Reflector(geo,{color:0x4d756c,textureWidth:small?320:704,textureHeight:small?200:448,multisample:0,shader:waterShader,clipBias:.0002})
  mirror.rotation.x=-Math.PI/2;mirror.position.y=-1.32
  scene.add(mirror)
  const bank=new Batch()
  for(const [id,name,flat] of world.water){
    const p=ring(flat)
    const col=rgb(name.toLowerCase().includes('uttara lake')?0x969275:0x8b8b68)
    for(let i=0;i<p.length;i++){
      const a=p[i],d=p[(i+1)%p.length]
      bank.q(point(a.x,0,a.y),point(d.x,0,d.y),point(d.x,-1.35,d.y),point(a.x,-1.35,a.y),col)
      bank.q(point(d.x,0,d.y),point(a.x,0,a.y),point(a.x,-1.35,a.y),point(d.x,-1.35,d.y),col)
    }
  }
  const banks=bank.mesh(scene,details);banks.receiveShadow=!small
  return mirror
}
function treeGroup(points,scene,small){
  const g=new T.IcosahedronGeometry(1,1), m=new T.MeshStandardMaterial({roughness:1})
  const tree=new T.InstancedMesh(g,m,points.length*4), d=new T.Object3D(), r=rng(9873)
  const trunk=new T.InstancedMesh(new T.CylinderGeometry(.72,1,1,5),new T.MeshStandardMaterial({color:0x5e4d38}),points.length)
  const palette=[0x455b24,0x5c662c,0x40552e,0x627239,0x6b713d]
  let i=0
  for(const [x,z] of points){
    const h=3.8+r()*8.9
    for(let crown=0;crown<4;crown++){
      const ang=crown*2.4+r()*.7,k=crown===0?0:h*(.15+r()*.13),j=1-r()*.26
      d.position.copy(v(x+Math.cos(ang)*k,h*(.63+r()*.16),z+Math.sin(ang)*k))
      d.scale.set(h*.34*j,h*.31*j,h*.32*j);d.rotation.y=r()*7;d.updateMatrix()
      tree.setMatrixAt(i*4+crown,d.matrix);tree.setColorAt(i*4+crown,rgb(palette[(i+crown*3)%palette.length]))
    }
    d.position.copy(v(x,h*.21,z));d.scale.set(.13+h*.023,h*.42,.13+h*.023);d.updateMatrix();trunk.setMatrixAt(i++,d.matrix)
  }
  tree.castShadow=!small;tree.receiveShadow=!small
  scene.add(tree,trunk)
}
function bankTrees(shore,allBuildings,green){
  const result=[], r=rng(67324), index=new Map(), key=(x,y)=>Math.floor(x/32)+':'+Math.floor(y/32)
  for(const b of allBuildings){
    if(!routeNear(b[4][0],b[4][1]))continue
    const p=ring(b[4]),minX=Math.min(...p.map(q=>q.x))-4,maxX=Math.max(...p.map(q=>q.x))+4,minY=Math.min(...p.map(q=>q.y))-4,maxY=Math.max(...p.map(q=>q.y))+4
    for(let i=Math.floor(minX/32);i<=Math.floor(maxX/32);i++)for(let j=Math.floor(minY/32);j<=Math.floor(maxY/32);j++){
      const k=i+':'+j;if(!index.has(k))index.set(k,[]);index.get(k).push([minX,minY,maxX,maxY])
    }
  }
  const clear=(x,z)=>!(index.get(key(x,z))||[]).some(([a,b,c,d])=>x>a&&x<c&&z>b&&z<d)
  for(const [,,flat] of shore){
    const p=ring(flat)
    if(!p.some(q=>routeNear(q.x,q.y)))continue
    for(let i=0;i<p.length;i++){
      const a=p[i],b=p[(i+1)%p.length],d=b.clone().sub(a),len=d.length()
      if(len<8)continue
      d.normalize()
      for(let at=5+r()*7;at<len-3;at+=6+r()*8){
        const off=2.2+r()*5
        for(const side of [-1,1]){
          const x=a.x+d.x*at+d.y*side*off,z=a.y+d.y*at-d.x*side*off
          if(clear(x,z)&&!inside(x,z,p)&&r()<.82){result.push([x,z]);break}
        }
      }
    }
  }
  for(const [,flat] of green){
    const p=ring(flat),minX=Math.min(...p.map(q=>q.x)),maxX=Math.max(...p.map(q=>q.x)),minY=Math.min(...p.map(q=>q.y)),maxY=Math.max(...p.map(q=>q.y))
    const n=clamp(Math.round((maxX-minX)*(maxY-minY)/130),0,125)
    for(let i=0;i<n;i++){const x=mix(minX,maxX,r()),z=mix(minY,maxY,r());if(inside(x,z,p)&&clear(x,z))result.push([x,z])}
  }
  return result
}
function traffic(roads,scene){
  const r=rng(848421), picks=[]
  for(const [id,w,c,l,bridge,flat] of roads){
    if(c<2||l<0||w<4||!routeNear(flat[0],flat[1]))continue
    const p=ring(flat), len=[0]
    for(let i=1;i<p.length;i++)len.push(len[i-1]+p[i-1].distanceTo(p[i]))
    const total=len.at(-1),count=Math.floor(total/47)
    for(let i=0;i<count;i++)picks.push({p,len,total,phase:r(),speed:5+r()*6,side:(r()>.5?1:-1)*w*.20,elev:roadY(id,c,l,bridge)})
  }
  const car=new T.InstancedMesh(new T.BoxGeometry(1.64,1.12,3.25),new T.MeshStandardMaterial({roughness:.53}),picks.length)
  const top=new T.InstancedMesh(new T.BoxGeometry(1.34,.47,1.75),new T.MeshStandardMaterial({color:0x385659,roughness:.38}),picks.length)
  const dims=new T.Object3D()
  const palette=[0xe8e4d1,0xbfc6c1,0x394d56,0x3c7149,0xb64933]
  picks.forEach((_,i)=>car.setColorAt(i,rgb(palette[i%palette.length])))
  scene.add(car,top)
  return t=>{
    for(const [i,f] of picks.entries()){
      const at=((f.phase+t*f.speed/f.total)%1)*f.total
      let k=1;while(k<f.len.length-1&&f.len[k]<at)k++
      const a=f.p[k-1],b=f.p[k],d=Math.max(.001,f.len[k]-f.len[k-1]),u=(at-f.len[k-1])/d,dx=(b.x-a.x)/d,dz=(b.y-a.y)/d
      const s=clamp(Math.min(at,f.total-at)/4,.001,1)
      dims.scale.setScalar(s);dims.rotation.y=Math.atan2(dx,-dz)
      dims.position.copy(v(mix(a.x,b.x,u)-dz*f.side,.61+f.elev,mix(a.y,b.y,u)+dx*f.side))
      dims.updateMatrix();car.setMatrixAt(i,dims.matrix)
      dims.position.y+=.68*s;dims.updateMatrix();top.setMatrixAt(i,dims.matrix)
    }
    car.instanceMatrix.needsUpdate=top.instanceMatrix.needsUpdate=true
  }
}
const worksites=[[1362,696,10,8,2],[-1080,647,15,12,3],[-1282,671,14,11,2]]
function addWorksites(scene,small){
  const b=new Batch(), concrete=rgb(0x9c978b), brick=rgb(0x975f49), metal=rgb(0x5d6055), hoard=rgb(0x416b65)
  for(const [x,z,w,l,floors] of worksites){
    box(b,rgb(0xb39a76),x,.02,z,w,.14,l)
    for(let story=0;story<floors;story++){
      const y=story*2.9+.17
      for(const dx of [-(w-2)*.46,0,(w-2)*.46])for(const dz of [-(l-2)*.45,(l-2)*.45]){
        box(b,concrete,x+dx,y,z+dz,.31,3.01,.33)
        if(story===floors-1)for(const skew of [-.095,.095]){
          box(b,metal,x+dx+skew,y+2.93,z+dz+skew,.033,.83,.035)
        }
      }
      box(b,concrete,x,y,z,w-1.55,.18,l-1.35)
      if(story===0){
        box(b,brick,x-w*.24,y+.18,z+l*.31,w*.37,1.17,.25)
        box(b,brick,x+w*.19,y+.18,z+l*.31,w*.18,.76,.25)
      }
    }
    const cage=x+w*.40
    for(const dz of [-l*.38,0,l*.38])box(b,metal,cage,.17,z+dz,.074,3.3+floors*1.9,.075)
    for(let y=.85;y<3.3+floors*1.9;y+=1.6){
      box(b,metal,cage,y,z,.09,.08,l*.82)
      if(y>1)box(b,rgb(0x9c8460),cage-.40,y,z,.81,.075,l*.80)
    }
    for(const side of [-1,1]){
      box(b,hoard,x+side*(w-2)*.27,.16,z-l*.48,(w-2)*.45,1.46,.09)
      box(b,metal,x+side*w*.47,.16,z-l*.48,.12,1.56,.14)
    }
    box(b,rgb(0xdba953),x-w*.23,1.07,z-l*.537,w*.19,.25,.028)
    for(let i=0;i<6;i++)box(b,brick,x-w*.43+i*.33,.17+i%3*.10,z+l*.29,.26,.18,.65)
  }
  b.mesh(scene,details,!small)
}
function addWalkers(scene,roads){
  const walkers=roads.lamps.filter((_,i)=>i%3===0), count=walkers.length
  const mesh=(shape,c)=>new T.InstancedMesh(shape,new T.MeshStandardMaterial({color:c,roughness:.93}),count)
  const bodies=mesh(new T.BoxGeometry(.36,.54,.22),0xffffff)
  const heads=mesh(new T.IcosahedronGeometry(.114,0),0xffffff)
  const left=mesh(new T.BoxGeometry(.12,.65,.14),0x353d40), right=mesh(new T.BoxGeometry(.12,.65,.14),0x353d40)
  const obj=new T.Object3D(), tones=[0xb98969,0x95684c,0xd19d7e], shirts=[0x9d5c46,0x627d6d,0xceb281,0x536d80,0x8e6c86,0xc9bb9e]
  for(let i=0;i<count;i++){
    bodies.setColorAt(i,rgb(shirts[i%shirts.length]));heads.setColorAt(i,rgb(tones[i%tones.length]))
  }
  scene.add(bodies,heads,left,right)
  return t=>{
    for(const [i,[x,z,dx,dz,side]] of walkers.entries()){
      const phase=t*1.77+i*.83, at=Math.sin(phase*.44)*.68, u=x+dx*at+dz*side*.18,vv=z+dz*at-dx*side*.18
      const swing=Math.sin(phase*2.8)*.25, angle=Math.atan2(dx,-dz)
      obj.rotation.set(0,angle,0)
      for(const [part,y,walk,across] of [[bodies,1.16,0,0],[heads,1.57,0,0],[left,.48,swing,-.1],[right,.48,-swing,.1]]){
        obj.position.copy(v(u+dx*walk+dz*across,y+.11,vv+dz*walk-dx*across));obj.updateMatrix();part.setMatrixAt(i,obj.matrix)
      }
    }
    for(const m of [bodies,heads,left,right])m.instanceMatrix.needsUpdate=true
  }
}
function addMetro(metro,scene,clearance){
  const batch=new Batch(), slab=rgb(0xaaaca2), rail=rgb(0x515757), canopy=rgb(0xb0bcb4), glass=rgb(0x526d68)
  const height=10.5, route=Object.values(metro.routes)
  const northFootprint=metro.stations.find(s=>s.id==='1014196019')?.pts.map(a=>new T.Vector2(...a))||[]
  let stairBays=0, platformStairs=0
  let entranceSign
  if(metro.stations.some(s=>s.id==='1014196019')){
    const label=document.createElement('canvas');label.width=512;label.height=136
    const ctx=label.getContext('2d')
    ctx.fillStyle='#285a54';ctx.fillRect(0,0,512,136)
    ctx.strokeStyle='#e7e8d4';ctx.lineWidth=3;ctx.strokeRect(5,5,502,126)
    ctx.fillStyle='#f4f1db';ctx.font='bold 38px system-ui';ctx.fillText('উত্তরা উত্তর',23,55)
    ctx.font='bold 38px system-ui';ctx.fillText('Uttara North',23,107)
    ctx.strokeRect(414,34,58,64);ctx.font='bold 43px system-ui';ctx.fillText('M',425,79)
    const tex=new T.CanvasTexture(label);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
    entranceSign=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide})
  }
  const viaductPiers=[]
  for(const [routeIndex,{pts}] of route.entries()){
    const p=pts.map(a=>new T.Vector2(...a))
    stroke(batch,p,4.9,height,slab);stroke(batch,p,.28,height+.10,rail)
    for(let i=1;i<p.length;i++){
      const a=p[i-1],b=p[i],d=b.clone().sub(a),l=d.length()
      if(l<.1)continue
      const ang=Math.atan2(d.y,d.x)
      const middle=a.clone().lerp(b,.5)
      box(batch,slab,middle.x,height-1.35,middle.y,l,1.32,4.23,ang)
      for(let at=15;at<l-4;at+=29){
        const pt=a.clone().lerp(b,at/l)
        if(inside(pt.x,pt.y,northFootprint))continue
        const nx=d.y/l,nz=-d.x/l
        for(const offset of [0,2,-2,3.8,-3.8,5.6,-5.6,7.4,-7.4,9,-9]){
          const x=pt.x+offset*nx,z=pt.y+offset*nz
          if(clearance(x,z)<1.34||viaductPiers.some(([a,b])=>(a-x)**2+(b-z)**2<2.4**2))continue
          viaductPiers.push([x,z])
          const cap=height-1.82-routeIndex*.21
          box(batch,slab,x,0,z,1.53,cap+.21,1.52,ang)
          box(batch,slab,(x+pt.x)/2,cap,(z+pt.y)/2,Math.abs(offset)+1.82,.49+routeIndex*.21,1.58,Math.atan2(nz,nx))
          break
        }
      }
    }
  }
  for(const station of metro.stations){
    const pts=station.pts.map(a=>new T.Vector2(...a))
    const ctr=pts.reduce((a,b)=>a.add(b),new T.Vector2()).multiplyScalar(1/pts.length)
    let dir=new T.Vector2(0,1),max=0
    for(let i=0;i<pts.length;i++){
      const d=pts[(i+1)%pts.length].clone().sub(pts[i]);if(d.lengthSq()>max){dir=d.clone().normalize();max=d.lengthSq()}
    }
    if(dir.y<0)dir.negate()
    const stationAxis=dir,across=new T.Vector2(dir.y,-dir.x), angle=Math.atan2(dir.y,dir.x)
    const limits=(vec)=>{const dots=pts.map(a=>a.clone().sub(ctr).dot(vec));return [Math.min(...dots),Math.max(...dots)]}
    const [l0,l1]=limits(dir), [u0,u1]=limits(across), l=l1-l0,w=u1-u0
    ctr.addScaledVector(dir,(l0+l1)/2).addScaledVector(across,(u0+u1)/2)
    const at=(x,z)=>ctr.clone().addScaledVector(dir,x).addScaledVector(across,z)
    const p=(x,y,z)=>{const a=at(x,z);return point(a.x,y,a.y)}
    const north=station.id==='1014196019', concourse=north?4.7:6.45
    const upper=north?[[-44,18,5.4],[22,18,-5.4]].filter(([x,run,z])=>
      [[x-.16,z-1.37],[x+run,z-1.37],[x+run,z+1.37],[x-.16,z+1.37]].every(([u,v])=>{
        const q=at(u,v);return inside(q.x,q.y,pts)
      })): []
    const openings=upper.map(([x,run,z])=>[[x-.16,z-1.37],[x+run,z-1.37],[x+run,z+1.37],[x-.16,z+1.37]].map(([u,v])=>at(u,v)))
    fill(batch,[pts,...openings],height-.2,slab)
    for(const s of [-1,1]){
      const a=at(0,s*w*.34)
      box(batch,slab,a.x,concourse-.64,a.y,l*.94,.64,w*.27,angle)
      if(north){
        const outer=at(0,s*w*.47), inner=at(0,s*4.55)
        box(batch,glass,outer.x,concourse+.015,outer.y,l*.92,.94,.15,angle)
        box(batch,slab,inner.x,concourse-.48,inner.y,l*.94,.48,6.6,angle)
      }else box(batch,glass,a.x,concourse+.42,a.y,l*.92,3.4,w*.27,angle)
      for(let x=-l*.46;x<l*.48;x+=10){
        const f=at(x,s*w*.38)
        if(north){
          const shaft=at(x,s*3.36)
          if(clearance(shaft.x,shaft.y)>1.28){
            box(batch,slab,shaft.x,0,shaft.y,1.34,concourse-.64,1.34,angle)
            box(batch,slab,shaft.x,concourse-1.03,shaft.y,1.47,.52,1.82,angle)
          }
          const spread=w*.46-1.49,crossBeam=at(x,s*(1.49+spread/2))
          box(batch,slab,crossBeam.x,concourse-.66,crossBeam.y,1.48,.66,spread,angle)
          box(batch,slab,f.x,concourse,f.y,.84,16.1-concourse,.86,angle)
        }else box(batch,slab,f.x,0,f.y,1.24,16.1,1.26,angle)
        const e=at(x,s*w*.50)
        box(batch,canopy,e.x,10.7,e.y,.16,4.3,.25,angle)
      }
    }
    if(north){
      const deck=concourse, lower=rgb(0xc4bcab), railMetal=rgb(0x576461)
      const bays=[-l*.33,-l*.09,l*.24]
      for(const [j,center] of bays.entries()){
        const dir=j===1?-1:1, run=13.8, width=2.36, steps=26, rise=(deck-.14)/steps
        const fits=Array.from({length:9},(_,i)=>at(center+dir*run*i/8,0)).every(k=>clearance(k.x,k.y)>1.56)
        if(!fits)continue
        stairBays++
        const landing=at(center+dir*(run+2.204),0)
        box(batch,slab,landing.x,deck-.38,landing.y,4.4,.38,w*.79,angle)
        for(let i=0;i<steps;i++){
          const step=at(center+dir*(i+.5)*run/steps,0), yy=.14+(i+1)*rise
          box(batch,lower,step.x,yy-.19,step.y,run/steps+.008,.19,width,angle)
          for(const sign of [-1,1]){
            const post=at(center+dir*(i+.5)*run/steps,sign*1.15)
            if(i%4===0)box(batch,railMetal,post.x,yy,post.y,.06,.9,.06)
          }
        }
        const railBeam=(across, y0, y1, thickness, width, color)=>{
          let A=center,B=center+dir*run,H=y0,K=y1
          if(A>B){[A,B]=[B,A];[H,K]=[K,H]}
          const c0=across-width/2,c1=across+width/2
          const bottom=[p(A,H-thickness,c0),p(B,K-thickness,c0),p(B,K-thickness,c1),p(A,H-thickness,c1)]
          const top=[p(A,H,c0),p(B,K,c0),p(B,K,c1),p(A,H,c1)]
          for(let w=0;w<4;w++){const next=(w+1)%4;batch.q(bottom[w],bottom[next],top[next],top[w],color)}
          batch.q(...top,color)
        }
        railBeam(0,.08,deck-.15,.26,1.81,slab)
        for(const sign of [-1,1])railBeam(sign*1.15,1.02,deck+.92,.07,.075,railMetal)
        const foot=at(center-dir*2.1,0)
        box(batch,lower,foot.x,.02,foot.y,4.2,.12,3.8,angle)
        for(const side of [-1,1]){
          const pier=at(center+dir*(run+2.204),side*.9)
          box(batch,slab,pier.x,0,pier.y,.42,deck-.24,.42,angle)
        }
        const midPier=at(center+dir*run*.59,0)
        box(batch,slab,midPier.x,0,midPier.y,.39,deck*.59-.11,.39,angle)
        for(const sign of [-1,1]){
          const footing=at(center-dir*.92,sign*1.78)
          box(batch,railMetal,footing.x,.16,footing.y,.11,3.25,.11)
        }
        const hood=at(center-dir*.92,0)
        box(batch,canopy,hood.x,3.4,hood.y,3.26,.19,4.18,angle)
        const signPlace=at(center-dir*2.57,0), sign=new T.Mesh(new T.PlaneGeometry(2.9,.77),entranceSign)
        sign.position.copy(v(signPlace.x,2.83,signPlace.y))
        sign.lookAt(v(signPlace.x-dir*stationAxis.x,2.83,signPlace.y-dir*stationAxis.y))
        scene.add(sign)
      }
      for(const [x,run,z] of upper){
        const count=31, rise=(height-.2-deck)/count
        for(let i=0;i<count;i++){
          const pos=x+(i+.5)*run/count, tread=at(pos,z), top=deck+(i+1)*rise
          const treadLength=run/count
          box(batch,lower,tread.x,top-.24,tread.y,treadLength,.24,2.45,angle)
          for(const sign of [-1,1]){
            const edge=at(pos,z+sign*1.19)
            box(batch,railMetal,edge.x,top+.83,edge.y,treadLength,.055,.075,angle)
            if(i%5===0)box(batch,railMetal,edge.x,top,edge.y,.073,.9,.073)
          }
        }
        for(const sign of [-1,1]){
          const z0=z+sign*.77-.105,z1=z+sign*.77+.105
          const top=[p(x,deck-.05,z0),p(x+run,height-.42,z0),p(x+run,height-.42,z1),p(x,deck-.05,z1)]
          const bottom=top.map(q=>point(q.x,q.y-.28,q.z))
          for(let i=0;i<4;i++){const j=(i+1)%4;batch.q(bottom[i],bottom[j],top[j],top[i],slab)}
          batch.q(...top,slab)
        }
        for(const t of [.22,.49,.76]){
          const stem=at(x+run*t,z)
          box(batch,slab,stem.x,deck,stem.y,.32,(height-.2-deck)*t-.13,.44,angle)
        }
        for(const sign of [-1,1]){
          const edge=at(x+run*.5,z+sign*1.49)
          box(batch,railMetal,edge.x,height-.19,edge.y,run,.75,.09,angle)
        }
        platformStairs++
      }
      for(let i=0;i<17;i++){
        const bar=at((i/16-.5)*l,0)
        box(batch,rgb(0x9faea4),bar.x,20.03,bar.y,.12,.16,3.25,angle)
      }
    }
    for(let i=0;i<12;i++){
      const a=(i/12-.5)*w,b=((i+1)/12-.5)*w
      const y=z=>15.9+4.2*(1-Math.pow(2*z/w,2))
      const col=canopy.clone().multiplyScalar(i%2?.94:1.0)
      batch.q(p(l*.5,y(a),a),p(-l*.5,y(a),a),p(-l*.5,y(b),b),p(l*.5,y(b),b),col)
      batch.q(p(-l*.5,y(a)-.18,a),p(l*.5,y(a)-.18,a),p(l*.5,y(b)-.18,b),p(-l*.5,y(b)-.18,b),col)
    }
  }
  batch.mesh(scene,details,true)
  const src=route[0].pts.map(a=>new T.Vector2(...a)), lengths=[0]
  for(let i=1;i<src.length;i++)lengths.push(lengths.at(-1)+src[i].distanceTo(src[i-1]))
  const train=new T.Group(), carriage=[]
  const mat=c=>new T.MeshStandardMaterial({color:c,roughness:.53})
  const silver=mat(0xdde1da), dark=mat(0x2a484a), green=mat(0x1b7850), red=mat(0xc34c3e)
  const add=(g,m,d,x,y,z)=>{const s=new T.Mesh(new T.BoxGeometry(...d),m);s.position.set(x,y,z);g.add(s);return s}
  for(let i=0;i<6;i++){
    const g=new T.Group()
    add(g,silver,[3.06,2.03,18.2],0,1.22,0)
    add(g,green,[3.11,.29,18.0],0,.83,0)
    add(g,red,[2.97,.23,.1],0,1.2,i===0?-9.16:9.16)
    add(g,dark,[2.96,.78,.1],0,1.76,-9.15)
    add(g,dark,[2.96,.78,.1],0,1.76,9.15)
    for(let j=0;j<7;j++){
      const z=-7.48+j*2.50
      for(const side of [-1,1])add(g,dark,[.045,.62,1.52],side*1.542,1.52,z)
    }
    add(g,dark,[2.27,.24,3.15],0,2.32,3.8)
    add(g,dark,[2.27,.24,3.15],0,2.32,-3.8)
    carriage.push(g);train.add(g)
  }
  scene.add(train)
  const move=t=>{
    for(const [i,g] of carriage.entries()){
      const at=clamp(928-20*t+i*18.7,9,lengths.at(-1)-9)
      let j=1;while(lengths[j]<at)j++
      const a=src[j-1],b=src[j],u=(at-lengths[j-1])/(lengths[j]-lengths[j-1])
      g.position.copy(v(mix(a.x,b.x,u),height+.08,mix(a.y,b.y,u)))
      const d=b.clone().sub(a)
      g.rotation.y=Math.atan2(-d.x,d.y)
    }
  }
  return {move,stairBays,platformStairs,piers:viaductPiers.length}
}
export function build(world,renderer,small,skyTexture,metro,roads,shopEvidence){
  skyUniforms.skyTex.value=skyTexture
  const scene=new T.Scene(), haze=new T.FogExp2(0x9b9f8f,.00061)
  scene.fog=haze
  const sky=new T.Mesh(new T.SphereGeometry(15000,36,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:skyUniforms,vertexShader:vertexSky,fragmentShader:fragmentSky}))
  sky.frustumCulled=false;sky.renderOrder=-1000;scene.add(sky)
  const sun=new T.DirectionalLight(0xffd2aa,2.25), ambient=new T.HemisphereLight(0xb6d8e8,0x8f7862,1.82)
  scene.add(sun,sun.target,ambient)
  sun.castShadow=!small;sun.shadow.mapSize.set(1536,1536);sun.shadow.bias=-.0001;sun.shadow.normalBias=.37
  const sc=sun.shadow.camera;Object.assign(sc,{left:-230,right:230,top:230,bottom:-230,near:2,far:1050});sc.updateProjectionMatrix()
  if(!small){renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap}
  const land=new Batch(), soil=rgb(0xffffff)
  for(const poly of roads.land)fill(land,poly.map(ring),-.035,soil)
  const [x0,z0,x1,z1]=world.bounds, horizon=19000
  for(const [a,b,c,d] of [[-horizon,-horizon,x0,horizon],[x1,-horizon,horizon,horizon],[x0,-horizon,x1,z0],[x0,z1,x1,horizon]])
    fill(land,[ring([a,b,c,b,c,d,a,d])],-.035,soil)
  land.mesh(scene,ground).receiveShadow=true
  const parks=new Batch()
  for(const [id,...a] of world.green)fill(parks,a.map(ring),.012,rgb([0x75854c,0x92975a,0x7e8d55][hash(id)%3]))
  parks.mesh(scene,details)
  const surfaceColors=[0xa09578,0x686c68,0x555d5d,0x505858,0xbab09a,0x9c9686,0xd8cea7].map(rgb)
  const yAt=k=>k===0?.112:k/10
  const roadTiles=new Map()
  for(const [grade,x,z,polys] of roads.tiles){
    const key=x+':'+z
    if(!roadTiles.has(key))roadTiles.set(key,new Batch())
    const b=roadTiles.get(key)
    for(const [kind,...rings] of polys)fill(b,rings.map(ring),yAt(grade),surfaceColors[kind])
  }
  for(const b of roadTiles.values())b.mesh(scene,paving).receiveShadow=!small
  const roadside=new Batch(), lampGlow=new Batch()
  for(const [x,z,dx,dz,side] of roads.lamps){
    const nx=dz*side,nz=-dx*side, a=Math.atan2(nz,nx), pole=rgb(0x515951)
    box(roadside,rgb(0x908e80),x,.11,z,.31,.31,.31)
    box(roadside,pole,x,.42,z,.13,5.7,.13)
    box(roadside,pole,x+nx*.56,5.98,z+nz*.56,1.19,.11,.09,a)
    box(roadside,pole,x+nx*1.11,5.95,z+nz*1.11,.41,.17,.25,a)
    box(lampGlow,rgb(0xfadca4),x+nx*1.10,5.928,z+nz*1.10,.34,.019,.19,a)
  }
  const bridgeWorks=new Batch()
  for(const [id,w,c,layer,bridge,a] of world.roads){
    if(!bridge||layer<0)continue
    const p=ring(a), y=roadY(id,c,layer,bridge), hero=id.startsWith('w500030026:')
    for(let i=1;i<p.length;i++){
      const start=p[i-1],end=p[i],d=end.clone().sub(start),len=d.length()
      if(len<.25)continue
      d.normalize()
      const ang=Math.atan2(d.y,d.x),mid=start.clone().lerp(end,.5)
      box(bridgeWorks,rgb(0x8b887d),mid.x,y-.48,mid.y,len,.43,w+.32,ang)
      for(const side of [-1,1]){
        const rx=mid.x-d.y*w*.49*side,rz=mid.y+d.x*w*.49*side
        box(bridgeWorks,rgb(0xa8a08d),rx,y,rz,len,.38,.25,ang)
        if(hero){
          box(bridgeWorks,rgb(0x647c62),rx,y+.89,rz,len,.075,.08,ang)
          for(let k=1.4;k<len;k+=2.4){
            box(bridgeWorks,rgb(0x697f69),start.x+d.x*k-d.y*w*.49*side,y+.38,start.y+d.y*k+d.x*w*.49*side,.085,.54,.085,ang)
          }
        }
      }
      if(hero)for(const f of [.10,.5,.9]){
        const pier=start.clone().lerp(end,f)
        box(bridgeWorks,rgb(0x939080),pier.x,-2.2,pier.y,1.16,2.2+y-.47,w*.83,ang)
      }
    }
  }
  bridgeWorks.mesh(scene,details,!small)
  roadside.mesh(scene,details,!small)
  const lamps=new T.MeshStandardMaterial({vertexColors:true,roughness:.69,emissive:0xffc689,emissiveIntensity:0})
  lampGlow.mesh(scene,lamps)
  const clearance=roadSpace(world.roads)
  const batches=new Map(), ornaments=new Map()
  const stationIds=new Set(metro.stations.map(s=>'w'+s.id))
  const shops=new Map()
  for(const shop of shopEvidence.shops)
    if(shop.attachment==='unique-cover'||shop.attachment==='same-source-footprint')shops.set(shop.buildingId,shop.kind)
  let entrances=0, recessedEntrances=0
  for(const b of world.buildings){
    if(stationIds.has(b[0]))continue
    const [x,z]=b[4],key=Math.floor(x/380)+':'+Math.floor(z/380)
    if(!batches.has(key)){batches.set(key,new Batch());ornaments.set(key,new Batch())}
    if(structure(batches.get(key),ornaments.get(key),b,clearance,shops.get(b[0]))){entrances++;if(detailed(x,z))recessedEntrances++}
  }
  for(const b of batches.values())b.mesh(scene,fabric,!small)
  for(const b of ornaments.values())b.mesh(scene,details,!small)
  const water=layWater(world,scene,small,roads.water)
  for(const m of [...scene.children])if(m!==water&&m.material===details)m.receiveShadow=!small
  const trees=bankTrees(world.water,world.buildings,world.green).filter(([x,z])=>!worksites.some(([u,v,w,l])=>Math.abs(x-u)<w/2+3.7&&Math.abs(z-v)<l/2+3.7))
  treeGroup(trees,scene,small)
  addWorksites(scene,small)
  const walk=addWalkers(scene,roads), move=traffic(world.roads,scene)
  const metroScene=addMetro(metro,scene,clearance)
  function render(camera,t,light,aim){
    const dusk=clamp((light-.56)/.44,0,1), eve=Math.min(1,light/.56)
    const ang=mix(.73,.065,eve)-dusk*.28
    sunDir.set(-Math.cos(ang)*.97,Math.sin(ang),-.24).normalize()
    sun.target.position.copy(aim);sun.position.copy(aim).addScaledVector(sunDir,620)
    skyTop.copy(rgb(0x3985b0)).lerp(rgb(0x5f819d),eve).lerp(rgb(0x121b32),dusk)
    skyBottom.copy(rgb(0xc5dce0)).lerp(rgb(0xc3aa94),eve).lerp(rgb(0x3b495a),dusk)
    skyUniforms.dusk.value=dusk
    haze.color.copy(skyBottom)
    sun.color.copy(rgb(0xffebd5)).lerp(rgb(0xffae70),eve)
    sun.intensity=mix(2.35,1.7,eve)*(1-dusk*.97)
    ambient.color.copy(rgb(0xb7d8ea)).lerp(rgb(0x5b83ba),dusk)
    ambient.intensity=mix(1.65,.72,dusk)
    night.value=dusk;lamps.emissiveIntensity=dusk*.85
    water.material.uniforms.elapsed.value=t;water.material.uniforms.dusk.value=dusk
    move(t);metroScene.move(t);walk(t)
    renderer.render(scene,camera)
  }
  return {render,stats:{trees:trees.length,buildingTiles:batches.size,buildings:world.buildings.length,entrances,recessedEntrances,mappedShopBuildings:shops.size,roads:world.roads.length,pavedTiles:roads.tiles.length,streetLamps:roads.lamps.length,pedestrians:Math.ceil(roads.lamps.length/3),worksites:worksites.length,water:world.water.length,sectors:world.sectors.length,metroStations:metro.stations.length,metroStairBays:metroScene.stairBays,metroPlatformStairs:metroScene.platformStairs,metroViaductPiers:metroScene.piers}}
}
