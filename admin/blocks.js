// The seven existing scene IDs also identify their paths in the scroll animation.
// Keep these IDs stable, even when the reading order changes.
export const middle=['work','process','services','notes','about']
export const types={text:'Текст',photo:'Фото и текст',cta:'Текст и кнопка'}
const range=n=>Array.from({length:n},(_,i)=>i)
export const lists={work:range(7),services:range(8),notes:range(5),credits:range(3),tools:range(8)}
export const optional={figures:'Цифры',snippet:'Видеотизер',ticker:'Бегущая строка',tools:'Инструменты',credits:'Проекты',watch:'Список фильмов внизу'}
export const initial={order:middle,extra:{},off:[],...lists}
export const config=v=>v.$blocks||initial
export const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const pad=n=>String(n).padStart(2,'0')
const subset=(a,b)=>Array.isArray(a)&&a.every(x=>b.includes(x))&&new Set(a).size===a.length
export function checkBlocks(b){
 const invalid=()=>{throw Error('Неверная структура блоков. Откройте сохранённую версию.')}
 if(!b.extra||typeof b.extra!=='object'||Array.isArray(b.extra))invalid()
 const keys=Object.keys(b.extra)
 if(keys.length>30||!subset(b.order,[...middle,...keys])||!subset(b.off,Object.keys(optional)))invalid()
 for(const k of keys)if(!/^extra[1-9]\d{0,2}$/.test(k)||!Object.hasOwn(types,b.extra[k]))invalid()
 for(const [k,ids] of Object.entries(lists))if(!subset(b[k],ids)||!b[k].length)invalid()
}
export function schema(layout,v){
 const b=config(v)
 checkBlocks(b)
 const fields=layout.fields.slice(),defaults={...layout.values}
 for(const [section,type] of Object.entries(b.extra)){
   const add=(suffix,label,kind,value)=>{
     const key=section+suffix
     fields.push({section,key,kind,label,group:types[type],target:''})
     defaults[key]=value
   }
   add('Title','Заголовок','text',{ru:'Новый блок',en:'New section'})
   add('Body','Описание','long',{ru:'Напишите текст',en:'Write your copy'})
   if(type==='photo')add('Image','Кадр из портфолио','image',{both:'turn'})
   if(type==='cta'){
     add('Label','Текст кнопки','text',{ru:'Обсудить проект',en:'Discuss a project'})
     add('Url','Ссылка кнопки','url',{both:layout.values.telegram.both})
   }
 }
 return {fields,defaults}
}
const pair=k=>'@@slot:'+k+'.en@@@@slot:'+k+'.ru@@'
function custom(id,type){
 const image=type==='photo'?'<img data-frame="@@image:'+id+'Image@@" loading="lazy" alt="">':''
 const button=type==='cta'?'<a class="outline micro" @@href:'+id+'Url@@>'+pair(id+'Label')+' ↗</a>':''
 return '<section class="df-extra scene" id="'+id+'"><div class="micro">(00)</div><div><h2>'+pair(id+'Title')+'</h2><p>'+pair(id+'Body')+'</p>'+button+'</div>'+image+'</section>'
}
const extraStyle='<style>.df-extra{position:relative;isolation:isolate;padding:6vw 6vw 7vw;display:flex;align-items:center;gap:6vw;overflow:hidden;background:#fff;color:#000;overflow-wrap:anywhere}.df-extra>div:first-child{position:absolute;top:2.5vw;left:6vw}.df-extra>div:nth-child(2){flex:1;min-width:0;container-type:inline-size}.df-extra h2{font-size:min(5vw,9cqw);line-height:1.04;text-wrap:balance}.df-extra .outline>span:last-child{font-size:inherit}.links a{overflow-wrap:anywhere;max-width:100%}.df-extra p{max-width:57ch;margin-top:1.8em;font-size:clamp(16px,1.35vw,30px);line-height:1.5}.df-extra img{width:44%;max-height:70vh;object-fit:cover}.df-extra .outline{margin-top:2em;max-width:100%}.df-extra .flow-ink{color:black}@media(max-width:700px){.df-extra{padding:16vw 7vw 12vw;display:block}.df-extra>div:first-child{top:6vw;left:7vw}.df-extra h2{font-size:8.3cqw}.df-extra img{width:100%;margin-top:8vw}}</style>'

