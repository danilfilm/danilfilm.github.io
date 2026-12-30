import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

const clamp=x=>Math.min(1,Math.max(0,x)), smooth=x=>x*x*(3-2*x)
const phase=(t,a,b)=>smooth(clamp((t-a)/(b-a)))

type Frame={p:number,chapter:number,text:string,width:number,height:number,portrait:boolean}
const background=typeof document==='undefined'
function surface(w:number,h:number){
 if(background)return new OffscreenCanvas(w,h)
 const c=document.createElement('canvas');c.width=w;c.height=h
 return c
}
async function buildScene(canvas:HTMLCanvasElement|OffscreenCanvas,fonts:FontFaceSet){
 const marker=new FontFace('Caveat','url(marker.ttf)',{weight:'700'})
 fonts.add(await marker.load())
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(26,1,.1,65)
 const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer)
 scene.environment=pmrem.fromScene(room,.023).texture
 scene.environmentIntensity=.38;room.dispose();pmrem.dispose()
 const key=new T.DirectionalLight(0xfafcff,1.35),edge=new T.DirectionalLight(0xe4eeff,3.8)
 key.position.set(-4,6,6);edge.position.set(6,4,-3)
 scene.add(key,edge,new T.HemisphereLight(0xebeefa,0x81818e,.46))
 const material=(color,roughness=.55,metalness=.1)=>new T.MeshStandardMaterial({color,roughness,metalness})
 const wood=material(0x0b0d10,.33),panelEdge=material(0x20262c,.34,.63),steel=material(0x47515e,.29,.85),bolt=material(0x75797c,.32,.82),slot=material(0x080808)
 function mesh(parent,g,m,x,y,z){
  const o=new T.Mesh(g,m);parent.add(o);o.position.set(x,y,z);return o
 }
 function box(parent,w,h,d,m,x,y,z,r=.03){
  return mesh(parent,new RoundedBoxGeometry(w,h,d,4,r),m,x,y,z)
 }
 // Neutral anodised frame, silk-screened markings and separate LED window.
 function sheet(w,h,readback=true){
  const c=surface(w,h)
  const ctx=c.getContext('2d',{willReadFrequently:readback})!,map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
  return {ctx,map}
 }
 function grain(ctx:CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D){
  const data=ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height)
  let seed=547
  for(let i=0;i<data.data.length;i+=4){
   seed=Math.imul(seed,1664525)+1013904223|0
   const c=(seed>>>28)-7
   for(let j=0;j<3;j++)data.data[i+j]+=c
  }
  ctx.putImageData(data,0,0)
 }
 let seed=1273
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 // Long, fine grain on the painted sticks, dings concentrated on the edges.
 function wear(ctx:CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D,wooden=false){
  const w=ctx.canvas.width,h=ctx.canvas.height
  ctx.save()
  for(let i=0;i<(wooden?4800:1550);i++){
   const x=rand()*w,y=rand()*h
   ctx.globalAlpha=rand()*(wooden?.15:.07)
   ctx.strokeStyle=rand()>.42?'#0c0907':'#ffffff'
   ctx.lineWidth=.25+rand()*1.8
   const len=rand()**3*(wooden?490:150)
   ctx.beginPath();ctx.moveTo(x,y)
   ctx.quadraticCurveTo(x+len*.28,y+rand()*5-2,x+len,y+(rand()-.5)*(wooden?7:65));ctx.stroke()
  }
  for(let i=0;i<1200;i++){
   ctx.globalAlpha=rand()*.65
   ctx.fillStyle=rand()>.4?'#b6ad9e':'#262421'
   ctx.fillRect(rand()*w,(rand()>.5?0:h-4)+(rand()-.5)*12,2+rand()**4*24,rand()*4)
  }
  ctx.restore()
 }
 const relief=sheet(1024,512)
 relief.ctx.fillStyle='#b8b8b8';relief.ctx.fillRect(0,0,1024,512)
 wear(relief.ctx,true);grain(relief.ctx)
 relief.map.colorSpace=T.NoColorSpace
 relief.map.wrapS=relief.map.wrapT=T.RepeatWrapping
 const {ctx:g,map:faceMap}=sheet(1800,1470)
 const print=new T.MeshStandardMaterial({map:faceMap,color:0xf2f3f5,roughness:.72,metalness:.015,bumpMap:relief.map,bumpScale:.0018})
 function drawSlate(){
  seed=376
  const grad=g.createLinearGradient(0,245,0,1470)
  grad.addColorStop(0,'#939599');grad.addColorStop(.045,'#d7d9d8');grad.addColorStop(.53,'#e5e6e3');grad.addColorStop(1,'#c7c9c8')
  g.fillStyle=grad;g.fillRect(0,0,1800,1470)
  g.fillStyle='#0b0c0e';g.fillRect(0,0,1800,257)
  function label(text,x,y,size){
   g.font='800 '+size+'px Manrope';g.fillStyle='#1b1b1c';g.textAlign='left';g.fillText(text,x,y)
  }
  function ink(text,x,y,size,maxWidth,tilt=-.02,bold=2){
   g.save();g.translate(x,y);g.rotate(tilt);g.font='700 '+size+'px Caveat'
   g.fillStyle='#111016';g.strokeStyle='#111016';g.lineJoin='round';g.lineWidth=bold;g.globalAlpha=.94
   g.fillText(text,0,0,maxWidth);g.strokeText(text,0,0,maxWidth);g.restore()
  }
  function rule(x,y,x2,y2,width=5){
   g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.strokeStyle='#191920';g.lineWidth=width;g.stroke()
  }
  for(const y of [439,751,867,983,1099,1215,1331])rule(56,y,1744,y)
  for(const x of [540,1060,1410])rule(x,439,x,751)
  for(const x of [810,996,1170,1280,1405,1560])rule(x,983,x,1099)
  rule(1090,1099,1090,1448);rule(558,1215,558,1448)
  label('Проект:',68,380,55)
  ink('ДАНИЛ ФИЛЬМ',363,406,172,1102,-.009,6)
  const names=['Носитель','Сцена','Кадр','Дубль']
  names.forEach((s,j)=>label(s,[128,702,1151,1471][j],510,57))
  ink('А072',91,701,209,397,-.032)
  ink('8-32',592,711,242,426,-.037)
  ink('6',1147,704,240,217,.04)
  ink('2',1494,708,234,236,-.05)
  label('Режиссёр:',72,830,53);ink('Илья Ветролесов',400,848,135,1028,.004)
  label('Оператор:',73,947,53);ink('Артём Светлицын',413,966,133,1030,.002)
  label('Дата:',70,1061,55);ink('25.05.23г',255,1077,132,505,-.014)
  const modes=['День','Ночь','Int','Ext','Mos','Sync']
  const positions=[810,996,1170,1280,1405,1560,1744]
  for(const [j,word] of modes.entries()){
   const x=positions[j],w=positions[j+1]-x
   g.font='800 52px Manrope';g.fillStyle='#18191b';g.textAlign='center'
   g.fillText(word,x+w/2,1058,w-15)
   if([1,2,5].includes(j))rule(x+11,1082,x+w-10,1075,10)
  }
  g.textAlign='left'
  label('Фильтр:',70,1176,53);label('F:',1104,1176,55);ink('18',1170,1203,156,214,-.065)
  label('Shutter:',70,1296,54);label('WB:',579,1296,54)
  label('FPS:',70,1414,54);label('ISO:',579,1414,54)
  wear(g);grain(g)
  faceMap.needsUpdate=true
 }
 drawSlate()
 const {ctx:led,map:ledMap}=sheet(1100,148,false)
 ledMap.generateMipmaps=false;ledMap.minFilter=T.LinearFilter
 const glass=new T.MeshStandardMaterial({map:ledMap,emissiveMap:ledMap,emissive:0xffffff,emissiveIntensity:.82,roughness:.26,metalness:.28})
 const digits=[63,6,91,79,102,109,125,7,127,111]
 function paintDigits(text:string){
  led.fillStyle='#06070a';led.fillRect(0,0,1100,148)
  for(let i=0;i<8;i++){
   led.save();led.translate(47+i*116+Math.floor(i/2)*45,10);led.transform(1,0,-.055,1,7,0)
   for(const [j,[x,y,a]] of [[4,6,0],[78,8,1],[78,66,1],[4,122,0],[4,66,1],[4,8,1],[4,64,0]].entries()){
    const on=digits[+text[i]]&(1<<j)
    led.save();led.translate(x,y);led.rotate(a*Math.PI/2)
    const w=a?54:74
    led.fillStyle=on?'#ff3329':'#241215';led.shadowColor='#ff1800';led.shadowBlur=on?13:0
    led.beginPath();led.moveTo(1,0);led.lineTo(8,-6);led.lineTo(w-8,-6);led.lineTo(w-1,0);led.lineTo(w-8,6);led.lineTo(8,6);led.fill();led.restore()
   }
   if(i%2&&i<7){led.fillStyle='#ff372c';for(const y of [33,87])led.fillRect(112,y,13,13)}
   led.restore()
  }
  ledMap.needsUpdate=true
 }
 function plane(group,w,h,m,x,y,z){
  return mesh(group,new T.PlaneGeometry(w,h),m,x,y,z)
 }
 function stripe(upper:boolean){
  const {ctx,map}=sheet(1800,200)
  ctx.fillStyle='#211e1f';ctx.fillRect(0,0,1800,200)
  ctx.fillStyle='#ebedec'
  for(let i=1;i<5;i++){
   const scale=upper?5.955/5.815:1
   const x=(202+i*390-(upper?140+1800*.14/5.955:0))*scale,d=(upper?140:-140)*scale
   ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+190*scale,0);ctx.lineTo(x+190*scale+d,200);ctx.lineTo(x+d,200);ctx.fill()
  }
  wear(ctx,true);grain(ctx)
  return new T.MeshStandardMaterial({map,roughness:.67,metalness:.025,bumpMap:relief.map,bumpScale:.014,roughnessMap:relief.map})
 }
 function createClapperModel(){
  const rig=new T.Group(),arm=new T.Group();rig.add(arm)
  const joint=-2.68,split=1.94
  arm.position.set(joint,split+.28,0)
  box(rig,5.94,5.04,.158,panelEdge,0,-1.23,0,.076)
  plane(rig,5.84,4.85,print,0,-1.23,.081)
  box(rig,5.91,.88,.125,steel,0,.835,.12,.059)
  box(rig,5.06,.768,.1,slot,0,.835,.163,.048)
  plane(rig,4.72,.628,glass,0,.835,.216)
  for(const x of [-2.84,2.84])for(const y of [.835]){
   const stud=mesh(rig,new T.CylinderGeometry(.047,.054,.024,24),bolt,x,y,.095)
   stud.rotation.x=Math.PI/2
   mesh(rig,new T.CircleGeometry(.025,6),slot,x,y,.109)
  }
  for(const side of [-1,1]){
   const clip=box(rig,.42,.865,.25,wood,side*2.94,-1.664,0,.026)
   clip.rotation.z=.022*side
   const wire=new T.CatmullRomCurve3([[2.79,.205],[2.25,.126],[2.10,.18],[2.055,0],[2.10,-.18],[2.25,-.126],[2.79,-.205]].map(([x,y])=>new T.Vector3(x*side,y-1.664,.158)))
   mesh(rig,new T.TubeGeometry(wire,60,.014,8,false),material(0xd0ceca,.28,.84),0,0,0)
   for(const y of [-.205,.205])box(rig,.083,.086,.055,steel,side*2.765,y-1.664,.145,.024)
  }
  function stick(group,upper){
   const x=upper?-joint:0,y=upper?.06:split-.34
   const w=upper?5.86:6
   box(group,w,.68,.432,wood,x+(6-w)/2,y,0,.028)
   const stripes=stripe(upper)
   for(const side of [1,-1]){
    const face=plane(group,w-.045,.64,stripes,x+(6-w)/2,y,side*.218)
    if(side<0)face.rotation.y=Math.PI
   }
  }
  stick(rig,false);stick(arm,true)
  const shape=new T.Shape()
  shape.moveTo(-3,-.56);shape.lineTo(-3,.5);shape.quadraticCurveTo(-3,.68,-2.83,.68)
  shape.lineTo(-2.39,.68);shape.quadraticCurveTo(-2.32,.68,-2.24,.60)
  shape.lineTo(-1.65,-.18);shape.quadraticCurveTo(-1.48,-.58,-1.82,-.6)
  shape.lineTo(-2.92,-.62);shape.closePath()
  const plate=new T.ExtrudeGeometry(shape,{depth:.052,bevelSegments:4,bevelSize:.014,bevelThickness:.014})
  const plateFinish=steel.clone()
  const brushed=sheet(512,512)
  const b=brushed.ctx
  b.fillStyle='#b9c3cf';b.fillRect(0,0,512,512)
  let seed=814
  function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  for(let i=0;i<8700;i++){
   b.fillStyle=rnd()>.5?'#ffffff1d':'#11182218'
   b.fillRect(rnd()*620-110,rnd()*512,rnd()*120,.7)
  }
  brushed.map.wrapS=brushed.map.wrapT=T.RepeatWrapping
  brushed.map.repeat.set(.6,.68)
  plateFinish.map=brushed.map;plateFinish.metalness=.69
  wear(b,true)
  plateFinish.bumpMap=relief.map;plateFinish.bumpScale=.009
  plateFinish.roughness=.52
  plateFinish.color.setHex(0x47474a)
  for(const side of [1,-1]){
   mesh(rig,plate,plateFinish,0,split,side===1?.239:-.291)
   function screw(parent,x,y,r){
    mesh(parent,new T.CircleGeometry(r*1.38,56),slot,x,y,side*.308)
    mesh(parent,new T.TorusGeometry(r*1.12,.018,12,56),bolt,x,y,side*.322)
    const base=mesh(parent,new T.CylinderGeometry(r*.94,r,.049,48),steel,x,y,side*.34)
    base.rotation.x=Math.PI/2
    mesh(parent,new T.TorusGeometry(r*.84,.016,12,48),bolt,x,y,side*.366)
    const cap=mesh(parent,new T.CylinderGeometry(r*.78,r*.78,.023,48),bolt,x,y,side*.367)
    cap.rotation.x=Math.PI/2
    const hex=mesh(parent,new T.CylinderGeometry(r*.44,r*.43,.01,6),slot,x,y,side*.38)
    hex.rotation.x=Math.PI/2;hex.rotation.y=x*3
   }
   screw(arm,0,0,.138);screw(rig,-2.79,split-.32,.129);screw(rig,-1.92,split-.32,.129)
  }
  // The rear is an inferred satin-black finish with a restrained studio mark.
  const rear=surface(1024,868)
  const rc=rear.getContext('2d')!;rc.fillStyle='#141416';rc.fillRect(0,0,1024,868)
  rc.fillStyle='#e2e8ee';rc.font='100px Anton, sans-serif';rc.textAlign='center';rc.fillText('DANIL FILM',512,464)
  const rearMap=new T.CanvasTexture(rear);rearMap.colorSpace=T.SRGBColorSpace
  mesh(rig,new T.PlaneGeometry(5.87,4.97),new T.MeshStandardMaterial({map:rearMap,roughness:.56}),0,-1.23,-.081).rotation.y=Math.PI
  function rearScene(i){
   rc.clearRect(0,500,1024,180)
   rc.fillStyle='#141416';rc.fillRect(0,500,1024,180)
   rc.fillStyle='#c3cdd7';rc.font='500 33px Manrope, sans-serif'
   rc.fillText('SCENE  /  '+String(i+1).padStart(2,'0'),512,552)
   rearMap.needsUpdate=true
  }
  return {rig,arm,rearScene}
 }
 const {rig,arm,rearScene}=createClapperModel();scene.add(rig)
 // Camera marks: progress, azimuth, elevation, distance, film offset,
 // focus on the slate, roll, batten angle, key-light position and power.
 const marks=[
  [-.28,-1.23,.12,27,.5,.4,0,0,.03,.08,-6,.45],
  [0,-.38,.05,25.9,.5,.404,0,0,.14,.245,-4,1.52],
  [.115,-.25,.04,24.8,.5,.399,0,0,.115,.29,-3,1.42],
  [.27,.52,.11,11.3,.19,.52,.32,-.4,-.14,.33,1,1.7],
  [.336,.61,.09,10.6,.18,.51,.5,-.4,-.15,.33,2,1.4],
  [.405,.04,.16,15,.5,.51,0,1.4,.04,.17,-1,1.26],
  [.473,-.42,.24,7.85,.78,.51,-1.65,1.83,.07,.29,-5,1.72],
  [.545,-.52,.17,7.65,.78,.52,-1.55,1.76,.10,.26,-3,1.8],
  [.62,-.3,-.08,17,.47,.46,0,.1,.09,.19,2,.75],
  [.67,-.94,-.19,15.2,.26,.49,0,0,.19,.235,5,1.55],
  [.748,-.79,-.08,14.8,.255,.5,0,0,.17,.22,-3,1.95],
  [.874,.29,.12,24.3,.5,.41,0,0,-.09,.255,-4,1.4],
  [.93,.16,.06,24.1,.5,.406,0,0,-.055,.33,-2,1.6],
  [.966,.08,.04,23.1,.5,.415,0,-.48,-.024,0,-1,1.5],
  [1,.035,.03,23.6,.5,.415,0,-.48,-.01,0,-1,1.42],
  [1.25,1.1,.1,33,.5,.36,0,0,-.17,0,-5,.45]]
 function sample(p:number){
  const k=Math.max(0,marks.findLastIndex(r=>r[0]<=p))
  const a=marks[k],b=marks[Math.min(k+1,marks.length-1)]
  const u=clamp((p-a[0])/(b[0]-a[0]||1))
  return a.map((v,j)=>{
   const slope=(i:number)=>{
    if(!i||i===marks.length-1)return 0
    const l=marks[i-1],m=marks[i],r=marks[i+1]
    const before=(m[j]-l[j])/(m[0]-l[0]),after=(r[j]-m[j])/(r[0]-m[0])
    return before*after>0?2*before*after/(before+after):0
   }
   return v+(b[j]-v)*smooth(u)+u*(1-u)*(b[0]-a[0])*((1-u)*slope(k)-u*slope(k+1))
  })
 }
 const focal=new T.Vector3(),offset=new T.Vector3()
 const strip=new T.PointLight(0xdce9ff,12,16,2)
 scene.add(strip)
 if(background)await renderer.compileAsync(scene,camera)
 let priorText='',priorChapter=-1
 return ({p,chapter,text,width,height,portrait}:Frame)=>{
  if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false)
  camera.aspect=width/height
  if(text!==priorText){paintDigits(text);priorText=text}
  if(chapter!==priorChapter){rearScene(chapter);priorChapter=chapter}
  const t=clamp(p),[,az,el,dist,cx,cy,fx,fy,roll,opening,lx,power]=sample(p)
  const wide=Math.max(1,camera.aspect/1.72)
  const intro=1-phase(p,.105,.203),outro=phase(p,.817,.902)
  const hero=intro+outro
  const radius=portrait?dist*Math.max(1.25,.73/camera.aspect)*(1+.45*(1-hero)):dist*(1+.1*hero)/Math.min(wide,1.08)
  rig.rotation.z=roll;arm.rotation.z=opening
  focal.set(fx,fy,0).applyEuler(rig.rotation)
  offset.setFromSphericalCoords(radius,Math.PI/2-el,az)
  camera.position.copy(focal).add(offset);camera.lookAt(focal)
  camera.updateProjectionMatrix()
  camera.projectionMatrix.elements[8]=1-2*(portrait?.5+(cx-.5)*.34:cx)
  camera.projectionMatrix.elements[9]=2*(portrait?.319:cy)-1
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  key.position.set(lx,5,5)
  key.intensity=power
  strip.position.set(-5+10*phase(p,.42,.76),3.7,2.1)
  strip.intensity=4+29*(phase(t,.58,.7)-phase(t,.7,.82))
  edge.position.set(6*Math.cos(t*6.28),3,-2)
  edge.intensity=2.7+3*Math.sin(t*Math.PI)**2
  renderer.render(scene,camera)
 }
}

