import {schema,buildTemplate,config} from './blocks.js'
// Only the trusted layout from this deployment is executable. Text stays data.
const esc = s => s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const json = v => JSON.stringify(v).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026')
const enc = new TextEncoder()
export const digest = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(text)))].map(n=>n.toString(16).padStart(2,'0')).join('')

// Optional lines include their separators. Remove the whole line when empty,
// or use the site's existing language classes for a single-language line.
const optionalLines=new Map([
 ['t378_2','br'], ['t394_10','p'],
 ...Array.from({length:8},(_,i)=>['t382_'+(2*i+1),'small'])
])
function omitEmptyLines(template,values){
 for(const [key,tag] of optionalLines){
   const languages=['en','ru'].filter(l=>values[key][l].trim())
   if(languages.length===2)continue
   const close=tag==='br'?'':'</'+tag+'>'
   const pair='@@slot:'+key+'.en@@@@slot:'+key+'.ru@@'
   const line='<'+tag+'>'+pair+close
   const replacement=languages.length?'<'+tag+' class="'+languages[0]+'">@@slot:'+key+'.'+languages[0]+'@@'+close:''
   template=template.replace(line,replacement)
 }
 return template
}
function storedCopy(html){
 const stored=html.match(/<script type="application\/json" id="df-copy">([^<]+)<\/script>/)
 return stored?JSON.parse(stored[1]):null
}
export class Portfolio {
 optional(key){return optionalLines.has(key)}
 constructor(layout,glyphs){
   this.layout=layout
   this.glyphs=glyphs
   this.original=layout.values
   this.cache=new Map()
 }
 schema(values){return schema(this.layout,values)}
 validate(values){
   const {fields,defaults}=this.schema(values)
   const errors={}
   for(const f of fields){
     for(const l of Object.keys(defaults[f.key])){
       const s=values?.[f.key]?.[l]
       if(typeof s!=='string')throw Error('Файл сайта несовместим с этой версией редактора.')
       let err
       if(!s.trim()&&!this.optional(f.key))err='Заполните поле.'
       else if(s.length>3000)err='Сократите текст до 3000 знаков.'
       else if(f.kind==='headline'){
         const bad=[...s.toUpperCase()].find(c=>!this.glyphs[c]&&!/\s/.test(c))
         if(bad)err='В шрифте нет символа '+bad
         if(s.length>32)err='Максимум 32 знака в части заголовка.'
       }else if(f.kind==='url'&&!/^https:\/\/[a-zA-Z0-9.-]+(\/[^\s"<>]*)?$/.test(s))err='Введите ссылку с https://'
       else if(f.kind==='image'&&!Object.hasOwn(this.layout.data.photos,s))err='Выберите кадр.'
       else if(f.kind==='email'&&!/^[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}$/.test(s))err='Проверьте почту.'
       else if(f.kind==='project'&&!this.layout.projects.map(String).includes(s))err='Выберите проект.'
       else if(f.kind==='year'&&!/^\d{4}$/.test(s))err='Введите год из четырёх цифр.'
       else if(f.kind==='count'&&!/^\d{1,3}$/.test(s))err='Введите число.'
       else if(f.kind==='split'&&s.split('\n').length>2)err='Допустимо две строки.'
       if(/github_pat_|gh[pousr]_[A-Za-z0-9]{25}/.test(s))err='Уберите ключ доступа из текста сайта.'
       if(err)errors[f.key+'.'+l]=err
     }
   }
   return errors
 }
 outline(text,[id,left,top,width,height]){
   const previous=this.cache.get(id)
   if(previous?.text===text)return previous.d
   let x=0,lo=10000,bottom=10000,right=-10000,high=-10000
   const shapes=[]
   for(const c of text.toUpperCase()){
     const [advance,box,cmds]=this.glyphs[c]||this.glyphs[' ']
     if(box){
       x=Math.max(x,right+(c==='.'?38:26)-box[0])
       lo=Math.min(lo,x+box[0]);right=x+box[2]
       bottom=Math.min(bottom,box[1]);high=Math.max(high,box[3])
       shapes.push([cmds,x])
     }
     x+=advance-45
   }
   const sy=height/(high-bottom),sx=Math.min(width/(right-lo),sy*1.14)
   const d=shapes.map(([cmds,x])=>cmds.map(([cmd,...pts])=>cmd+pts.map((v,i)=>Math.round(100*(i%2?top+(high-v)*sy:left+(v+x-lo)*sx))/100).join(' ')).join('')).join('')
   this.cache.set(id,{text,d})
   return d
 }
 render(values){
   const v=structuredClone(values),errors=this.validate(v),{defaults}=this.schema(v)
   for(const code of Object.keys(errors)){
     const [key,l]=code.split('.');v[key][l]=defaults[key][l]
   }
   const paths={},titles={},parts={},actions={}
   for(const l of ['ru','en']){
     const texts=[0,1,2,3].map(n=>v['hero'+n][l].trim())
     titles[l]=texts.join(' ')
     const mobile=[...texts]
     if(l==='en'){
       const words=texts[2].split(/\s+/)
       mobile[2]=words.pop()
       mobile[1]=[texts[1],...words].join(' ')
     }
     this.layout.boxes[l].forEach((box,j)=>{
       const n=j%4
       const changed=(l==='en'&&[5,6].includes(j)?[1,2]:[n]).some(i=>texts[i]!==this.original['hero'+i][l])
       paths[box[0]]=changed?this.outline((j<4?texts:mobile)[n],box):this.layout.paths[box[0]]
     })
   }
   for(const [key,translations] of Object.entries(defaults)){
     for(const lang of Object.keys(translations)){
       const code=lang==='both'?key:key+'.'+lang
       const raw=esc(v[key][lang])
       let text=raw.replaceAll('\n','<br>')
       if(['t306_0','t361_0'].includes(key)){
         const tag=key==='t306_0'?'b':'em'
         text=text.replace(/^([^ ]+) (.+)$/,(_,first,rest)=>first+' <'+tag+'>'+rest+'</'+tag+'>')
       }
       parts[code]=text
       parts[code+'.flat']=raw.replaceAll('\n',' ')
     }
     if(/^(play|credit)\d+$/.test(key))actions[key]=v[key].both
   }
   const data=structuredClone(this.layout.data)
   const pair=k=>[v[k].en,v[k].ru]
   for(const i of this.layout.projects){
     const key='film'+i
     data.films[i]=[...pair(key),...pair(key+'role'),...pair(key+'type'),data.films[i][6]]
     if(data.links[i])data.links[i]=[v[key+'url'].both,...pair(key+'link')]
   }
   return {v,parts,paths,films:data.films,links:data.links,titles,actions,errors,data}
 }
 html(values,preview=false){
   const {v,parts,paths,titles,actions,errors,data}=this.render(values)
   if(preview)values=v
   const layout=buildTemplate(this.layout.template,config(values),data)
   const template=preview?layout:omitEmptyLines(layout,v)
   if(!preview&&Object.keys(errors).length)throw Error('Исправьте ошибки перед публикацией.')
   const pair=k=>json([values[k].en,values[k].ru])
   const specific={title:esc(values.title.ru),description:esc(values.description.ru),pageTitle:pair('title'),
     pageDescription:pair('description'),data:json(data),hook:preview?this.layout.hook:'',
     sr:['en','ru'].map(l=>'<span class="'+l+'">'+esc(titles[l])+'</span>').join('')}
   let html=template.replace(/@@([\w:.]+)@@/g,(_,name)=>{
     const [kind,key]=name.split(':')
     const attr=(k,v)=>preview?' data-'+k+'="'+v+'"':''
     if(kind==='path')return attr('path',key)+attr('hero','hero'+([313,319,328,335].reduce((r,i)=>+key>=i?+key-i:r,0)))+' d="'+paths[key]+'"'
     if(kind==='action')return 'data-play="'+actions[key]+'"'+attr('action',key)
     if(kind==='image')return esc(values[key].both)
     if(kind==='href')return 'href="'+(key==='email'?'mailto:':'')+esc(values[key].both)+'"'+attr('href',key)
     if(kind==='slot'){
       const lang=key.split('.')[1]
       if(!(key in parts))throw Error('Не найдено поле '+key)
       if(!preview&&!lang)return parts[key]
       return '<span'+(lang?' class="'+lang+'"':'')+attr('ed',key)+'>'+parts[key]+'</span>'
     }
     if(!(kind in specific))throw Error('Неизвестный блок '+kind)
     return specific[kind]
   })
   if(preview)return html.replace('<head>','<head><base href="/">').replace('href="scroll.css?', 'href="/scroll.css?')
   const state='<script type="application/json" id="df-copy">'+json(values)+'</script>'
   return html.replace('</body>',()=>state+'\n</body>')
 }
 async canResumeDraft(previousRevision,currentRevision,saved){
   if(previousRevision===currentRevision)return true
   const expected=this.layout.draftCompatibility?.[previousRevision]
   return typeof expected==='string'&&expected===await digest(JSON.stringify(saved))
 }
 readSnapshot(html){
   const values=storedCopy(html)
   if(!values||Object.keys(this.validate(values)).length)throw Error('Эта версия не содержит совместимого черновика.')
   return values
 }
 async read(html){
   html=html.replaceAll('\r\n','\n')
   const revision=await digest(html)
   if(revision===this.layout.sha)return {values:structuredClone(this.original),revision}
   const values=storedCopy(html)
   if(values&&this.html(values)===html)return {values,revision}
   throw Error('Разметка сайта изменилась вне редактора. Публикация остановлена, чтобы сохранить правки.')
 }
}