// Rearrange trusted markup before text substitution. No user text is HTML here.
function arrange(html,pattern,ids,format){
 const all=html.match(pattern)
 if(!all||ids.some(i=>!all[i]))throw Error('Изменилась разметка карточек.')
 const body=all.join('')
 if(!html.includes(body))throw Error('Проверьте структуру карточек.')
 return html.replace(body,()=>ids.map((i,j)=>format(all[i],j,all,i)).join(''))
}
function cards(html,b,data){
 if(!same(b.work,lists.work)){
   data.order=b.work.map(i=>data.order[i])
   html=arrange(html,/<button class="cut"[^>]*>.*?<\/button>/g,b.work,(s,j)=>s.replace(/<b *>\d\d<\/b>/,'<b>'+pad(j+1)+'</b>'))
   html=arrange(html,/<button [^>]*data-select="\d+"[^>]*><\/button>/g,b.work,(_,j)=>'<button data-select="'+j+'"></button>')
   html=arrange(html,/<button data-play="\d+">@@slot:film\d+\.en@@.*?<\/button>/g,b.work,s=>s)
   html=html.replaceAll('@@slot:count0@@',pad(b.work.length))
   if(b.work.length===1)html=html.replace('class="nudge"','class="nudge" style="display:none"')
 }
 if(!same(b.notes,lists.notes)){
   html=arrange(html,/<button class="note"[^>]*>.*?<\/button>/g,b.notes,(s,j)=>s.replace(/<b>\d\d<\/b>/,'<b>'+pad(j+1)+'</b>'))
   html=html.replace('id="fanNo">02</b> / 05','id="fanNo">01</b> / '+pad(b.notes.length))
   if(b.notes.length===1)html=html.replace('class="fanNav"','class="fanNav" style="display:none"')
 }
 if(!same(b.services,lists.services)){
   const slots=[[1],[1,5],[0,2,5],[0,2,4,6],[0,1,3,4,6],[0,1,3,4,5,7],[0,1,2,3,4,5,7],lists.services][b.services.length-1]
   html=arrange(html,/<button @@action:play\d+@@.*?<\/button>/g,b.services,(s,j,all)=>{
     const pos=all[slots[j]].match(/style="[^"]+"/)[0]
     return s.replace(/style="[^"]+"/,pos).replace(/micro">\d\d/,'micro">'+pad(j+1))
   }).replace('rightHint micro">08','rightHint micro">'+pad(b.services.length))
   const half=Math.ceil(b.services.length/2)
   html=html.replaceAll('.services button:nth-child(-n+4)', '.services button:nth-child(-n+'+half+')')
     .replaceAll('.services button:nth-child(n+5)', '.services button:nth-child(n+'+(half+1)+')')
     .replace('i<4?1:-1','i<'+half+'?1:-1')
 }
 if(!same(b.credits,lists.credits))html=arrange(html,/<button class="credit".*?<\/button>/g,b.credits,(s,j)=>s.replace(/\d\d →/,pad(j+1)+' →'))
 if(!same(b.tools,lists.tools))html=arrange(html,/<li>@@slot:tool\d+@@.*?<\/li>/g,b.tools,s=>s)
 for(const key of b.off){
   const patterns={
     figures:/<ul class="figures micro">.*?<\/ul>/,
     snippet:/<button class="snippet".*?<\/button>/,
     ticker:/<div class="ticker".*/,
     credits:/<div class="credits">.*<\/div>/,
     tools:/<div class="tools">.*?<\/p><\/div>/,
     watch:/<div><label class="micro">@@slot:t399_0.en@@.*<\/div>/
   }
   html=html.replace(patterns[key],'')
 }
 if(b.off.includes('tools')||b.off.includes('credits'))html=html.replace('class="cv"','class="cv" style="grid-template-columns:1fr"')
 if(b.off.includes('watch'))html=html.replace('</head>','<style>@media(min-width:701px){footer .links{grid-template-columns:2fr 1fr 1fr}}</style></head>')
 return html
}
function sections(html,b){
 const map={}
 const group=html.match(/<section id="(?:work|process|services|notes|about)"[\s\S]*?<\/section>/g)
 for(const s of group)map[s.match(/id="(\w+)"/)[1]]=s
 const markup=b.order.map((id,i)=>(map[id]||custom(id,b.extra[id])).replace(/\(\d\d\)/,'('+pad(i+1)+')')).join('\n')
 html=html.replace(group.join('\n'),()=>markup)
 const next=b.order.includes('work')?'work':b.order[0]||'contact'
 if(next!=='work'){
   const label=next==='contact'?pair('t307_3'):pair(middle.includes(next)?'t398_'+(middle.indexOf(next)+2):next+'Title')
   html=html.replace(pair('t302_0'),label).replace(pair('t350_0'),label)
 }
 html=html.replace(/<a ([^>]*?)href="#work"([^>]*?)>/g,(s,a,z)=>/skip|follow/.test(a+z)?s.replace('#work','#'+next):s)
 html=html.replace(/<a href="#(work|notes|process|services|about)".*?<\/a>/g,(s,id)=>b.order.includes(id)?s:'')
 // Keep footer navigation in page order, including new blocks.
 html=html.replace(/(<label class="micro">@@slot:t398_0.en@@.*?<\/label><a href="#home">.*?<\/a>).*?(?=<\/div>)/,(_,home)=>
   home+b.order.map(id=>'<a href="#'+id+'">'+pair(middle.includes(id)?'t398_'+(middle.indexOf(id)+2):id+'Title')+'</a>').join(''))
 if(!b.order.includes('work')){
   // The existing Three.js bundle watches #work for changes above the pinned scene.
   if(b.order.includes('process'))html=html.replace('<section id="process"','<span hidden id="work"></span><section id="process"')
 }
 return html.replace('</head>',extraStyle+'</head>')
}

