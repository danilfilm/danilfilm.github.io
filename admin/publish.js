import {Portfolio} from './compiler.js?v=blocks1'
const repo='https://api.github.com/repos/danilfilm/danilfilm.github.io'
const file='/contents/index.html'
const github=async(path,token,content)=>{
 const options={cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
   headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'}}
 if(token)options.headers.Authorization='Bearer '+token
 if(content){
   options.method='PUT'
   options.headers['Content-Type']='application/json'
   options.body=JSON.stringify(content)
 }
 const r=await fetch(repo+path,options)
 if(!r.ok)throw Error(({401:'GitHub не принял токен. Проверьте срок действия.',
   403:'GitHub отклонил запрос. Проверьте права Contents, доступ к репозиторию и лимит API.',
   404:'Репозиторий недоступен. Проверьте выбранного владельца и права токена.',
   409:'В GitHub уже есть новые правки. Скопируйте свои изменения и обновите страницу.',
   422:'GitHub не принял изменения. Проверьте права записи в main.'})[r.status]||'GitHub недоступен. Проверьте состояние репозитория перед повтором.')
 return r.json()
}
const unpack=record=>new TextDecoder().decode(Uint8Array.from(atob(record.content),c=>c.charCodeAt(0)))
function pack(text){
 const bytes=new TextEncoder().encode(text)
 let raw=''
 for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384))
 return btoa(raw)
}
const asset=async s=>{
 const r=await fetch(s,{cache:'no-cache'})
 if(!r.ok)throw Error('Не удалось загрузить редактор. Обновите страницу.')
 return r.json()
}
export let site
export async function initialize(){
 const [layout,glyphs]=await Promise.all([asset('./layout.json'),asset('./outlines.json')])
 site=new Portfolio(layout,glyphs)
 const r=await fetch('../index.html?v='+Date.now(),{cache:'no-store'})
 if(!r.ok)throw Error('Не удалось прочитать опубликованный сайт.')
 const raw=await r.text()
 return {...await site.read(raw),fields:layout.fields,projects:layout.projects}
}
export async function previous(){
 const items=await github('/commits?path=index.html&sha=main&per_page=25')
 return items.filter(c=>c.commit.message.startsWith('Danil Film editor:')).slice(1).map(c=>({id:c.sha,date:c.commit.committer.date}))
}
export async function historic(id){
 if(id==='base')return structuredClone(site.original)
 return (await site.read(unpack(await github(file+'?ref='+encodeURIComponent(id))))).values
}
export async function publish(revision,values,token){
 const record=await github(file+'?ref=main',token)
 const current=await site.read(unpack(record))
 if(current.revision!==revision)throw Error('Сайт уже изменён на другом устройстве. Скопируйте свои правки и обновите страницу.')
 const html=site.html(values)
 const result=await github(file,token,{branch:'main',message:'Danil Film editor: update portfolio',sha:record.sha,content:pack(html)})
 return {...await site.read(html),commit:result.commit.sha}
}
