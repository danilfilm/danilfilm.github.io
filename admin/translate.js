const terms=new Map(Object.entries({
 'обо мне':'About me','контакты':'Contact','связаться':'Get in touch','обсудить проект':'Discuss a project',
 'работы':'Work','избранные работы':'Selected work','главная':'Home','услуги':'Services','съёмка и монтаж':'Cinematography and editing',
 'рекламная съёмка':'Commercial production','оператор и монтажёр':'Cinematographer and editor','реклама под ключ':'Full-service commercial production',
 'предметная съёмка':'Product cinematography','цвет и звук':'Colour and sound','черновой монтаж':'Rough cut','монтаж':'Editing','съёмка':'Filming',
 'второй оператор':'Second camera operator','данил мазуркевич':'Danil Mazurkevich','смотреть работы':'View work','реклама':'Commercials',
 'снимаю и монтирую рекламу':'I shoot and edit commercials','фотоистории':'Photo stories','стоп-моушен':'Stop motion','за кадром':'Behind the scenes'
}))
let engine
export async function translate(text){
 const lines=await Promise.all(text.split('\n').map(async raw=>{
   const s=raw.trim()
   if(!/[а-яё]/i.test(s))return s
   const known=terms.get(s.toLowerCase().replaceAll('съем','съём').replace(/\.$/,''))
   if(known)return known+(s.endsWith('.')?'.':'')
   if(!engine)engine=import('./mt/translator.js').then(({BatchTranslator,TranslatorBacking})=>{
     const options={workers:1,registryUrl:new URL('./mt/registry.json',import.meta.url).href,downloadTimeout:180000}
     class LocalModel extends TranslatorBacking{
       async fetch(url,checksum,extra){
         const data=await super.fetch(url,checksum,extra)
         const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
         return new Response(stream).arrayBuffer()
       }
     }
     return new BatchTranslator(options,new LocalModel(options))
   })
   const worker=await engine
   const {target}=await worker.translate({from:'ru',to:'en',text:s,html:false})
   const result=target.text.trim().replace(/\bmounting (ads|commercials)\b/gi,'editing $1')
     .replace(/\badvertising shooting\b/gi,'Commercial production')
     .replace(/\bshooting and mounting\b/gi,'shooting and editing')
   if(!result)throw Error('Нет перевода.')
   return result
 }))
 return lines.join('\n')
}
