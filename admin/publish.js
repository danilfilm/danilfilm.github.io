import {Portfolio} from './compiler.js?v=blocks1'
const repo='https://api.github.com/repos/danilfilm/danilfilm.github.io'
const file='/contents/index.html'
function denied(response,message,step){
 const {headers,status}=response
 const tag='GitHub '+status+' · '+step+'. '
 const reset=Number(headers.get('x-ratelimit-reset'))
 if(headers.get('x-ratelimit-remaining')==='0'){
   const when=reset?new Date(reset*1000).toLocaleTimeString('ru-RU'):'пополнения лимита'
   return tag+'Лимит API исчерпан. Повторите после '+when+'.'
 }
 const wait=Number(headers.get('retry-after'))
 if(status===429||wait>0||/rate limit|abuse detection/i.test(message))
   return tag+'GitHub временно ограничил запросы. Повторите через '+(wait>0?wait+' сек.':'несколько минут.')
 if(/saml|single sign.on|sso/i.test(message)||headers.get('x-github-sso'))
   return tag+'Войдите через SSO организации danilfilm и проверьте доступ токена.'
 if(/ip allow list|ip address/i.test(message))return tag+'Организация ограничила доступ с этой сети.'
 if(/protected branch|repository rule|pull request/i.test(message))
   return tag+'Правила main запрещают прямую запись. Проверьте правила ветки на GitHub.'
 if(/pending|approval/i.test(message))return tag+'Проверьте одобрение токена организацией danilfilm.'
 if(/resource not accessible by|write access to repository|insufficient permission/i.test(message))
   return tag+'Не хватает прав. В настройках токена выберите владельца danilfilm, репозиторий danilfilm.github.io и Contents → Read and write. Проверьте, что токен одобрен.'
 if(/personal access tokens?.*(forbidden|disabled|restricted|blocked)/i.test(message))
   return tag+'Организация ограничила использование токенов. Проверьте политику доступа danilfilm.'
 const id=headers.get('x-github-request-id')
 return tag+'GitHub не указал точную причину отказа. Проверьте владельца токена, репозиторий и разрешение Contents → Read and write.'+(id?' Номер запроса '+id+'.':'')
}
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
 const step=content?'запись в main':path.startsWith(file)?'чтение index.html':path?'история версий':'проверка репозитория'
 if(r.status===403||r.status===429||r.status===422){
   const {message=''}=await r.json().catch(()=>({}))
   if(r.status!==422||/protected branch|repository rule|pull request/i.test(message))throw Error(denied(r,message,step))
 }
 if(!r.ok)throw Error(({401:'GitHub 401. Токен недействителен или истёк.',
   404:'GitHub 404. Проверьте доступ токена к danilfilm/danilfilm.github.io.',
   409:'В GitHub уже есть новые правки. Скачайте черновик перед обновлением страницы.',
   422:'GitHub отклонил изменения в main. Проверьте правила ветки.'})[r.status]||'GitHub недоступен. Проверьте состояние репозитория перед повтором.')
 return r.json()
}
export async function checkAccess(revision,token){
 const repoInfo=await github('',token)
 if(repoInfo.permissions?.push===false)throw Error('Для этой учётной записи нет права записи в danilfilm/danilfilm.github.io. Проверьте аккаунт и доступ токена.')
 await currentRecord(revision,token)
 return 'Чтение main подтверждено. Запись не выполнялась. Для неё токену нужно разрешение Contents → Read and write.'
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
async function currentRecord(revision,token){
 const record=await github(file+'?ref=main',token)
 const current=await site.read(unpack(record))
 if(current.revision!==revision)throw Error('Сайт уже изменён на другом устройстве. Скопируйте свои правки и обновите страницу.')
 return record
}
export async function exportSite(revision,values){
 await currentRecord(revision)
 return site.html(values)
}
export async function publish(revision,values,token){
 const record=await currentRecord(revision,token)
 const html=site.html(values)
 const result=await github(file,token,{branch:'main',message:'Danil Film editor: update portfolio',sha:record.sha,content:pack(html)})
 return {...await site.read(html),commit:result.commit.sha}
}