// Compile the site's fixed scroll timeline for the sections actually present.
// Path indices identify artwork. Reading order determines timing and joins.
function timeline(html,b){
 const ids=['home',...middle,'contact',...Object.keys(b.extra)]
 const sequence=[0,...b.order.map(id=>ids.indexOf(id)),6]
 const guard=(start,end,test)=>{
   const i=html.indexOf(start),j=html.indexOf(end,i)
   if(i<0||j<0)throw Error('Проверьте сценарий прокрутки.')
   html=html.slice(0,i)+'if('+test+'){\n'+html.slice(i,j)+'}\n'+html.slice(j)
 }
 html=html.replace("const chapters=['home','work','process','services','notes','about','contact']", 'const sequence='+JSON.stringify(sequence)+';const chapters='+JSON.stringify(ids))
   .replace('id=>document.getElementById(id)','id=>document.querySelector("section#"+id+",footer#"+id)')
   .replace('chapters.map(el=>make','chapters.map(el=>el&&make')
   .replace('chapters.forEach(el=>sizes.observe(el))','chapters.forEach(el=>el&&sizes.observe(el))')
   .replace('board.addEventListener','board?.addEventListener')
   .replace("board,...tools,...all('.ink')];","board,...tools,...all('.ink')].filter(Boolean);")
   .replace('...formats,...columns])el.style','...formats,...columns])if(el)el.style')
   .replace("of layers)layer.textContent","of layers)if(layer)layer.textContent")
   .replace('section=>section.getBoundingClientRect()', 'section=>section?.getBoundingClientRect()||new DOMRect()')
   .replace('layers.forEach((s,i)=>s.setAttribute','layers.forEach((s,i)=>s?.setAttribute')
   .replace("const panel=scene.querySelector", "if(!scene)return;const panel=scene.querySelector")
   .replace("const rails=process.querySelector", "const rails=process?.querySelector")
   .replace("function swipe(zone,fn){","function swipe(zone,fn){if(!zone)return;")
   .replace('const inView=el=>{const r=', 'const inView=el=>{if(!el)return false;const r=')
   .replace('function flip(index){','function flip(index){if(!notes.length)return;')
   .replace("set('#number',pad(curr+1));set('#filmTitle',name);set('#filmRole',role);","if(deck.length){set('#number',pad(curr+1));set('#filmTitle',name);set('#filmRole',role);}")
   .replace('const join2=small?378:809;', '')
   .replace('const boardBox=box(2,slate)', 'const join2=small?378:809;const boardBox=box(2,slate)')
   .replace("const from = stop[2], to = stop[3];","const from = stop[2], to = finishAt[2];")
   .replace('stop[3],stop[4]);','stop[3],finishAt[3]);')
   .replace('let servicePath;', '')
   .replace('const sh=h[3],list=', 'let servicePath,serviceJoin;if(services){const sh=h[3],list=')
   .replace('const serviceJoin=fraction','serviceJoin=fraction')
   .replace('const nh=h[4];','}\nconst nh=h[4];')
   .replace(/for\(let i=6;i>0;i--\)\{[\s\S]*?const yAt=.*?;/, `const finishAt=[],entry=[],exit=small?[322,378,167,195,10,132]:[952,809,629,700,34,1160];
   let boundary=last;
   for(let j=sequence.length-1;j>=0;j--){
     const i=sequence[j],prev=sequence[j-1];
     entry[i]=exit[prev]??(small?12:34);
     finishAt[i]=boundary;
     const room=Math.min(vh*.28,rects[i].height*.48,last/(sequence.length+1));
     stop[i]=j===0?0:Math.max(j*last/(sequence.length*20),Math.min(stop[i],boundary-room));
     boundary=stop[i];
   }
   const yAt=(i,t)=>stop[i]+(finishAt[i]-stop[i])*t;`)
   .replace("const path=make(layers[i]",`if(i&&a===0)d=d.replace(/^M[0-9.]+ /,'M'+entry[i]+' ');
     const path=make(layers[i]`)
   .replace("const intro = !small ?", "let intro = !small ?")
   .replace("const middle = 'C'", "intro=intro.replace(/^M[0-9.]+ /,'M'+entry[2]+' ');const middle = 'C'")
   .replace('const back=box(6',`for(const i of sequence)if(i>6){
     const x=small?12:34;
     ink(i,'M0 0 C'+entry[i]+' '+h[i]*.15+' '+x+' '+h[i]*.08+' '+x+' '+h[i]*.35+' V'+h[i]);
   }
   const back=box(6`)
 guard('const under=box(1','// Through the clapperboard','work')
 guard('const join2=small','// The two arcs','process')
 guard('const nh=h[4]','const cv=box(5','notes')
 guard('const cv=box(5','for(const i of sequence)','bio')
 guard('entering(stage,p=>','// The two arcs are mirrored','work')
 guard('const fork=yAt(3','entering(fan,p=>','services')
 guard('entering(fan,p=>','rows(credits','notes')
 return html
}
export function buildTemplate(template,b,data){
 if(same(b,initial))return template
 let html=cards(template,b,data)
 if(!same(b.order,middle))html=timeline(sections(html,b),b)
 if(b.work.length===1)html=html.replace('playing=order[1]','playing=order[0]')
 return html.replace('function rows(items,fn,anchor){','function rows(items,fn,anchor){if(!items.length)return;')
   .replace("tx=box(5,find('.tools')).x-26","tx=find('.tools')&&find('.credits')?box(5,find('.tools')).x-26:W-15")
}