// The worker and page share the same versioned bundle. Never queue old camera
// positions behind a slow GPU. Only the most recent frame waits for the worker.
async function makeRenderer(canvas:HTMLCanvasElement,url:string,onFailure:()=>void){
 if(!url||!window.Worker||!canvas.transferControlToOffscreen)return buildScene(canvas,document.fonts)
 const faces=Array.from(document.querySelectorAll('style')).flatMap(style=>Array.from(style.sheet?.cssRules||[]))
  .filter((rule):rule is CSSFontFaceRule=>rule instanceof CSSFontFaceRule)
  .map(({style})=>({family:style.fontFamily,src:style.getPropertyValue('src'),weight:style.fontWeight,unicodeRange:style.getPropertyValue('unicode-range')}))
  .filter(face=>['Manrope','Anton'].includes(face.family))
 let worker:Worker
 try{worker=new Worker(url)}catch{return buildScene(canvas,document.fonts)}
 let busy=false,pending:Frame|null=null
 function submit(state:Frame){
  if(busy){pending=state;return}
  busy=true;worker.postMessage(state)
 }
 await new Promise<void>((resolve,reject)=>{
  let ready=false
  function fail(){
   worker.terminate()
   if(ready)onFailure()
   else reject()
  }
  worker.onerror=e=>{e.preventDefault();fail()}
  worker.onmessage=({data})=>{
   if(data==='failed'){fail();return}
   if(data==='ready'){ready=true;resolve();return}
   busy=false
   if(pending){const next=pending;pending=null;submit(next)}
  }
  try{
   const target=canvas.transferControlToOffscreen()
   worker.postMessage({target,faces},[target])
  }catch{fail()}
 })
 return submit
}
if(background){
 self.onmessage=async({data:{target,faces}})=>{
  try{
   const fonts=(self as unknown as {fonts:FontFaceSet}).fonts
   await Promise.all(faces.map(async({family,src,weight,unicodeRange})=>{
    fonts.add(await new FontFace(family,src,{weight,unicodeRange:unicodeRange||'U+0-10FFFF'}).load())
   }))
   const draw=await buildScene(target,fonts)
   self.onmessage=({data})=>{draw(data);self.postMessage('drawn')}
   self.postMessage('ready')
  }catch{self.postMessage('failed')}
 }
}else{
 const url=(document.currentScript as HTMLScriptElement)?.src
 document.fonts.ready.then(()=>mount(url)).catch(()=>window.dispatchEvent(new Event('processfallback'))).finally(()=>{
  window.dispatchEvent(new Event('processmounted'))
 })
}

