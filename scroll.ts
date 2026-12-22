import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

const find=(sel:string)=>document.querySelector<HTMLElement>(sel)!
const section=find('#process'), track=find('.sequence'),panel=find('.workflow'),host=find('.slate')
const buttons=Array.from(panel.querySelectorAll<HTMLButtonElement>('.chapterLinks button'))
const reduce=matchMedia('(prefers-reduced-motion:reduce)')
const clamp=x=>Math.min(1,Math.max(0,x)), smooth=x=>x*x*(3-2*x)
const phase=(t,a,b)=>smooth(clamp((t-a)/(b-a)))
async function mount(){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'})
 const image=await new T.TextureLoader().setCrossOrigin(undefined).loadAsync('media/clapper.webp')
 image.colorSpace=T.SRGBColorSpace; image.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(26,1,.1,65)
 const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer)
 scene.environment=pmrem.fromScene(room,.023).texture
 scene.environmentIntensity=.38;room.dispose();pmrem.dispose()
 const key=new T.DirectionalLight(0xfff6e8,1.35),edge=new T.DirectionalLight(0xe4eeff,3.8)
 key.position.set(-4,6,6);edge.position.set(6,4,-3)
 scene.add(key,edge,new T.HemisphereLight(0xebeefa,0x81818e,.46))
 const material=(color,roughness=.55,metalness=.1)=>new T.MeshStandardMaterial({color,roughness,metalness})
 const wood=material(0x211f20,.51),panelEdge=material(0x151517,.39,.33),steel=material(0x56545a,.4,.85),bolt=material(0xbdb7ad,.35,.87),slot=material(0x080808)
 const print=new T.MeshStandardMaterial({map:image,emissiveMap:image,emissive:0xffffff,emissiveIntensity:.35,color:0xaaaaaa,roughness:.63,metalness:.08})
 const paint=print.clone();paint.roughness=.55
 function mesh(parent,g,m,x,y,z){
  const o=new T.Mesh(g,m);parent.add(o);o.position.set(x,y,z);return o
 }
 function box(parent,w,h,d,m,x,y,z,r=.03){
  return mesh(parent,new RoundedBoxGeometry(w,h,d,4,r),m,x,y,z)
 }
 // Project separate surfaces from their four corners on the 700-unit reference.
 function surface(parent,w,h,x,y,z,corners,m,back=false){
  const geo=new T.PlaneGeometry(w,h,40,36),uv=geo.attributes.uv
  const [a,b,c,d]=corners
  const ax=b[0]-c[0],ay=b[1]-c[1],bx=d[0]-c[0],by=d[1]-c[1]
  const sx=a[0]-b[0]+c[0]-d[0],sy=a[1]-b[1]+c[1]-d[1],det=ax*by-bx*ay
  const g=(sx*by-sy*bx)/det,k=(sy*ax-sx*ay)/det
  for(let i=0;i<uv.count;i++){
   const u=uv.getX(i),v=1-uv.getY(i)
   const coord=j=>(a[j]+((1+g)*b[j]-a[j])*u+((1+k)*d[j]-a[j])*v)/((1+g*u+k*v)*700)
   uv.setXY(i,coord(0),1-coord(1))
  }
  const face=mesh(parent,geo,m,x,y,z)
  if(back)face.rotation.y=Math.PI
  return face
 }
 function createClapperModel(){
  const rig=new T.Group(),arm=new T.Group();rig.add(arm)
  const joint=-2.68,split=1.94
  arm.position.set(joint,split+.28,0)
  box(rig,5.94,5.04,.158,panelEdge,0,-1.23,0,.076)
  surface(rig,5.88,4.99,0,-1.23,.081,[[153,275],[548,243],[590,560],[200,639]],print)
  // Reuse uninterrupted paint samples along the slats, underneath the metal plate.
  function stick(group,upper){
   const x=upper?-joint:0,y=upper?.06:split-.34
   const w=upper?5.86:6
   box(group,w,.68,.432,wood,x+(6-w)/2,y,0,.028)
   const corners=upper?[[146,175],[517,53],[530,94],[158,217]]:[[145,223],[548,195],[554,238],[150,271]]
   for(const side of [1,-1]){
    surface(group,w-.045,.64,x+(6-w)/2,y,side*.218,side<0?[corners[1],corners[0],corners[3],corners[2]]:corners,paint,side<0)
   }
  }
  stick(rig,false);stick(arm,true)
  const shape=new T.Shape()
  shape.moveTo(-3,-.56);shape.lineTo(-3,.5);shape.quadraticCurveTo(-3,.68,-2.83,.68)
  shape.lineTo(-2.39,.68);shape.quadraticCurveTo(-2.32,.68,-2.24,.60)
  shape.lineTo(-1.65,-.18);shape.quadraticCurveTo(-1.48,-.58,-1.82,-.6)
  shape.lineTo(-2.92,-.62);shape.closePath()
  const plate=new T.ExtrudeGeometry(shape,{depth:.052,bevelSegments:4,bevelSize:.014,bevelThickness:.014})
  for(const side of [1,-1]){
   mesh(rig,plate,steel,0,split,side===1?.239:-.291)
   function screw(parent,x,y,r){
    const base=mesh(parent,new T.CylinderGeometry(r,r,.06,40),bolt,x,y,side*.334)
    base.rotation.x=Math.PI/2
    const cap=mesh(parent,new T.SphereGeometry(r,32,12),bolt,x,y,side*.361);cap.scale.z=.22
    if(parent===rig){
     cap.material=steel
     const line=box(parent,r*1.7,.03,.012,slot,x,y,side*.392,.005);line.rotation.z=x*4
    }
   }
   screw(arm,0,0,.138);screw(rig,-2.79,split-.32,.129);screw(rig,-1.92,split-.32,.129)
  }
  // The rear is an inferred satin-black finish with a restrained studio mark.
  const rear=document.createElement('canvas');rear.width=1024;rear.height=868
  const rc=rear.getContext('2d')!;rc.fillStyle='#141416';rc.fillRect(0,0,1024,868)
  rc.fillStyle='#dbd7cc';rc.font='100px Anton, sans-serif';rc.textAlign='center';rc.fillText('DANIL FILM',512,464)
  const rearMap=new T.CanvasTexture(rear);rearMap.colorSpace=T.SRGBColorSpace
  mesh(rig,new T.PlaneGeometry(5.87,4.97),new T.MeshStandardMaterial({map:rearMap,roughness:.56}),0,-1.23,-.081).rotation.y=Math.PI
  function rearScene(i){
   rc.clearRect(0,500,1024,180)
   rc.fillStyle='#141416';rc.fillRect(0,500,1024,180)
   rc.fillStyle='#c1bdb3';rc.font='500 33px Manrope, sans-serif'
   rc.fillText('SCENE  /  '+String(i+1).padStart(2,'0'),512,552)
   rearMap.needsUpdate=true
  }
  return {rig,arm,rearScene}
 }
 const {rig,arm,rearScene}=createClapperModel();scene.add(rig)
 // Map the last chalk digit to the scene cell without altering the source photograph.
 const mark=document.createElement('canvas');mark.width=128;mark.height=204
 const ctx=mark.getContext('2d')!,digitTex=new T.CanvasTexture(mark)
 digitTex.colorSpace=T.SRGBColorSpace
 const digitMat=print.clone();digitMat.map=digitMat.emissiveMap=digitTex
 const digit=mesh(rig,new T.PlaneGeometry(.40,.74),digitMat,.207,-1.085,.086)
 function number(i){
  digit.visible=i>0
  if(!i)return
  ctx.fillStyle='#151416';ctx.fillRect(0,0,128,204)
  const paths=['','M22 51 Q60 -4 96 37 Q119 69 25 174 L107 170','M17 33 L96 22 L51 85 C139 57 115 207 22 167','M83 13 L14 125 L111 120 M83 57 L79 184','M104 21 L33 24 L28 85 C125 39 121 197 24 171']
  const path=new Path2D(paths[i]);ctx.lineWidth=6;ctx.strokeStyle='#e7e1d6';ctx.lineCap='round'
  let seed=127
  const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647}
  for(let n=0;n<12;n++){
   ctx.setTransform(1,0,0,1,rand()*8-4,rand()*5-2);ctx.globalAlpha=.16;ctx.stroke(path)
  }
  ctx.resetTransform();ctx.globalAlpha=1
  for(let n=0;n<1900;n++){ctx.fillStyle='#1111115e';ctx.fillRect(rand()*128,rand()*204,1+rand()*2,1+rand()*2)}
  digitTex.needsUpdate=true
 }
 const canvas=renderer.domElement;canvas.role='img';canvas.setAttribute('aria-label','DANIL FILM')
 host.prepend(canvas);section.classList.add('ready')
 let current=-1,frame=0,last=NaN,top=0,run=0,previousTime=0
 function select(i){
  if(current===i)return
  current=i;number(i);rearScene(i)
  panel.querySelectorAll('.sceneCopy').forEach((a,j)=>a.setAttribute('aria-hidden',String(i!==j)))
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))
  find('#stepNo').textContent=String(i+1).padStart(2,'0')
 }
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
 const wall=find('.typewall')
 const focal=new T.Vector3(),offset=new T.Vector3()
 const strip=new T.PointLight(0xdce9ff,12,16,2)
 scene.add(strip)
 function pose(p:number){
  const t=clamp(p),[,az,el,dist,cx,cy,fx,fy,roll,opening,lx,power]=sample(p)
  const portrait=innerWidth<=700||camera.aspect<=1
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
  edge.intensity=3+4*Math.sin(t*Math.PI)**2
  wall.style.opacity=String(hero*phase(p,-.22,0))
  wall.style.transform='translateY(-50%) scale('+(1+.32*(1-hero))+',.88)'
  canvas.style.opacity=String(phase(p,-.31,-.03)*(1-phase(p,1.02,1.23)))
  buttons.forEach((b,i)=>b.style.setProperty('--fill',String(clamp(t*5-i))))
  const focus=phase(t,.168,.248)-phase(t,.355,.409)+phase(t,.421,.463)-phase(t,.551,.613)+phase(t,.621,.665)-phase(t,.759,.816)
  const readable=intro+focus+(t>=.966?1:0)
  find('.script').style.opacity=String(clamp(readable))
  renderer.render(scene,camera)
 }
 const stops=[0,.29,.51,.715,1]
 let flight:null|{start:number,from:number,to:number,duration:number}=null
 function go(i:number){
  const to=stops[i]
  if(!run){select(i);pose(to);return}
  const from=(scrollY-top)/run
  flight={start:performance.now(),from,to,duration:Math.min(1450,560+Math.abs(to-from)*1250+(i===4?110:0))}
  request()
 }
 function render(now:number){
  frame=0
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
  // Stop drawing when stationary and snap to the exact scroll position at rest.
  const dt=previousTime?Math.min(64,now-previousTime):16
  const damp=!moving && run && Number.isFinite(last) && p>-.4 && p<1.21
  let t=damp?target+(last-target)*Math.exp(-dt/54):target
  if(Math.abs(target-t)<.00015)t=target
  const prior=current
  if(run||current<0)select(t>=.966?4:Math.min(3,Math.floor(clamp(t)*5)))
  if(t!==last || current!==prior){pose(t);last=t}
  previousTime=0
  if(t!==target){previousTime=now;request()}
 }
 function request(){if(!frame)frame=requestAnimationFrame(render)}
 function layout(){
  if(reduce.matches)flight=null
  track.classList.toggle('pinned',!reduce.matches)
  const h=panel.offsetHeight
  if(h>innerHeight+2)track.classList.remove('pinned')
  const pin=0
  run=track.classList.contains('pinned')?Math.round(innerHeight*3.35):0
  track.style.setProperty('--panel',h+'px');track.style.setProperty('--pin',pin+'px');track.style.setProperty('--travel',run+'px')
  top=track.getBoundingClientRect().top+scrollY-pin
  const w=host.clientWidth,height=host.clientHeight
  camera.aspect=w/height;camera.position.z=19.35/Math.min(1,camera.aspect);camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(2,Math.max(1,devicePixelRatio),1920/w));renderer.setSize(w,height,false)
  last=NaN;request()
  window.dispatchEvent(new Event('processlayout'))
 }
 buttons.forEach((b,i)=>b.onclick=()=>go(i))
 // A gesture belongs to the pinned scene only until its first/last stop.
 function destination(dir:number,reach:number){
  const y=scrollY-top
  if(y < -1)return dir>0 && -y<=reach?0:-1
  if(y > run+1)return dir<0 && y-run<=reach?4:-1
  if(dir>0)return stops.findIndex(t=>t*run>y+1)
  return stops.findLastIndex(t=>t*run<y-1)
 }
 let wheelAt=-Infinity, wheelDir=0
 window.addEventListener('wheel',e=>{
  if(!run || e.defaultPrevented || !e.cancelable || e.ctrlKey || e.shiftKey ||
     !e.deltaY || Math.abs(e.deltaX)>Math.abs(e.deltaY) || document.querySelector('dialog[open]'))return
  const dir=Math.sign(e.deltaY), now=performance.now()
  const tail=dir===wheelDir && now-wheelAt<155
  const dy=Math.abs(e.deltaY)*(e.deltaMode===1?18:e.deltaMode===2?innerHeight:1)
  const next=destination(dir,dy)
  if(!flight && !tail && next<0)return
  e.preventDefault()
  wheelAt=now;wheelDir=dir
  if(!flight && !tail && next>=0)go(next)
 },{passive:false})
 // Keep pinch zoom and native scrolling outside the pinned interval.
 let touch:Touch|null=null,consumed=false
 panel.addEventListener('touchstart',e=>{
  touch=e.touches.length===1?e.touches[0]:null;consumed=false
 },{passive:true})
 panel.addEventListener('touchmove',e=>{
  if(!run || !touch || e.touches.length!==1 || !e.cancelable)return
  const dy=touch.clientY-e.touches[0].clientY
  if(consumed){e.preventDefault();return}
  if(Math.abs(dy)<5 || Math.abs(dy)<Math.abs(touch.clientX-e.touches[0].clientX))return
  const next=destination(Math.sign(dy),0)
  if(!flight && next<0)return
  e.preventDefault()
  if(Math.abs(dy)<16)return
  consumed=true
  if(!flight)go(next)
 },{passive:false})
 window.addEventListener('keydown',e=>{
  if(['Escape','Home','End','PageDown','PageUp','ArrowDown','ArrowUp',' '].includes(e.key))flight=null
 })
 window.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')flight=null;wheelAt=-Infinity},{passive:true})
 window.addEventListener('scroll',request,{passive:true})
 window.addEventListener('resize',layout);reduce.addEventListener('change',layout)
 new MutationObserver(layout).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
 new ResizeObserver(layout).observe(find('#work'))
 layout()
}
document.fonts.ready.then(mount).catch(fallback).finally(()=>{
 window.dispatchEvent(new Event('processmounted'))
 window.dispatchEvent(new Event('processlayout'))
})

// Keep the five chapters accessible on machines without WebGL2.
function fallback(){
 section.classList.remove('ready')
 track.classList.remove('pinned')
 host.querySelector('canvas')?.remove()
 buttons.forEach((b,i)=>b.onclick=()=>{
  panel.querySelectorAll('.sceneCopy').forEach((a,j)=>a.setAttribute('aria-hidden',String(i!==j)))
  buttons.forEach((el,j)=>el.setAttribute('aria-pressed',String(i===j)))
  find('#stepNo').textContent=String(i+1).padStart(2,'0')
  track.style.setProperty('--elapsed',100*i/(buttons.length-1)+'%')
 })
}
