import {initialize,site,previous as priorVersions,historic,publish} from './publish.js'
import {translate} from './translate.js'
'use strict'
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s))
const icons={
  undo:'M9 5 4 10l5 5 M4 10h10a6 6 0 0 1 0 12h-2',
  redo:'M15 5l5 5-5 5 M20 10H10a6 6 0 0 0 0 12h2',
  history:'M3 4v6h6 M3.5 10a9 9 0 1 1 1 7 M12 7v5l3 2',
  desktop:'M2 4h20v13H2zM12 17v4M8 21h8',phone:'M6 2h12v20H6zM11 19h2',
  tablet:'M4 2h16v20H4zM11 19h2',close:'M5 5l14 14M5 19 19 5',down:'M6 9l6 6 6-6',
  arrow:'M5 19 19 5M6 5h13v13',search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5'
}
const icon=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[n]+'"/></svg>'
for(const el of $$('[data-icon]')){
  el.insertAdjacentHTML('beforeend',icon(el.dataset.icon))
  if(el.title)el.setAttribute('aria-label',el.title)
}
const names={home:'Первый экран',work:'Работы',process:'Процесс',services:'Услуги',notes:'Фотоистории',about:'Обо мне',contact:'Контакты',nav:'Меню и плеер',seo:'Название и поиск'}
const frame=$('#preview'),forms=$('#forms'),dialog=$('#dialog'),mobile=matchMedia('(max-width:820px)')
const storeKey='danil-film-cloud-v1', stack=[],future=[]
let fields=[],projects=[],saved,values,version,versions=[],lang='ru',section='home',width=1440
let feedback={},busy=false,stamp=0,timer,ready=false,focusKey='',seq=0,editTime=0,canStore=true
const node=(tag,cls='',text='')=>{let e=document.createElement(tag);e.className=cls;e.textContent=text;return e}
const locale=(k,l=lang)=>values[k].both!==undefined?'both':l
const val=(k,l=lang)=>values[k][locale(k,l)]
const find=k=>fields.find(f=>f.key===k)
const active=()=>fields.filter(f=>f.section===section)
const dirty=(k,l)=>values[k][l]!==saved[k][l]||(l==='en'&&!!values[k].manual!==!!saved[k].manual)
function changes(){
 const list=[]
 for(const f of fields)for(const l of Object.keys(site.original[f.key]))if(dirty(f.key,l))list.push({...f,l})
 return list
}
function error(msg=''){
 $('#alert').textContent=msg;$('#alert').hidden=!msg
}
function msg(e){error(e instanceof TypeError?'Нет связи с GitHub. Проверьте интернет и повторите попытку.':e.message)}
function stats(){
 const n=changes().length
 const entries=Object.values(values)
 $('#translation').textContent=entries.some(i=>i.pending)?'Переводим… Первая загрузка около 20 МБ':entries.some(i=>i.failed)?'Проверьте перевод в EN':lang==='ru'?'Автоперевод включён':'Ручные правки защищены'
 $('.status').textContent=busy?'Отправка…':n?'Черновик':'Нет правок'
 $('.status').classList.toggle('dirty',!!n)
 $('#changes').textContent=n?'Изменения ('+n+')':'Изменения'
 $('#changes').disabled=!n
 $('#count').textContent='Раздел '+(Object.keys(names).indexOf(section)+1)+' из '+Object.keys(names).length
 $('#save').disabled=!n||busy||fields.some(f=>values[f.key].pending)
 $('#undo').disabled=!stack.length||busy
 $('#redo').disabled=!future.length||busy
 $('#history').disabled=busy
 $('#site').href='../?lang='+lang+'#'+({nav:'contact',seo:'home'}[section]||section)
}
function draft(){
 try{
   if(changes().length)localStorage.setItem(storeKey,JSON.stringify({version,values}))
   else if(JSON.parse(localStorage.getItem(storeKey)||'{}').version===version)localStorage.removeItem(storeKey)
   canStore=true
 }catch{canStore=false;error('Черновик недоступен. Сохраните изменения перед закрытием.')}
}
function mark(f){
 const k=f.key,l=locale(k),box=$('#row-'+k)
 if(!box)return
 const status=box.querySelector('.mt')
 if(status){
   const value=values[k]
   status.hidden=!(value.manual||value.pending||value.failed||dirty(k,'ru'))
   status.textContent=value.pending?'Переводим…':value.failed?'Нет перевода':value.manual?'EN исправлен вручную':lang==='ru'?'EN · '+value.en:'Переведено автоматически'
   if(!value.pending&&(value.manual||value.failed)){
     const retry=node('button','reset',value.failed?'Повторить':'Перевести заново')
     retry.onclick=()=>{snapshot(k,true);begin(k);draft();stats();mark(f)}
     status.append(retry)
   }
 }
 const problem=feedback[k+'.'+l],edited=dirty(k,l)
 box.classList.toggle('changed',edited);box.classList.toggle('bad',!!problem)
 box.querySelector('.reset').hidden=!edited
 const note=box.querySelector('.error')
 note.textContent=problem||'';note.hidden=!problem
 $('#in-'+k).setAttribute('aria-invalid',String(!!problem))
}
function snapshot(key,force=false){
 const now=Date.now()
 if(force||!stack.length||stack.at(-1).key!==key||now-editTime>900){
   stack.push({key,lang,section,values:structuredClone(values)})
   if(stack.length>70)stack.shift()
 }
 editTime=now;future.length=0
}
function edit(f,text,force=false){
 const k=f.key
 if(text===val(k))return
 snapshot(k,force);values[k][locale(k)]=text
 const v=values[k]
 if(locale(k)==='ru'){
   if(!dirty(k,'ru')&&!v.manual){Object.assign(v,saved[k]);delete v.pending;delete v.failed}
   else if(v.ru.trim()&&!v.manual)begin(k)
   else {delete v.pending;delete v.failed}
 }else if(locale(k)==='en'){
   delete v.pending;delete v.failed
   if(force&&!dirty(k,'ru')){if(saved[k].manual)v.manual=true;else delete v.manual}
   else v.manual=true
 }
 mark(f);draft();stats();schedule()
}
function restore(from,to){
 if(!from.length||busy)return
 const item=from.pop()
 to.push({key:item.key,lang,section,values})
 values=item.values;lang=item.lang;editTime=0;feedback={}
 resume();setSection(item.section,item.key);draft();schedule(0)
}
function createField(f){
 const k=f.key
 const box=node('div','field');box.id='row-'+k
 const label=node('label','',f.label);label.htmlFor='in-'+k
 if(locale(k)==='both'){
   const note=node('span','common','RU + EN')
   note.title='Изменится в обеих версиях сайта'
   label.append(note)
 }
 const reset=node('button','reset','Вернуть')
 reset.title='Вернуть сохранённый текст'
 reset.onclick=e=>{e.preventDefault();edit(f,saved[k][locale(k)],true);input.value=val(k);input.focus()}
 label.append(reset)
 let input
 if(f.kind==='project'){
   input=node('select')
   for(const id of projects)input.append(new Option(val('film'+id),id))
 }else if(['split','long'].includes(f.kind)){
   input=node('textarea');input.rows=f.kind==='split'?2:Math.min(7,Math.max(3,Math.ceil(val(k).length/36)+1))
 }else{
   input=node('input');input.type=['url','email'].includes(f.kind)?f.kind:'text'
   input.spellcheck=f.kind==='text'
 }
 input.id='in-'+k;input.value=val(k);input.lang=lang;input.autocomplete='off'
 input.setAttribute('aria-describedby','error-'+k)
 input.oninput=()=>edit(f,input.value)
 input.onfocus=()=>{focusKey=k;move(f)}
 const note=node('div','error');note.id='error-'+k
 box.append(label,input,note);if(locale(k)!=='both')box.append(node('div','mt'))
 return box
}
function setSection(s,key='',scroll=0){
 section=s;focusKey=key
 $('#num').textContent=String(Object.keys(names).indexOf(s)+1).padStart(2,'0')
 $('#current').textContent=names[s];$('#sections').value=s
 for(const el of $$('#langs button'))el.setAttribute('aria-pressed',el.dataset.lang===lang)
 forms.replaceChildren()
 let group,body
 for(const f of active()){
   if(group!==f.group){
     group=f.group
     const details=node('details');details.open=true
     const summary=node('summary','',group)
     summary.insertAdjacentHTML('beforeend',icon('down'))
     body=node('div','fields'+(f.kind==='headline'?' headline':''))
     if(f.kind==='headline')body.append(node('span','hint','В первой строке между словами стоит видео. Короткие фразы лучше сохраняют пропорции букв.'))
     if(f.section==='seo')body.append(node('span','hint','Эти тексты используются во вкладке браузера и в описании страницы.'))
     details.append(summary,body);forms.append(details)
     summary.addEventListener('click',()=>{if(!details.open)move(f)})
   }
   body.append(createField(f));mark(f)
 }
 forms.scrollTop=scroll;stats()
 if(ready){frame.contentWindow.liveEditor.setLang(lang);move(find(key)||active()[0])}
 if(key){
   const el=$('#in-'+key)
   el?.focus({preventScroll:true});el?.scrollIntoView({block:'center'})
 }
}
function toggle(show){
 document.body.classList.toggle('show',show)
 $$('#mobile button').forEach((b,i)=>b.setAttribute('aria-pressed',Boolean(i)===show))
 if(show)requestAnimationFrame(()=>{size();move(find(focusKey)||active()[0])})
}
function locate(f,l=lang){
 if(dialog.open)dialog.close()
 if(l!=='both')lang=l
 if(mobile.matches)toggle(false)
 setSection(f.section,f.key)
}
function language(l){
 if(l===lang)return
 lang=l;editTime=0;setSection(section,focusKey,forms.scrollTop)
}
function showErrors(){
 const code=Object.keys(feedback)[0]
 if(!code)return
 const [k,l]=code.split('.')
 locate(find(k),l)
}
const debounce=new Map()
function begin(k){
 const record=values[k],text=record.ru,oldEN=record.en
 delete record.manual;delete record.failed
 record.pending=true
 clearTimeout(debounce.get(k))
 const current=()=>values[k]===record&&record.pending&&record.ru===text&&!record.manual&&record.en===oldEN
 debounce.set(k,setTimeout(async()=>{
   if(!current())return
   let timeout
   try{
     const result=await Promise.race([translate(text),new Promise((_,reject)=>{timeout=setTimeout(reject,190000)})])
     if(!current())return
     record.en=result
     if(lang==='en'&&$('#in-'+k))$('#in-'+k).value=result
   }catch{
     if(!current())return
     record.failed=true
   }finally{
     clearTimeout(timeout)
     if(values[k]===record&&record.ru===text){
       delete record.pending
       mark(find(k));draft();stats();schedule(0)
     }
   }
 },550))
}
function resume(){
 for(const [k,v] of Object.entries(values))if(v.pending)begin(k)
}
function save(){
 if(busy||!changes().length||Object.values(values).some(v=>v.pending))return
 const failed=fields.find(f=>values[f.key].failed)
 if(failed){locate(failed,'en');return}
 feedback=site.validate(values)
 if(Object.keys(feedback).length){showErrors();return}
 const body=modal('Опубликовать на GitHub')
 body.append(node('p','','Сайт обновится для всех посетителей. Проверьте перевод. Обе версии попадут в main одним коммитом.'))
 const list=node('details')
 list.append(node('summary','','Изменения ('+changes().length+')'))
 for(const {key,l,label,section} of changes()){
   const text=val(key,l)
   result(list,names[section]+' · '+label+' · '+l.toUpperCase(),text,()=>locate(find(key),l))
 }
 const a=node('a','','Создать токен GitHub ↗')
 a.href='https://github.com/settings/personal-access-tokens/new?name=Danil+Film+Editor&target_name=danilfilm&contents=write&expires_in=30'
 a.target='_blank';a.rel='noopener noreferrer'
 const input=node('input');input.type='password';input.autocomplete='off'
 input.placeholder='github_pat_…';input.id='access';input.spellcheck=false
 const label=node('label','','Токен GitHub для публикации');label.htmlFor=input.id
 const go=node('button','accent','Опубликовать на сайте')
 const status=node('p','error');status.setAttribute('role','alert')
 body.append(list,a,node('p','hint','Владелец — danilfilm. В Only select repositories выберите только danilfilm.github.io. Для Contents укажите Read and write. Токен передаётся только GitHub и не сохраняется редактором.'),label,input,status,go)
 dialog.addEventListener('close',()=>{input.value=''},{once:true})
 go.onclick=async()=>{
   if(busy)return
   if(!/^github_pat_[\w]+$/.test(input.value.trim())){status.textContent='Нужен fine-grained token с префиксом github_pat_';input.focus();return}
   const old=version,sent=structuredClone(values)
   const token=input.value.trim()
   input.value=''
   go.disabled=busy=true;forms.inert=true;stats()
   status.textContent='Проверяем версию и отправляем изменения…'
   try{
     const res=await publish(old,sent,token)
     version=res.revision;saved=res.values
     feedback={};editTime=0
     try{if(JSON.parse(localStorage.getItem(storeKey)||'{}').version===old)localStorage.removeItem(storeKey)}catch{}
     if(dialog.open)dialog.close()
     for(const f of active())mark(f)
     const out=modal('Изменения отправлены')
     out.append(node('p','','Коммит '+res.commit.slice(0,7)+' в main. GitHub Pages обновит сайт после сборки.'))
     const link=node('a','','Проверить сайт ↗')
     link.href='../?v='+encodeURIComponent(res.commit)+'&lang='+lang;link.target='_blank';link.rel='noopener'
     out.append(link)
   }catch(e){
     if(!dialog.open)msg(e)
     else status.textContent=e instanceof TypeError?'Нет ответа от GitHub. Проверьте репозиторий перед повтором.':e.message
   }finally{
     go.disabled=busy=false;forms.inert=false;stats()
   }
 }
}
function modal(title){
 $('#modalName').textContent=title
 const body=$('#body');body.replaceChildren()
 if(!dialog.open)dialog.showModal()
 return body
}
function result(parent,top,text,fn){
 const b=node('button','result');b.append(node('span','',top),document.createTextNode(text))
 b.onclick=fn;parent.append(b)
}
function search(onlyChanges){
 const body=modal(onlyChanges?'Несохранённые изменения':'Найти текст')
 const input=node('input'),out=node('div');out.id='results'
 input.placeholder='Фраза, проект или раздел';input.setAttribute('aria-label','Поиск')
 body.append(input,out)
 function run(){
   const q=input.value.toLowerCase().trim();out.replaceChildren()
   const list=onlyChanges?changes():fields.map(f=>({...f,l:locale(f.key)}))
   for(const f of list){
     const path=names[f.section]+' / '+f.group+' / '+f.label+' · '+(f.l==='both'?'RU + EN':f.l.toUpperCase())
     const text=f.kind==='project'?val('film'+val(f.key)):val(f.key,f.l)
     if((path+' '+text).toLowerCase().includes(q))result(out,path,text,()=>locate(f,f.l))
   }
   if(!out.children.length)out.append(node('p','','Совпадений нет. Попробуйте другое слово.'))
 }
 input.oninput=run;run();input.focus()
}
async function historyMenu(){
 const body=modal('История версий')
 body.append(node('p','','Загрузка…'))
 try{versions=await priorVersions()}catch{versions=[]}
 if(!dialog.open||$('#modalName').textContent!=='История версий')return
 body.replaceChildren()
 versions.push({id:'base',date:null})
 body.append(node('p','','Выбранная версия откроется как черновик. Сохранённый сайт останется прежним до публикации.'))
 if(!versions.length)body.append(node('p','hint','Пока есть только исходная версия. После первого сохранения она появится здесь.'))
 for(const item of versions)result(body,'Открыть как черновик',item.date?new Date(item.date).toLocaleString('ru-RU'):'Исходные тексты',async()=>{
   try{
    const old=await historic(item.id)
    snapshot('',true);values=old;feedback={};dialog.close();setSection(section);draft();schedule(0)
   }catch(e){dialog.close();msg(e)}
 })
}
function size(){
 const canvas=$('#canvas'),screen=$('#screen')
 if(!canvas.clientWidth)return
 const pad=mobile.matches?14:42
 const h=width===390?844:width===768?1024:900
 const scale=Math.min((canvas.clientWidth-pad)/width,(canvas.clientHeight-pad)/h,1)
 Object.assign(frame.style,{width:width+'px',height:h+'px',transform:'scale('+scale+')'})
 Object.assign(screen.style,{width:scale*width+'px',height:scale*h+'px'})
 $('#dimensions').textContent=width+' × '+h
}
function move(f){
 if(!ready||!f||!frame.clientWidth||mobile.matches&&!document.body.classList.contains("show"))return
 const win=frame.contentWindow,doc=frame.contentDocument,api=win.liveEditor
 const t=f.target,serial=++seq,id=Number(t.replace(/\D/g,''))
 const menu=doc.querySelector('#menu')
 if(menu.open&&t!=='menu')menu.close()
 if(doc.querySelector('#player').open)doc.querySelector('#player').close()
 if(t==='menu'&&!menu.open)menu.showModal()
 const dest=t==='footer'?'contact':({nav:'home',seo:'home'}[section]||section)
 const anchor=doc.getElementById(dest)
 let target=null
 if(t.startsWith('film')){
   if(section==='work')api.jumpFilm(id)
   else api.jumpNote([10,12,0,11,9].indexOf(id))
 }else if(t.startsWith('note'))api.jumpNote(id)
 else if(t.startsWith('service'))target=doc.querySelectorAll('.services button')[id]
 else if(t.startsWith('credit'))target=doc.querySelectorAll('.credit')[id]
 else if(t==='tools')target=doc.querySelector('.tools')
 const scroll=()=>anchor.scrollIntoView({behavior:'instant',block:'start'})
 if(section==='process'){
   scroll()
   const go=()=>{if(serial!==seq)return
     if(!doc.querySelector('#process.ready,#process.static-slate'))return
     doc.querySelector('#cut0'+(id||1))?.click()
   }
   if(doc.querySelector('#process.ready,#process.static-slate'))go()
   else win.addEventListener('processmounted',go,{once:true})
 }else{
   scroll()
   if(!target)target=anchor.querySelector('[data-ed="'+f.key+'.'+lang+'"]')||anchor.querySelector('[data-ed="'+f.key+'"]')
   if(target){
     const r=target.getBoundingClientRect()
     if(r.top<0||r.bottom>win.innerHeight-18||t.startsWith('service')&&id%4>1)target.scrollIntoView({behavior:'instant',block:'center'})
   }
   if(dest==='notes'&&t)win.scrollBy({top:anchor.offsetHeight*.17,behavior:'instant'})
 }
}
let previous={}
function patch(data){
 const win=frame.contentWindow,doc=frame.contentDocument
 for(const el of doc.querySelectorAll('[data-ed]')){
   const k=el.dataset.ed
   if(previous[k]!==data.parts[k]&&data.parts[k]!==undefined){
     if(el.closest('h2')){
       const wrapper=node('span')
       wrapper.innerHTML=data.parts[k]
       el.replaceChildren(...wrapper.textContent.split(/(\s+)/).map(word=>word.trim()?node('span','rise',word):word))
     }else el.innerHTML=data.parts[k]
   }
 }
 previous=data.parts
 for(const el of doc.querySelectorAll('[data-path]'))el.setAttribute('d',data.paths[el.dataset.path])
 for(const el of doc.querySelectorAll('[data-action]'))el.dataset.play=data.actions[el.dataset.action]
 for(const el of doc.querySelectorAll('[data-href]')){
   const k=el.dataset.href
   if(!data.errors[k+'.both'])el.href=(k==='email'?'mailto:':'')+val(k)
 }
 for(const l of ['ru','en'])doc.querySelector('.sr .'+l).textContent=data.titles[l]
 win.liveEditor.refresh(data.films,data.links)
 win.dispatchEvent(new Event('resize'))
}
function schedule(wait=150){
 clearTimeout(timer)
 const rev=++stamp
 timer=setTimeout(async()=>{
  try{
   const data=site.render(values)
   if(rev!==stamp)return
   feedback=data.errors
   if(ready)patch(data)
   for(const f of active())mark(f)
   const keys=Object.keys(feedback)
   if(keys.length){
     error('Проверьте поля. В превью временно показан исходный текст. ')
     const link=node('button','errorLink','Перейти к ошибке')
     link.onclick=showErrors;$('#alert').append(link)
   }else if(canStore)error()
  }catch(e){if(rev===stamp)msg(e)}
 },wait)
}
function attach(){
 const doc=frame.contentDocument
 if(!frame.contentWindow.liveEditor){error('Не удалось загрузить превью. Обновите страницу.');return}
 ready=true
 const css=doc.createElement('style')
 css.textContent='[data-ed]:hover,[data-hero]:hover,#filmTitle:hover,#filmRole:hover{outline:2px solid #97bf34;outline-offset:3px;cursor:text} [data-hero]{pointer-events:bounding-box} html{scroll-behavior:auto!important}'
 doc.head.append(css)
 doc.addEventListener('click',e=>{
   const el=e.target.closest('[data-ed],[data-hero],#filmTitle,#filmRole,[data-lang]')
   if(!el)return
   let k=el.dataset.ed?.split('.')[0]||el.dataset.hero
   if(el.id==='filmTitle'||el.id==='filmRole')k='film'+doc.querySelector('.cut[data-slot="0"]').dataset.index+(el.id==='filmRole'?'role':'')
   if(el.hasAttribute('data-lang')){
     e.preventDefault();e.stopImmediatePropagation();language(lang==='ru'?'en':'ru');return
   }
   if(!k||!find(k))return
   e.preventDefault();e.stopImmediatePropagation()
   locate(find(k))
 },true)
 doc.addEventListener('keydown',shortcuts)
 frame.contentWindow.liveEditor.setLang(lang);schedule(0)
 move(find(focusKey)||active()[0])
}
function shortcuts(e){
 if(!(e.ctrlKey||e.metaKey))return
 if(e.key.toLowerCase()==='s'||e.code==='KeyS'){e.preventDefault();if(!dialog.open)save()}
 if(e.code==='KeyK'){e.preventDefault();search(false)}
}
async function start(){
 try{
  const state=await initialize()
  fields=state.fields;projects=state.projects;saved=state.values;version=state.revision;versions=state.history
  values=structuredClone(saved)
  try{
    const draft=JSON.parse(localStorage.getItem(storeKey)||'null')
    if(draft?.version===version&&Object.keys(draft.values).length===fields.length)values=draft.values
  }catch{canStore=false}
  for(const [key,name] of Object.entries(names))$('#sections').append(new Option(name,key))
  $('#sections').onchange=e=>setSection(e.target.value)
  $('#undo').onclick=()=>restore(stack,future);$('#redo').onclick=()=>restore(future,stack)
  $('#save').onclick=save;$('#close').onclick=()=>dialog.close();$('#history').onclick=historyMenu
  $('#changes').onclick=()=>search(true);$('#search').onclick=()=>search(false)
  for(const b of $$('#langs button'))b.onclick=()=>language(b.dataset.lang)
  for(const b of $$('#devices button'))b.onclick=()=>{
    width=Number(b.dataset.width)
    for(const a of $$('#devices button'))a.setAttribute('aria-pressed',a===b)
    size();setTimeout(()=>move(find(focusKey)||active()[0]),260)
  }
  $$('#mobile button').forEach((el,i)=>el.onclick=()=>toggle(i===1))
  new ResizeObserver(size).observe($('#canvas'))
  document.addEventListener('keydown',shortcuts)
  window.addEventListener('beforeunload',event=>{if(busy||(!canStore&&changes().length)){event.preventDefault();event.returnValue=true}})
  resume();setSection('home');size()
  frame.onload=attach
  frame.srcdoc=site.html(saved,true)
 }catch(e){msg(e)}
}
start()