async function mount(url:string){
 const find=(sel:string)=>document.querySelector<HTMLElement>(sel)!
 const section=find('#process'),track=find('.sequence'),panel=find('.workflow'),host=find('.slate')
 const wall=find('.typewall'),copy=panel.querySelectorAll('.sceneCopy')
 const buttons=Array.from(panel.querySelectorAll<HTMLButtonElement>('.chapterLinks button'))
 const reduce=matchMedia('(prefers-reduced-motion:reduce)')
 const canvas=document.createElement('canvas')
 canvas.role='img';canvas.setAttribute('aria-label','DANIL FILM')
 const events=new AbortController(),{signal}=events
 const language=new MutationObserver(layout),size=new ResizeObserver(layout)
 const draw=await makeRenderer(canvas,url,()=>{
  events.abort();language.disconnect();size.disconnect()
  clearTimeout(tick);cancelAnimationFrame(frame)
  window.dispatchEvent(new Event('processfallback'))
 })
 host.prepend(canvas);section.classList.add('ready')
 let current=buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true')
 let frame=0,last=NaN,top=0,run=0,previousTime=0
 let width=0,height=0,portrait=false,panelHeight=0
 function select(i:number){
  if(current===i)return
  current=i
  copy.forEach((a,j)=>a.setAttribute('aria-hidden',String(i!==j)))
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))
  find('#stepNo').textContent=String(i+1).padStart(2,'0')
 }
 // 25 fps while the slate is visible. No timer or texture updates offscreen.
 let started:number|null=null,elapsed=0,tick=0,priorFrame=-1,text=''
 function timecode(now:number,paused:boolean,pastStart:boolean){
  if(started===null && pastStart && !paused)started=now
  if(started!==null && paused){elapsed+=now-started;started=null}
  const ms=elapsed+(started===null?0:now-started)
  if(started!==null)tick=window.setTimeout(request,Math.max(1,40-ms%40))
  const n=Math.floor(ms/40)
  if(priorFrame===n)return false
  priorFrame=n
  const fields=[Math.floor(n/90000)%24,Math.floor(n/1500)%60,Math.floor(n/25)%60,n%25]
  text=fields.map(n=>String(n).padStart(2,'0')).join('')
  canvas.dataset.timecode=text.match(/../g)!.join(':')
  return true
 }
 function pose(p:number){
  const t=clamp(p),hero=1-phase(p,.105,.203)+phase(p,.817,.902)
  wall.style.opacity=String(hero*phase(p,-.22,0))
  wall.style.transform='translateY(-50%) scale('+(1+.32*(1-hero))+',.88)'
  canvas.style.opacity=String(phase(p,-.31,-.03)*(1-phase(p,1.02,1.23)))
  buttons.forEach((b,i)=>b.style.setProperty('--fill',String(clamp(t*5-i))))
 }
 const stops=buttons.map(b=>Number(b.dataset.stop))
 let flight:null|{start:number,from:number,to:number,duration:number}=null
 function go(i:number){
  const to=stops[i]
  if(!run){select(i);request();return}
  const from=(scrollY-top)/run
  flight={start:performance.now(),from,to,duration:Math.min(1450,560+Math.abs(to-from)*1250+(i===4?110:0))}
  request()
 }
 function visible(){return scrollY+innerHeight>top&&scrollY<top+run+panelHeight}
 function suspend(now:number){
  clearTimeout(tick);cancelAnimationFrame(frame);frame=0
  if(started!==null){elapsed+=now-started;started=null}
  last=NaN;previousTime=0
 }
 function render(now:number){
  frame=0
  if(document.hidden||(!flight&&!visible())){suspend(now);return}
  clearTimeout(tick)
  const pastStart=scrollY>=top-panelHeight*.28
  let p=run?(scrollY-top)/run:stops[Math.max(0,current)]
  const moving=flight && run
  if(flight && run){
   const {start,from,to,duration}=flight
   const u=clamp((now-start)/duration)
   p=from+(to-from)*smooth(u)
   window.scrollTo({top:top+run*p,behavior:'instant'})
   if(u===1)flight=null
   else request()
  }
  const target=Math.max(-.4,Math.min(p,1.21))
  // Time-based damping for wheel steps, with no autonomous spin or overshoot.
  // At rest only the LED digits require an update.
  const dt=previousTime?Math.min(64,now-previousTime):16
  const damp=!moving && run && Number.isFinite(last) && p>-.4 && p<1.21
  let t=damp?target+(last-target)*Math.exp(-dt/54):target
  if(Math.abs(target-t)<.00015)t=target
  const prior=current
  if(run||current<0)select(t>=.83?4:Math.min(3,Math.floor(clamp(t)*5)))
  const changed=t!==last || current!==prior
  if(changed){pose(t);last=t}
  const paused=t>=.966 || reduce.matches || document.documentElement.classList.contains('motion-paused')
  if(timecode(now,paused,pastStart)||changed)draw({p:t,chapter:current,text,width,height,portrait})
  previousTime=0
  if(t!==target){previousTime=now;request()}
 }
 function request(){if(!frame)frame=requestAnimationFrame(render)}
 function layout(){
  track.classList.toggle('pinned',!reduce.matches)
  const h=panelHeight=panel.offsetHeight
  if(h>innerHeight+2)track.classList.remove('pinned')
  const pin=0
  run=track.classList.contains('pinned')?Math.round(innerHeight*3.35):0
  if(!run)flight=null
  track.style.setProperty('--panel',h+'px');track.style.setProperty('--pin',pin+'px');track.style.setProperty('--travel',run+'px')
  top=track.getBoundingClientRect().top+scrollY-pin
  const w=host.clientWidth,ratio=Math.min(2,Math.max(1,devicePixelRatio),1920/w)
  width=Math.round(w*ratio);height=Math.round(host.clientHeight*ratio)
  portrait=innerWidth<=700||width<=height
  last=NaN;request()
  window.dispatchEvent(new Event('processlayout'))
 }
 buttons.forEach((b,i)=>b.onclick=()=>go(i))
 // Scroll stays native. Only a chapter button starts a scripted flight.
 function cancelFlight(){flight=null}
 window.addEventListener('wheel',cancelFlight,{passive:true,signal})
 window.addEventListener('keydown',e=>{
  if(['Escape','Home','End','PageDown','PageUp','ArrowDown','ArrowUp',' '].includes(e.key))flight=null
 },{signal})
 window.addEventListener('pointerdown',cancelFlight,{passive:true,signal})
 window.addEventListener('scroll',()=>{if(Number.isFinite(last)||visible())request()},{passive:true,signal})
 window.addEventListener('motionchange',request,{signal})
 window.addEventListener('resize',layout,{signal});reduce.addEventListener('change',layout,{signal})
 document.addEventListener('visibilitychange',()=>document.hidden?suspend(performance.now()):request(),{signal})
 language.observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
 size.observe(find('#work'))
 layout()
}
