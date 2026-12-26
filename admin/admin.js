import {initial,types,optional,config,middle,lists,same} from './blocks.js'
import {initialize,site,previous as priorVersions,historic,publish,checkAccess,exportSite} from './publish.js?v=editor2'
import {translate} from './translate.js'
'use strict'
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s))
const icons={
  up:'M6 14l6-6 6 6',trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  copy:'M8 8h12v13H8zM15 5V3H4v13h1',plus:'M12 4v16M6 12h12',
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
let defaults={},structure=false,expanded='',frameSpec=''
const fallback=k=>saved[k]||defaults[k]
const active=()=>visibleFields(section)
const dirty=(k,l)=>values[k][l]!==fallback(k)[l]||(l==='en'&&!!values[k].manual!==!!fallback(k).manual)
function changes(){
 const list=[]
 for(const f of fields)for(const l of Object.keys(defaults[f.key]))if(dirty(f.key,l))list.push({...f,l})
 if(!same(config(saved),config(values)))list.unshift({structure:true})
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
 $('#count').textContent=structure?'Блоков на сайте · '+(config(values).order.length+2):'Раздел '+($('#sections').selectedIndex+1)+' из '+$('#sections').length
 $('#save').disabled=!n||busy||fields.some(f=>values[f.key].pending)
 $('#undo').disabled=!stack.length||busy
 $('#redo').disabled=!future.length||busy
 $('#history').disabled=busy;$('#drafts').disabled=busy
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
 if(!box||structure)return
 const status=box.querySelector('.mt')
 if(status){
   const value=values[k]
   status.hidden=(site.optional(k)&&!value.ru&&!value.en)||!(value.manual||value.pending||value.failed||dirty(k,'ru'))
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
 if(site.optional(k)&&!text.trim())text=''
 if(text===val(k))return
 cancelTranslation(k)
 snapshot(k,force);values[k][locale(k)]=text
 const v=values[k]
 if(locale(k)==='ru'){
   if(!dirty(k,'ru')&&!v.manual){Object.assign(v,fallback(k));delete v.pending;delete v.failed}
   else if(!v.ru&&site.optional(k)&&!v.manual){
     delete v.pending;delete v.failed;v.en=''
   }else if(v.ru.trim()&&!v.manual)begin(k)
   else {delete v.pending;delete v.failed}
 }else if(locale(k)==='en'){
   delete v.pending;delete v.failed
   if(force&&!dirty(k,'ru')){if(fallback(k).manual)v.manual=true;else delete v.manual}
   else v.manual=true
 }
 if(k.endsWith('Title')&&f.section.startsWith('extra')){
   names[f.section]=v.ru.trim()||types[config(values).extra[f.section]]
   const option=$('#sections option[value="'+f.section+'"]')
   if(option)option.textContent=names[f.section]
   $('#current').textContent=names[f.section]
 }
 mark(f);draft();stats();schedule()
}
function restore(from,to){
 if(!from.length||busy)return
 const item=from.pop()
 to.push({key:item.key,lang,section,values})
 values=item.values;lang=item.lang;editTime=0;feedback={}
 rebind(item.section,item.key);draft();schedule(0)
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
 reset.onclick=e=>{e.preventDefault();edit(f,fallback(k)[locale(k)],true);input.value=val(k);if(f.kind==='image')input.dispatchEvent(new Event('input'));input.focus()}
 label.append(reset)
 let input
 if(f.kind==='image'){
   input=node('select')
   Object.keys(site.layout.data.photos).forEach((id,i)=>input.append(new Option('Кадр '+(i+1)+' · '+id,id)))
 }else if(f.kind==='project'){
   input=node('select')
   for(const id of projects)input.append(new Option(val('film'+id),id))
 }else if(['split','long'].includes(f.kind)){
   input=node('textarea');input.rows=f.kind==='split'?2:Math.min(7,Math.max(3,Math.ceil(val(k).length/36)+1))
 }else{
   input=node('input');input.type=['url','email'].includes(f.kind)?f.kind:'text'
   input.spellcheck=f.kind==='text'
 }
 if(site.optional(k))input.placeholder='Необязательно · можно оставить пустым'
 input.id='in-'+k;input.value=val(k);input.lang=lang;input.autocomplete='off'
 input.setAttribute('aria-describedby','error-'+k)
 input.oninput=()=>edit(f,input.value)
 input.onfocus=()=>{focusKey=k;move(f)}
 const note=node('div','error');note.id='error-'+k
 box.append(label,input,note)
 if(f.kind==='image'){
   const grid=node('div','stills')
   Object.entries(site.layout.data.photos).forEach(([id,src],i)=>{
     const btn=node('button'),img=node('img')
     img.alt='Кадр '+(i+1);img.src='../'+src;img.loading='lazy'
     btn.append(img);btn.setAttribute('aria-pressed',String(id===input.value))
     btn.onclick=()=>{input.value=id;input.dispatchEvent(new Event('input'))}
     grid.append(btn)
   })
   input.addEventListener('input',()=>{for(const [i,b] of [...grid.children].entries())b.setAttribute('aria-pressed',String(i===input.selectedIndex))})
   box.append(grid)
 }
 if(locale(k)!=='both')box.append(node('div','mt'))
 return box
}
function setSection(s,key='',scroll=0){
 section=s;focusKey=key
 if(!names[s])s=section='home'
 $('#num').textContent=String([...$('#sections').options].findIndex(x=>x.value===s)+1).padStart(2,'0')
 $('#current').textContent=names[s];$('#sections').value=s
 for(const el of $$('#langs button'))el.setAttribute('aria-pressed',el.dataset.lang===lang)
 forms.replaceChildren()
 $('#structure').setAttribute('aria-pressed',String(structure))
 $('#content').setAttribute('aria-pressed',String(!structure))
 $('#auto').hidden=structure
 if(structure){
   renderTree()
   forms.scrollTop=scroll;stats()
   if(ready){frame.contentWindow.liveEditor.setLang(lang);move(active()[0])}
   return
 }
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
 structure=false
 if(dialog.open)dialog.close()
 if(l!=='both')lang=l
 if(mobile.matches)toggle(false)
 if(!$('#sections option[value="'+f.section+'"]')||!visibleFields(f.section).some(row=>row.key===f.key)){
   const body=modal('Блок убран со страницы')
   body.append(node('p','','Чтобы исправить поле «'+f.label+'», верните блок или включите его показ.'))
   result(body,'Структура сайта','Открыть блоки',openTree)
   const code=f.key
   if(fallback(code))result(body,'Сбросить изменения поля',f.label,()=>{
     dialog.close();snapshot('',true);values[code]=structuredClone(fallback(code));draft();rebind(section);schedule(0)
   })
   return
 }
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
function cancelTranslation(k){
 clearTimeout(debounce.get(k)?.timer)
 debounce.delete(k)
}
function begin(k){
 const record=values[k],text=record.ru,oldEN=record.en
 delete record.manual;delete record.failed
 record.pending=true
 cancelTranslation(k)
 const job={}
 const ownsJob=()=>debounce.get(k)===job
 const current=()=>ownsJob()&&values[k]===record&&record.pending&&record.ru===text&&!record.manual&&record.en===oldEN
 debounce.set(k,job)
 job.timer=setTimeout(async()=>{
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
     if(!ownsJob())return
     debounce.delete(k)
     if(values[k]===record&&record.ru===text){
       delete record.pending
       mark(find(k));draft();stats();schedule(0)
     }
   }
 },550)
}
function resume(){
 for(const f of fields)if(values[f.key].pending)begin(f.key)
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
 if(!same(config(values),config(saved)))list.open=true
 list.append(node('summary','','Изменения ('+changes().length+')'))
 for(const {key,l,label,section,structure:tree} of changes()){
   if(tree){result(list,'Структура сайта',summary(),openTree);continue}
   const text=val(key,l)||'Без текста'
   result(list,names[section]+' · '+label+' · '+l.toUpperCase(),text,()=>locate(find(key),l))
 }
 const a=node('a','','Создать токен GitHub ↗')
 a.href='https://github.com/settings/personal-access-tokens/new?name=Danil+Film+Editor&target_name=danilfilm&contents=write&expires_in=30'
 a.target='_blank';a.rel='noopener noreferrer'
 const input=node('input');input.type='password';input.autocomplete='off'
 input.placeholder='github_pat_…';input.id='access';input.spellcheck=false
 const label=node('label','','Токен GitHub для публикации');label.htmlFor=input.id
 const go=node('button','accent','Опубликовать на сайте')
 const check=node('button','checkAccess','Проверить доступ')
 const settings=node('a','','Мои токены ↗')
 settings.href='https://github.com/settings/personal-access-tokens'
 settings.target='_blank';settings.rel='noopener noreferrer'
 const backup=node('details')
 backup.append(node('summary','','Без токена · через сайт GitHub'))
 const download=node('button','checkAccess','Скачать index.html')
 const upload=node('a','','Открыть загрузку на GitHub ↗')
 upload.href='https://github.com/danilfilm/danilfilm.github.io/upload/main'
 upload.target='_blank';upload.rel='noopener noreferrer';upload.hidden=true
 backup.append(node('p','hint','Войдите в GitHub с правом записи. Скачайте файл и сразу загрузите его в корень main под именем index.html. Перед подтверждением сверьте изменения. Если сайт уже меняли, не заменяйте файл.'),download,upload)
 download.onclick=async()=>{
   if(busy)return
   download.disabled=true;upload.hidden=true
   try{
     const html=await exportSite(version,structuredClone(values))
     if(!dialog.open||!download.isConnected)return
     downloadFile('index.html',html,'text/html')
     upload.hidden=false
   }catch(e){status.textContent=e.message}
   finally{download.disabled=false}
 }
 const status=node('p','error');status.setAttribute('role','alert')
 body.append(list,a,settings,node('p','hint','Владелец — danilfilm. В Only select repositories выберите только danilfilm.github.io. Для Contents укажите Read and write. Токен передаётся только GitHub и не сохраняется редактором.'),label,input,check,status,go,backup)
 dialog.addEventListener('close',()=>{input.value=''},{once:true})
 check.onclick=async()=>{
   if(busy)return
   if(!/^github_pat_[\w]+$/.test(input.value.trim())){status.textContent='Вставьте fine-grained token GitHub.';input.focus();return}
   const token=input.value.trim()
   check.disabled=go.disabled=true
   status.className='hint';status.textContent='Проверяем чтение без публикации…'
   try{status.textContent=await checkAccess(version,token)}
   catch(e){status.className='error';status.textContent=e instanceof TypeError?'Нет ответа от GitHub. Проверьте соединение.':e.message}
   finally{check.disabled=go.disabled=false}
 }
 go.onclick=async()=>{
   status.className='error'
   if(busy)return
   if(!/^github_pat_[\w]+$/.test(input.value.trim())){status.textContent='Нужен fine-grained token с префиксом github_pat_';input.focus();return}
   const old=version,sent=structuredClone(values)
   const token=input.value.trim()
   input.value=''
   check.disabled=go.disabled=busy=true;forms.inert=true;stats()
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
     check.disabled=go.disabled=busy=false;forms.inert=false;stats()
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
     if(f.structure){if(('блоки '+summary()).toLowerCase().includes(q))result(out,'Структура сайта',summary(),openTree);continue}
     const path=names[f.section]+' / '+f.group+' / '+f.label+' · '+(f.l==='both'?'RU + EN':f.l.toUpperCase())
     const text=f.kind==='project'?val('film'+val(f.key)):val(f.key,f.l)||'Без текста'
     if((path+' '+text).toLowerCase().includes(q))result(out,path,text,()=>locate(f,f.l))
   }
   if(!out.children.length)out.append(node('p','','Совпадений нет. Попробуйте другое слово.'))
 }
 input.oninput=run;run();input.focus()
}
function downloadFile(name,data,type){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([data],{type:type+';charset=utf-8'}))
 a.download=name
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
// Import only changed fields. Structure, unrecognised keys and editor state
// never come from the file. Preserve in-progress work in this browser.
function draftsMenu(){
 const body=modal('Черновики текстов')
 const load=node('input');load.type='file';load.accept='.json,application/json';load.id='copyFile'
 const label=node('label','','Открыть файл с текстами RU и EN');label.htmlFor=load.id
 const notice=node('p','hint','Файл JSON обрабатывается в этом браузере. Структура страницы не меняется. Поля с вашими правками останутся как есть.')
 const status=node('p','hint');status.setAttribute('role','status')
 const apply=node('button','accent','Применить к черновику');apply.hidden=true
 const download=node('button','checkAccess','Скачать правки текстов')
 const editable=f=>Object.hasOwn(site.original,f.key)&&!['url','email','image'].includes(f.kind)
 const changed=fields.filter(f=>editable(f)&&!same(values[f.key],saved[f.key]))
 download.disabled=!changed.length||changed.some(f=>values[f.key].pending||values[f.key].failed)
 download.onclick=()=>{
   const edits={}
   const errors=site.validate(values)
   for(const {key} of changed){
     if(Object.keys(errors).some(k=>k.startsWith(key+'.'))){status.textContent='Исправьте ошибки в текстах перед выгрузкой.';return}
     edits[key]=values[key]
   }
   downloadFile('DanilFilm-RU-EN.json',JSON.stringify({format:'danil-film-copy-v1',version,edits},null,2),'application/json')
 }
 body.append(notice,label,load,status,apply,download,node('p','hint','В файл входят правки основных текстов и выбор примеров работ. Контакты для связи, ссылки, новые блоки и порядок разделов не переносятся.'))
 load.onchange=async()=>{
   apply.hidden=true;status.textContent=''
   const file=load.files[0]
   if(!file)return
   try{
     if(file.size>700000)throw Error('Файл слишком большой.')
     const {format,version:base,edits}=JSON.parse(await file.text())
     if(file!==load.files[0])return
     if(format!=='danil-film-copy-v1'||!edits||typeof edits!=='object'||Array.isArray(edits))throw Error('Выберите файл текстов Danil Film.')
     if(base!==version)throw Error('Этот файл относится к другой версии сайта. Текущий черновик не изменён.')
     const update={},candidate=structuredClone(values)
     let skipped=0
     for(const [key,record] of Object.entries(edits)){
       const f=find(key)
       if(!f||!editable(f)||!record)throw Error('Файл содержит неподдерживаемые поля.')
       if(!same(values[key],saved[key])){skipped++;continue}
       const item={}
       for(const locale of Object.keys(site.original[key])){
         if(typeof record[locale]!=='string')throw Error('Неполный текст в поле «'+f.label+'».')
         item[locale]=record[locale]
       }
       if(record.manual===true&&item.en)item.manual=true
       if(!same(item,saved[key]))candidate[key]=update[key]=item
     }
     const errors=site.validate(candidate)
     for(const [code,reason] of Object.entries(errors))if(Object.hasOwn(update,code.split('.')[0]))throw Error(reason)
     const count=Object.keys(update).length
     status.textContent='Полей к обновлению — '+count+'. '+(skipped?'Оставляем ваши правки в '+skipped+' полях. ':'')+'Публикации не будет.'
     apply.hidden=!count
     apply.onclick=()=>{
       snapshot('',true)
       for(const [key,v] of Object.entries(update))if(same(values[key],saved[key]))values[key]=v
       dialog.close();feedback={};structure=false;rebind('home');draft();schedule(0)
     }
   }catch(e){status.textContent=e instanceof SyntaxError?'Не удалось прочитать JSON.':e.message}
 }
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
    snapshot('',true);values=old;feedback={};dialog.close();rebind(section);draft();schedule(0)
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
 if(!anchor||!api)return
 let target=null
 if(t.startsWith('film')){
   if(section==='work'&&config(values).work.includes(site.layout.data.order.indexOf(id)))api.jumpFilm(id)
   else api.jumpNote(config(values).notes.indexOf([10,12,0,11,9].indexOf(id)))
 }else if(t.startsWith('note'))api.jumpNote(config(values).notes.indexOf(id))
 else if(t.startsWith('service'))target=doc.querySelectorAll('.services button')[config(values).services.indexOf(id)]
 else if(t.startsWith('credit'))target=doc.querySelectorAll('.credit')[config(values).credits.indexOf(id)]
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
 for(const img of doc.querySelectorAll('.df-extra img')){
   const id=val(img.closest('section').id+'Image')
   if(site.layout.data.photos[id]&&img.dataset.frame!==id){
     img.dataset.frame=id;img.src=site.layout.data.photos[id]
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
 // Keep empty slots editable without leaving an empty flex item or line break.
 for(const l of ['ru','en']){
   css.textContent+='html:lang('+l+') :is(.services button small,.tools p):has(> .'+l+':empty),'+
     'html:lang('+l+') .orbit .rightHint:has(> .'+l+':empty) br{display:none!important}'
 }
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
    const stored=localStorage.getItem(storeKey)
    const draft=JSON.parse(stored||'null')
    if(draft&&await site.canResumeDraft(draft.version,version,saved)){
      site.validate(draft.values);values=draft.values
      if(draft.version!==version&&localStorage.getItem(storeKey)===stored)
        localStorage.setItem(storeKey,JSON.stringify({version,values}))
    }
  }catch{canStore=false}
  $('#sections').onchange=e=>{structure=false;setSection(e.target.value)}
  $('#structure').onclick=openTree;$('#content').onclick=()=>{structure=false;setSection(section)}
  $('#undo').onclick=()=>restore(stack,future);$('#redo').onclick=()=>restore(future,stack)
  $('#save').onclick=save;$('#close').onclick=()=>dialog.close();$('#history').onclick=historyMenu;$('#drafts').onclick=draftsMenu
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
  size();frame.onload=attach;rebind('home')
 }catch(e){msg(e)}
}
const groups={work:'Работы',services:'Услуги',notes:'Фотоистории',credits:'Проекты',tools:'Инструменты'}
const parent=k=>['tools','credits'].includes(k)?'about':k
const parts={home:['figures','snippet'],contact:['ticker','watch'],about:['credits','tools']}
const itemKey=(k,i)=>({work:'film'+site.layout.data.order[i],notes:'t386_'+(2*i+1),services:'t382_'+(2*i),credits:'t393_'+(3*i+1),tools:'tool'+i})[k]
const itemTitle=(k,i)=>val(itemKey(k,i))||groups[k]
function visibleFields(s){
 const b=config(values),all=fields.filter(f=>f.section===s)
 const byTarget=t=>all.filter(f=>f.target===t)
 const items=(k,prefix)=>b[k].flatMap(i=>byTarget(prefix+i))
 if(s==='work')return [...byTarget(''),...b.work.flatMap(i=>byTarget(itemKey(s,i)))]
 if(s==='services')return [...byTarget(''),...items(s,'service')]
 if(s==='notes')return [...byTarget(''),...items(s,'note'),...b.notes.flatMap(i=>byTarget('film'+[10,12,0,11,9][i]))]
 if(s==='about'){
   const tools=byTarget('tools')
   return [...byTarget('').filter(f=>!b.off.includes('credits')||f.key!=='t393_0'),
     ...b.off.includes('credits')?[]:items('credits','credit'),
     ...b.off.includes('tools')?[]:[...tools.slice(0,2),...b.tools.flatMap(i=>tools.slice(2+2*i,4+2*i)),...tools.slice(-1)]]
 }
 return all.filter(f=>!(b.off.includes('ticker')&&f.key.startsWith('t396_'))&&
   !(b.off.includes('snippet')&&/^(teaser|t349_)/.test(f.key))&&
   !(b.off.includes('figures')&&/^(count[12]|t346_)/.test(f.key))&&
   !(b.off.includes('watch')&&f.key.startsWith('t399_')))
}
function rebind(s,key='',scroll=0){
 const b=config(values)
 ;({fields,defaults}=site.schema(values))
 for(const k of Object.keys(names))if(k.startsWith('extra'))delete names[k]
 for(const id of Object.keys(b.extra))names[id]=values[id+'Title'].ru.trim()||types[b.extra[id]]
 const keys=['home',...b.order,'contact','nav','seo']
 $('#sections').replaceChildren(...keys.map(k=>new Option(names[k],k)))
 const spec=JSON.stringify(b)
 if(spec!==frameSpec){
   ready=false;previous={};seq++
   frame.srcdoc=site.html(values,true)
   frameSpec=spec
 }
 resume()
 setSection(keys.includes(s)?s:'home',key,scroll)
}
function summary(){
 const a=config(saved),b=config(values),lines=[]
 if(!same(a.order,b.order)){
   const gone=a.order.filter(id=>!b.order.includes(id))
   if(gone.length)lines.push('Удалено — '+gone.map(id=>names[id]||saved[id+'Title']?.ru).join(', '))
   lines.push(['home',...b.order,'contact'].map(id=>names[id]).join(' → '))
 }
 if(!same(a.off,b.off))for(const [k,v] of Object.entries(optional))if(a.off.includes(k)!==b.off.includes(k))lines.push(v+(b.off.includes(k)?' — скрыто':' — показано'))
 for(const [k,label] of Object.entries(groups)){
   if(!same(a[k],b[k]))lines.push(label+' — '+b[k].map(i=>itemTitle(k,i)).join(', '))
 }
 return lines.join(' · ')||'Изменения в корзине'
}
function openTree(){
 if(dialog.open)dialog.close()
 if(mobile.matches)toggle(false)
 structure=true;expanded=''
 setSection(section)
}
function change(fn,s=section,edit=false){
 if(busy)return
 const before=structuredClone(values),scroll=forms.scrollTop
 snapshot('',true)
 try{
   const b=structuredClone(config(values))
   fn(b)
   if(same(b,initial))delete values.$blocks
   else values.$blocks=b
   if(edit)structure=false
   feedback={};rebind(s,'',edit?0:scroll);draft();schedule(0)
 }catch(e){
   values=before;stack.pop();rebind(section);msg(e)
 }
}
function createBlock(type,source){
 const b=config(values)
 let i=1
 while(b.extra['extra'+i])i++
 const id='extra'+i
 if(dialog.open)dialog.close()
 change(next=>{
   next.extra[id]=type
   const at=next.order.indexOf(source||section)
   next.order.splice(at===-1?next.order.length:at+1,0,id)
   const {fields,defaults}=site.schema({...values,$blocks:next})
   for(const f of fields.filter(f=>f.section===id)){
     values[f.key]=structuredClone(source?values[f.key.replace(id,source)]:defaults[f.key])
     if(!source&&f.kind==='url'&&!site.validate(values)['telegram.both'])values[f.key].both=values.telegram.both
   }
 },id,true)
 $('#in-'+id+'Title')?.select()
}
function chooseBlock(){
 const body=modal('Добавить блок')
 const b=config(values)
 body.append(node('p','',b.order.includes(section)?'Новый блок появится после раздела «'+names[section]+'».':'Новый блок появится перед контактами.'))
 const hint={text:'Заголовок и описание',photo:'Кадр из портфолио, заголовок и описание',cta:'Заголовок, описание и ссылка'}
 for(const [type,label] of Object.entries(types))result(body,label,hint[type],()=>createBlock(type))
}
function control(title,shape,fn){
 const b=node('button','ctrl')
 b.title=title;b.setAttribute('aria-label',title);b.innerHTML=icon(shape)
 b.onclick=fn
 return b
}
function row(title,fn){
 const el=node('div','treeRow')
 const label=node('button','treeName',title)
 label.title=title;label.onclick=fn
 el.append(label)
 return el
}
function controls(el,k,id){
 const b=config(values),ids=b[k],index=ids.indexOf(id),name=el.querySelector('.treeName').title
 for(const d of [-1,1]){
   const label=d<0?'Выше':'Ниже'
   const btn=control(label+' · '+name,d<0?'up':'down',()=>{
     change(next=>{const a=next[k];a.splice(index,1);a.splice(index+d,0,id)},k==='order'?id:parent(k))
     const target=[...forms.querySelectorAll('button')].find(x=>x.title===label+' · '+name)
     if(target)(target.disabled?target.parentNode.firstChild:target).focus({preventScroll:true})
     target?.scrollIntoView({block:'nearest'})
   })
   btn.disabled=index+d<0||index+d>=ids.length;el.append(btn)
 }
 if(k==='order'&&b.extra[id]&&Object.keys(b.extra).length<30)el.append(control('Дублировать · '+name,'copy',()=>createBlock(b.extra[id],id)))
 const del=control('Удалить · '+name,'trash',()=>{
   const dest=k==='order'?(ids[index+1]||ids[index-1]||'home'):parent(k)
   change(next=>next[k].splice(index,1),dest)
 })
 del.classList.add('delete')
 if(ids.length===1&&k!=='order'){del.disabled=true;del.title='Последний элемент. Можно убрать весь раздел.'}
 el.append(del)
}
function renderTree(){
 const b=config(values),all=['home',...b.order,'contact']
 const tree=node('div','tree'),head=node('div','treeHead')
 const add=node('button','accent','＋ Добавить блок')
 add.id='addBlock';add.onclick=chooseBlock
 add.disabled=Object.keys(b.extra).length>=30
 head.append(node('b','','Порядок на сайте'),add)
 tree.append(head)
 for(const [index,id] of all.entries()){
   const sub=Object.keys(lists).filter(k=>parent(k)===id)
   const inner=sub.length||parts[id]
   const title=names[id]
   const line=row(title,()=>{structure=false;setSection(id)})
   line.dataset.block=id
   line.classList.toggle('current',section===id)
   line.firstChild.prepend(node('span','idx',String(index+1).padStart(2,'0')))
   if(inner){
     const toggle=control('Состав · '+title,expanded===id?'up':'down',()=>{
       expanded=expanded===id?'':id;setSection(id,'',forms.scrollTop)
       forms.querySelector('[data-block="'+id+'"] .branch')?.focus({preventScroll:true})
     })
     toggle.classList.add('branch');toggle.setAttribute('aria-expanded',String(expanded===id))
     line.prepend(toggle)
   }else line.classList.add('indent')
   if(b.order.includes(id)){
     controls(line,'order',id)
   }else line.append(node('small','','Закреплён'))
   tree.append(line)
   if(expanded!==id||!inner)continue
   const panel=node('div','treeSub')
   for(const key of parts[id]||[]){
     const off=b.off.includes(key)
     const btn=node('button','switchRow',optional[key])
     btn.append(node('span','',off?'Показать':'Скрыть'))
     btn.setAttribute('aria-pressed',String(!off))
     btn.onclick=()=>change(next=>{if(off)next.off.splice(next.off.indexOf(key),1);else next.off.push(key)},id)
     panel.append(btn)
   }
   for(const k of sub){
     if(b.off.includes(k))continue
     panel.append(node('h3','',groups[k]+' · '+b[k].length))
     for(const i of b[k]){
       const child=row(itemTitle(k,i),()=>locate(find(itemKey(k,i))))
       child.dataset.item=k+i;controls(child,k,i);panel.append(child)
     }
   }
   tree.append(panel)
 }
 const bin=node('div','bin')
 const removed=[...middle,...Object.keys(b.extra)].filter(id=>!b.order.includes(id))
 function undo(label,k,id){
   const btn=node('button','switchRow',label)
   btn.append(node('span','','Вернуть'))
   btn.onclick=()=>{
     expanded=k==='order'?'':parent(k)
     change(next=>{
       const base=k==='order'?[...middle,...Object.keys(b.extra)]:lists[k]
       const pos=next[k].findIndex(x=>base.indexOf(x)>base.indexOf(id))
       next[k].splice(pos<0?next[k].length:pos,0,id)
     },k==='order'?id:parent(k))
   }
   bin.append(btn)
   if(k==='order'&&b.extra[id]){
     const clear=node('button','clearExtra','Удалить из корзины')
     clear.onclick=()=>change(next=>{
       delete next.extra[id]
       for(const f of fields.filter(f=>f.section===id))delete values[f.key]
     })
     bin.append(clear)
   }
 }
 for(const id of removed)undo(names[id],'order',id)
 for(const [k,ids] of Object.entries(lists))for(const i of ids)if(!b[k].includes(i))undo(groups[k]+' / '+itemTitle(k,i),k,i)
 if(bin.children.length){
   bin.prepend(node('h3','','Удалённые · '+bin.querySelectorAll('.switchRow').length))
   tree.append(bin)
 }
 tree.append(node('p','hint','Название открывает текст. Стрелка слева раскрывает состав. Удалённые блоки исчезнут со страницы после публикации, но сохранятся в данных сайта для восстановления.'))
 forms.append(tree)
}

start()
